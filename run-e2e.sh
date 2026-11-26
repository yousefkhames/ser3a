#!/bin/sh
# starts a throwaway static server, runs the browser test, stops the server
cd "$(dirname "$0")"
python3 -m http.server 18731 >/dev/null 2>&1 &
PID=$!
sleep 1
BASE_URL=http://localhost:18731/ node tests/e2e.mjs "${1:-/tmp/shots}"
CODE=$?
kill $PID
exit $CODE
