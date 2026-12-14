#!/usr/bin/env bash
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true || { echo 'This fixture runs only on a disposable GitHub Actions runner.' >&2; exit 2; }
WORK=$(mktemp -d "${RUNNER_TEMP:?}/704-backup-fixture.XXXXXXXX")
NETWORK="704-backup-fixture-${GITHUB_RUN_ID:?}"
API="704-test-api-${GITHUB_RUN_ID}"
DB="704-test-db-${GITHUB_RUN_ID}"
cleanup(){
 docker rm -f "$API" "$DB" >/dev/null 2>&1 || true
 docker network rm "$NETWORK" >/dev/null 2>&1 || true
 case "$WORK" in "$RUNNER_TEMP"/704-backup-fixture.*) rm -rf -- "$WORK";; *) exit 1;; esac
}
trap cleanup EXIT
mkdir -p "$WORK/uploads/backups" "$WORK/bin"
printf 'fixture attachment\n' > "$WORK/uploads/example.txt"
printf 'do not recursively back up backups\n' > "$WORK/uploads/backups/excluded.txt"
cat > "$WORK/bin/findmnt" <<'MOUNT'
#!/usr/bin/env bash
case "$*" in *' UUID '*) echo fixture-uuid;; *' OPTIONS '*) echo rw,relatime;; *) exec /usr/bin/findmnt "$@";; esac
MOUNT
chmod +x "$WORK/bin/findmnt"
docker network create --internal "$NETWORK" >/dev/null
docker run -d --name "$DB" --network "$NETWORK" -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=fixture704 postgres:18-alpine >/dev/null
for _ in $(seq 1 90); do
 if docker logs "$DB" 2>&1 | grep -Fq 'PostgreSQL init process complete; ready for start up.' && docker exec "$DB" psql -U postgres -d fixture704 -Atqc 'select 1' >/dev/null 2>&1; then break; fi
 sleep 1
done
docker exec "$DB" psql -U postgres -d fixture704 -v ON_ERROR_STOP=1 -c "create table accounts704(id int primary key);create table announcements704(id int primary key);create table school_messages(id int primary key);create table school_homework(id int primary key);create table school_grades(id int primary key);create table school_records(id int primary key);insert into accounts704 values(1),(2);insert into school_messages values(1);" >/dev/null
docker run -d --name "$API" --network "$NETWORK" -e PGDATABASE=fixture704 --mount "type=bind,source=$WORK/uploads,target=/data/chat-files" node:22-alpine node -e 'setInterval(()=>{},1000)' >/dev/null
export BACKUP_API_CONTAINER="$API" BACKUP_DB_CONTAINER="$DB" BACKUP_EXPECTED_UUID=fixture-uuid
export PATH="$WORK/bin:$PATH"
bash deploy/backup/export-verified.sh > "$WORK/export.tar"
test "$(docker inspect --format '{{.State.Running}}' "$API")" = true
tar -xOf "$WORK/export.tar" verification.json > "$WORK/result.json"
python3 - "$WORK/result.json" <<'CHECK'
import json,sys
value=json.load(open(sys.argv[1]))
assert value['databaseVerified'] and value['archiveVerified']
assert value['counts']['accounts704']==2 and value['counts']['school_messages']==1
CHECK
tar -xOf "$WORK/export.tar" files.sha256 | grep -Fq example.txt
if tar -xOf "$WORK/export.tar" files.sha256 | grep -Fq excluded.txt; then exit 1; fi
if BACKUP_EXPECTED_UUID=wrong-disk bash deploy/backup/export-verified.sh > "$WORK/wrong.tar" 2> "$WORK/wrong.log"; then exit 1; fi
grep -Fq BACKUP_SOURCE_UUID_MISMATCH "$WORK/wrong.log"
test "$(docker inspect --format '{{.State.Running}}' "$API")" = true
docker exec "$DB" psql -U postgres -d fixture704 -c 'drop table school_records' >/dev/null
if bash deploy/backup/export-verified.sh > "$WORK/failure.tar" 2> "$WORK/failure.log"; then exit 1; fi
test "$(docker inspect --format '{{.State.Running}}' "$API")" = true
test -z "$(docker ps -aq --filter 'name=704-backup-validation-')"
test -z "$(docker volume ls -q --filter 'name=704-backup-validation-')"
echo 'BACKUP_REAL_RESTORE_FIXTURE_OK'
