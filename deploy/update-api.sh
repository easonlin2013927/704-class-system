#!/usr/bin/env bash
set -euo pipefail
ROOT=/data/704-class-system
ENV_FILE="${API_ENV_FILE:-$HOME/.config/704-api/mail-0194.env}"
TAG="${1:-}"
APPROVED_SHA="${2:-}"
if [[ ! "$TAG" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ || ! "$APPROVED_SHA" =~ ^[a-f0-9]{40}$ ]]; then
  echo 'Usage: update-api.sh <version-tag> <approved-commit-sha>' >&2
  exit 2
fi
REPO=easonlin2013927/704-class-system
ARCHIVE="${API_RELEASE_ARCHIVE:?Set the verified source archive path}"
test -f "$ARCHIVE"
gh attestation verify "$ARCHIVE" --repo "$REPO" \
  --signer-workflow "$REPO/.github/workflows/release.yml" \
  --source-digest "$APPROVED_SHA" --source-ref refs/heads/main \
  --deny-self-hosted-runners
test "$(gh api "repos/$REPO/git/ref/tags/$TAG" --jq '.object.sha')" = "$APPROVED_SHA"
tar -xOf "$ARCHIVE" deploy/update-api.sh | cmp -s - "$0"

RELEASE_DIR=$(mktemp -d)
trap 'rm -rf -- "$RELEASE_DIR"' EXIT
tar -xf "$ARCHIVE" -C "$RELEASE_DIR"
VERSION="${TAG#v}"
IMAGE="announcement704/704-api:$VERSION"
TEST="api704-$TAG-test"
test -f "$ENV_FILE"
chmod 600 "$ENV_FILE"
# Keep the active container's bind mount and database network during an upgrade.
UPLOAD_STORAGE_HOST=$(docker inspect --format '{{range .Mounts}}{{if and (eq .Destination "/data/chat-files") (eq .Type "bind")}}{{.Source}}{{end}}{{end}}' api704)
DB_NETWORK=$(docker inspect --format '{{if eq (len .NetworkSettings.Networks) 1}}{{range $name, $network := .NetworkSettings.Networks}}{{$name}}{{end}}{{end}}' api704)
test -n "$UPLOAD_STORAGE_HOST"
test -d "$UPLOAD_STORAGE_HOST"
test -n "$DB_NETWORK"
VALIDATION_ENV_FILE="${API_VALIDATION_ENV_FILE:?Set the environment file for the restored validation database}"
VALIDATION_NETWORK="${API_VALIDATION_NETWORK:?Set the isolated Docker network for validation}"
PREDEPLOY_DUMP="${API_PREDEPLOY_DUMP:?Set the path to the verified full PostgreSQL dump}"
test -f "$VALIDATION_ENV_FILE"
test ! "$VALIDATION_ENV_FILE" -ef "$ENV_FILE"
test "$(docker network inspect --format '{{.Id}}' "$VALIDATION_NETWORK")" != "$(docker network inspect --format '{{.Id}}' "$DB_NETWORK")"
test "$(docker network inspect --format '{{.Internal}}' "$VALIDATION_NETWORK")" = true
chmod 600 "$VALIDATION_ENV_FILE"
VALIDATION_DB_CONTAINER=$(sed -n 's/^PGHOST=//p' "$VALIDATION_ENV_FILE")
test -n "$VALIDATION_DB_CONTAINER"
docker exec -i "$VALIDATION_DB_CONTAINER" pg_restore --list < "$PREDEPLOY_DUMP" >/dev/null
if ! grep -q '^FIREBASE_API_KEY=.' "$ENV_FILE"; then
  # Migrate the existing public Web key without printing it or copying other environment values.
  printf '\n' >> "$ENV_FILE"
  docker exec api704 node --input-type=module -e '
    import {firebaseConfig} from "./firebase-config.mjs";
    const key=firebaseConfig.apiKey;
    if(typeof key!=="string"||!/^AIza[A-Za-z0-9_-]+$/.test(key))process.exit(1);
    process.stdout.write("FIREBASE_API_KEY="+key+"\n");
  ' >> "$ENV_FILE"
