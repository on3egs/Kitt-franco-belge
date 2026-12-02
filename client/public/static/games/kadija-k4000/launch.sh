#!/bin/sh
cd "$(dirname "$0")" || exit 1
PORT=8765
port_free() {
  if command -v python3 >/dev/null 2>&1; then
    python3 - "$1" <<'PY'
import socket, sys
s = socket.socket()
try:
    s.bind(("127.0.0.1", int(sys.argv[1])))
except OSError:
    sys.exit(1)
finally:
    s.close()
PY
  else
    return 0
  fi
}
while ! port_free "$PORT"; do PORT=$((PORT + 1)); done
echo "$PORT" > .kadija-server.port
echo "KADIJA K4000  http://127.0.0.1:$PORT/"
if command -v xdg-open >/dev/null 2>&1; then xdg-open "http://127.0.0.1:$PORT/" >/dev/null 2>&1 & fi
exec python3 -m http.server "$PORT" --bind 127.0.0.1
