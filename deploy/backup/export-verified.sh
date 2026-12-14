#!/usr/bin/env bash
set -euo pipefail
umask 077

# Invoked through an authenticated SSH session. stdout is a binary archive only.
API="${BACKUP_API_CONTAINER:-api704}"
DB_CONTAINER="${BACKUP_DB_CONTAINER:-1Panel-postgresql-Raui}"
EXPECTED_UUID="${BACKUP_EXPECTED_UUID:-a9d3a66f-e1e8-4e1e-a02d-4c95d286716c}"
[[ "$API" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]+$ && "$DB_CONTAINER" =~ ^[a-zA-Z0-9][a-zA-Z0-9_.-]+$ ]]
for tool in docker findmnt sha256sum tar gzip python3 find sort xargs; do command -v "$tool" >/dev/null; done
UPLOADS=$(docker inspect --format '{{range .Mounts}}{{if and (eq .Destination "/data/chat-files") (eq .Type "bind")}}{{.Source}}{{end}}{{end}}' "$API")
test -n "$UPLOADS" && test -d "$UPLOADS"
ACTUAL_UUID=$(findmnt -n -o UUID -T "$UPLOADS")
OPTIONS=$(findmnt -n -o OPTIONS -T "$UPLOADS")
test "$ACTUAL_UUID" = "$EXPECTED_UUID" || { echo 'BACKUP_SOURCE_UUID_MISMATCH' >&2; exit 1; }
case ",$OPTIONS," in *,shutdown,*|*,ro,*) echo 'BACKUP_SOURCE_UNHEALTHY' >&2; exit 1;; esac
test "$(docker inspect --format '{{.State.Running}}' "$API")" = true || { echo 'BACKUP_API_NOT_RUNNING' >&2; exit 1; }
test "$(docker inspect --format '{{.State.Running}}' "$DB_CONTAINER")" = true
DB_NAME=$(docker exec "$API" node -p 'process.env.PGDATABASE || ""')
DB_ADMIN=$(docker exec "$DB_CONTAINER" sh -c 'printf "%s" "${POSTGRES_USER:-postgres}"')
DB_IMAGE=$(docker inspect --format '{{.Image}}' "$DB_CONTAINER")
API_IMAGE=$(docker inspect --format '{{.Config.Image}}' "$API")
test -n "$DB_NAME" && test -n "$DB_ADMIN"
[[ "$DB_IMAGE" =~ ^sha256:[0-9a-f]{64}$ ]]

PARENT="$HOME/.cache/704-offsite-export"
mkdir -p "$PARENT"; chmod 700 "$PARENT"
DB_BYTES=$(docker exec "$DB_CONTAINER" psql -X -U "$DB_ADMIN" -d "$DB_NAME" -Atqc 'select pg_database_size(current_database())')
UPLOAD_BYTES=$(du -sb "$UPLOADS" | cut -f1)
DOCKER_ROOT=$(docker info --format '{{.DockerRootDir}}')
python3 - "$PARENT" "$DOCKER_ROOT" "$DB_BYTES" "$UPLOAD_BYTES" <<'SPACE'
import shutil,sys
database=int(sys.argv[3]); attachments=int(sys.argv[4])
if shutil.disk_usage(sys.argv[1]).free < database*2+attachments+256*1024*1024: raise SystemExit('BACKUP_STAGING_SPACE_LOW')
if shutil.disk_usage(sys.argv[2]).free < database*2+1024*1024*1024: raise SystemExit('BACKUP_VALIDATION_SPACE_LOW')
SPACE
STAGE=$(mktemp -d "$PARENT/job.XXXXXXXX")
NONCE=$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')
VALIDATION="704-backup-validation-$NONCE"
VOLUME="$VALIDATION-data"
API_STOPPED=false
CONTAINER_CREATED=false
VOLUME_CREATED=false
cleanup(){
 local result=$?
 trap - EXIT INT TERM HUP
 if $API_STOPPED; then docker start "$API" >/dev/null || { echo 'BACKUP_API_RESTART_FAILED' >&2; result=1; }; fi
 if $CONTAINER_CREATED; then docker rm -f "$VALIDATION" >/dev/null 2>&1 || result=1; fi
 if $VOLUME_CREATED; then docker volume rm "$VOLUME" >/dev/null 2>&1 || result=1; fi
 case "$STAGE" in "$PARENT"/job.*) rm -rf -- "$STAGE";; *) echo 'BACKUP_CLEANUP_PATH_REJECTED' >&2; result=1;; esac
 exit "$result"
}
trap cleanup EXIT
trap 'exit 1' INT TERM HUP
docker inspect --format '{{json .Config.Env}}' "$API" > "$STAGE/api-environment.json"

