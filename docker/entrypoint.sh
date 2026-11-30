#!/bin/sh
set -e
node /app/docker/forward.mjs &
exec npx next start -H 0.0.0.0 -p 3000
