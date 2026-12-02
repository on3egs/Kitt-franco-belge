#!/bin/sh
cd "$(dirname "$0")" || exit 1
if [ -f .kadija-server.pid ]; then
  kill "$(cat .kadija-server.pid)" 2>/dev/null
  rm -f .kadija-server.pid
fi
if [ -f .kadija-server.port ]; then
  PORT=$(cat .kadija-server.port)
  if command -v fuser >/dev/null 2>&1; then fuser -k "${PORT}/tcp" >/dev/null 2>&1; fi
  rm -f .kadija-server.port
fi
echo "KADIJA K4000 arrêté."