# Briefly quiesce application writes to align PostgreSQL and attachment contents.
echo 'BACKUP_SNAPSHOT_START' >&2
API_STOPPED=true
docker stop -t 20 "$API" >/dev/null
if find "$UPLOADS" -path "$UPLOADS/backups" -prune -o ! -type d ! -type f -print -quit | grep -q .; then echo 'BACKUP_UNSUPPORTED_FILE_TYPE' >&2; exit 1; fi
COUNTS_SQL="select json_build_object('accounts704',(select count(*) from accounts704),'announcements704',(select count(*) from announcements704),'school_messages',(select count(*) from school_messages),'school_homework',(select count(*) from school_homework),'school_grades',(select count(*) from school_grades),'school_records',(select count(*) from school_records))"
docker exec "$DB_CONTAINER" psql -X -U "$DB_ADMIN" -d "$DB_NAME" -Atqc "$COUNTS_SQL" > "$STAGE/counts.json"
docker exec "$DB_CONTAINER" pg_dump -U "$DB_ADMIN" -d "$DB_NAME" --format=custom > "$STAGE/database.dump"
test -s "$STAGE/database.dump"
docker exec -i "$DB_CONTAINER" pg_restore --list < "$STAGE/database.dump" > /dev/null
(
 cd "$UPLOADS"
 find . -path './backups' -prune -o -type f -print0 | sort -z | xargs -0 -r sha256sum -- > "$STAGE/files.sha256"
 tar --exclude='./backups' -cf - . | gzip -1 > "$STAGE/uploads.tar.gz"
)
docker start "$API" >/dev/null
API_STOPPED=false
echo 'BACKUP_API_RESTARTED' >&2

# Isolated restore: immutable local image, dedicated disposable volume, no network.
docker volume create "$VOLUME" >/dev/null
VOLUME_CREATED=true
docker run -d --name "$VALIDATION" --network none --mount "type=volume,source=$VOLUME,target=/var/lib/postgresql" \
 -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=validation704 "$DB_IMAGE" >/dev/null
CONTAINER_CREATED=true
READY=false
for _ in $(seq 1 120); do
 if docker logs "$VALIDATION" 2>&1 | grep -Fq 'PostgreSQL init process complete; ready for start up.' && docker exec "$VALIDATION" psql -X -U postgres -d validation704 -Atqc 'select 1' >/dev/null 2>&1; then READY=true; break; fi
 sleep 1
done
$READY || { echo 'BACKUP_RESTORE_DATABASE_NOT_READY' >&2; exit 1; }
docker exec -i "$VALIDATION" pg_restore --exit-on-error --single-transaction --no-owner --no-privileges -U postgres -d validation704 < "$STAGE/database.dump" > /dev/null
docker exec "$VALIDATION" psql -X -U postgres -d validation704 -Atqc "$COUNTS_SQL" > "$STAGE/restored-counts.json"
cmp -s "$STAGE/counts.json" "$STAGE/restored-counts.json" || { echo 'BACKUP_RESTORED_ROW_COUNT_MISMATCH' >&2; exit 1; }
tar -tzf "$STAGE/uploads.tar.gz" | awk 'substr($0,1,1)=="/" || $0 ~ /(^|\/)\.\.(\/|$)/ {exit 1}'
mkdir "$STAGE/restored-files"
tar --no-same-owner --no-same-permissions -xzf "$STAGE/uploads.tar.gz" -C "$STAGE/restored-files"
if test -s "$STAGE/files.sha256"; then (cd "$STAGE/restored-files"; sha256sum --check "$STAGE/files.sha256" >/dev/null); fi
python3 - "$STAGE" "$API_IMAGE" <<'PY'
import datetime,json,pathlib,sys
stage=pathlib.Path(sys.argv[1])
value={'format':'704-verified-offsite-backup','version':1,'createdAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'apiImage':sys.argv[2],'databaseVerified':True,'archiveVerified':True,'apiConfigIncluded':True,'counts':json.loads((stage/'counts.json').read_text())}
(stage/'verification.json').write_text(json.dumps(value),encoding='utf-8')
PY
(cd "$STAGE"; sha256sum database.dump uploads.tar.gz files.sha256 counts.json verification.json api-environment.json > SHA256SUMS)
echo 'BACKUP_RESTORE_VERIFIED' >&2
tar -C "$STAGE" -cf - database.dump uploads.tar.gz files.sha256 counts.json verification.json api-environment.json SHA256SUMS
