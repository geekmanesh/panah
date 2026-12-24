#!/usr/bin/env bash
set -euo pipefail

API="${API_URL:-http://localhost:8000}"
PASSWORD="${SMOKE_PASSWORD:-Sup3r-secret-pass}"
SUFFIX="$(date +%s)"
ALICE="alice-${SUFFIX}"
BOB="bob-${SUFFIX}"

json_get() {
  python3 -c 'import json,sys; print(json.load(sys.stdin)[sys.argv[1]])' "$1"
}

echo "Waiting for ${API}/api/health/"
for _ in $(seq 1 30); do
  if curl -fsS "${API}/api/health/" >/dev/null; then
    break
  fi
  sleep 1
done
curl -fsS "${API}/api/health/"
echo

register() {
  curl -fsS -X POST "${API}/api/auth/register/" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"$1\",\"password\":\"${PASSWORD}\"}"
}

echo "Registering ${ALICE} and ${BOB}"
ALICE_BODY="$(register "${ALICE}")"
BOB_BODY="$(register "${BOB}")"
ALICE_TOKEN="$(printf '%s' "${ALICE_BODY}" | json_get access)"
BOB_TOKEN="$(printf '%s' "${BOB_BODY}" | json_get access)"

echo "Creating a direct room"
ROOM_BODY="$(curl -fsS -X POST "${API}/api/rooms/direct/" \
  -H "Authorization: Bearer ${ALICE_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"${BOB}\"}")"
ROOM_ID="$(printf '%s' "${ROOM_BODY}" | json_get id)"

CLIENT_ID="$(python3 -c 'import uuid; print(uuid.uuid4())')"
echo "Sending a message in ${ROOM_ID}"
curl -fsS -X POST "${API}/api/rooms/${ROOM_ID}/messages/" \
  -H "Authorization: Bearer ${ALICE_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "{\"client_id\":\"${CLIENT_ID}\",\"body\":\"hello from smoke\"}"
echo

echo "Reading history as ${BOB}"
HISTORY="$(curl -fsS "${API}/api/rooms/${ROOM_ID}/messages/" \
  -H "Authorization: Bearer ${BOB_TOKEN}")"
printf '%s\n' "${HISTORY}"
printf '%s' "${HISTORY}" | python3 -c 'import json,sys; body=json.load(sys.stdin)["results"][0]["body"]; assert body=="hello from smoke", body'
echo "Smoke check passed"