fi
docker build -t "$IMAGE" "$RELEASE_DIR/server"
docker create --name "$TEST" --network "$VALIDATION_NETWORK" --restart no --cap-drop ALL --security-opt no-new-privileges \
  --env-file "$VALIDATION_ENV_FILE" --env MAIL_DELIVERY_DISABLED=true --env AGENTMAIL_API_KEY= --env BREVO_SMTP_KEY= --env MAIL_GMAIL_USER= --env MAIL_GMAIL_APP_PASSWORD= \
  --env CHAT_UPLOAD_DIR=/data/chat-files --mount 'type=volume,destination=/data/chat-files' "$IMAGE"
trap 'docker rm -fv "$TEST" >/dev/null 2>&1 || true; rm -rf -- "$RELEASE_DIR"' EXIT
docker start "$TEST"
validation_ready() {
  for attempt in {1..30}; do
    if docker exec "$TEST" node -e '
      fetch("http://127.0.0.1:7040/health",{signal:AbortSignal.timeout(3000)})
        .then(response=>{if(!response.ok)process.exitCode=1})
        .catch(()=>{process.exitCode=1})
    '; then return 0; fi
    sleep 2
  done
  return 1
}
ready() {
  for attempt in {1..30}; do
    if curl --max-time 3 -fsS "http://127.0.0.1:$1/health" >/dev/null; then return 0; fi
    sleep 2
  done
  return 1
}
today_ready() {
  docker exec "$1" node --input-type=module -e '
    import {db} from "./db.mjs";
    import {loadToday} from "./today.mjs";
    import {createClassroom} from "./classroom.mjs";
    try {
      for (const role of ["admin", "teacher", "assistant", "student"]) {
        await loadToday(db, {id: "00000000-0000-4000-8000-000000000001", role, permissions: {homework: true, records: true, publish: true, reports: true}});
        const user={id:"00000000-0000-4000-8000-000000000001",role,permissions:{collections:true,board_reply:true}};
        for(const resource of ["board","collections","presence","honors"]){
          await createClassroom(db).routes({path:"/school/"+resource,method:"GET",user,query:new URLSearchParams(),readBody:async()=>{throw Error("Unexpected write");},send:()=>{}});
        }
      }
      await db.query("select last_read_at from school_members limit 0");
      await db.query("select uploads_pending from school_messages limit 0");
      console.log("CLASSROOM_OK: board, collections, presence and chat schema passed");
      console.log("TODAY_OK: admin, teacher, assistant and student queries passed");
    } catch (error) {
      console.error("TODAY_FAILED", error.code || "UNKNOWN", error.message);
      process.exitCode = 1;
    } finally {
      await db.end();
    }
  '
}
validation_ready
today_ready "$TEST"
docker exec "$TEST" sh -c 'test -w /data/chat-files'
docker rm -fv "$TEST"
BACKUP="api704-pre-$TAG-$(date +%Y%m%d-%H%M%S)"
docker stop api704
if ! docker rename api704 "$BACKUP"; then
  docker start api704
  exit 1
fi
rollback() {
  docker rm -f api704 >/dev/null 2>&1 || true
  docker rename "$BACKUP" api704
  docker start api704
  echo 'DEPLOY_FAILED: previous API restored'
}
if docker create --name api704 --network "$DB_NETWORK" --restart unless-stopped --cap-drop ALL --security-opt no-new-privileges \
  -p 127.0.0.1:7040:7040 --env-file "$ENV_FILE" \
  --mount "type=bind,source=$UPLOAD_STORAGE_HOST,destination=/data/chat-files" "$IMAGE" && docker start api704 && ready 7040 && today_ready api704; then
  echo "DEPLOY_OK $TAG; BACKUP=$BACKUP"
else
  rollback
  exit 1
fi
