#!/usr/bin/env bash
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true || exit 2
WORK=$(mktemp -d "${RUNNER_TEMP:?}/704-image-fixture.XXXXXXXX")
cleanup(){ case "$WORK" in "$RUNNER_TEMP"/704-image-fixture.*) rm -rf -- "$WORK";; *) exit 1;;esac; }
trap cleanup EXIT
git archive HEAD server | (umask 077; tar -xf - -C "$WORK")
chmod 600 "$WORK/server/"*.mjs "$WORK/server/"*.json
docker build -t 704-api-permission-fixture "$WORK/server"
docker run --rm --network none --cap-drop ALL --security-opt no-new-privileges 704-api-permission-fixture node --input-type=module -e '
 import {readFileSync} from "node:fs";
 import {db} from "./db.mjs";
 import "./full-backup.mjs";
 import data from "./package.json" with {type:"json"};
 if(process.getuid()!==1000)throw Error("API must run as node");
 const status=readFileSync("/proc/self/status","utf8");
 if(!/^NoNewPrivs:\s+1$/m.test(status)||!/^CapBnd:\s+0+$/m.test(status))throw Error("API privilege restrictions are required");
 await db.end();console.log("API_PRIVATE_SOURCE_PERMISSIONS_OK",data.version);
'
