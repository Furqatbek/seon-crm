#!/usr/bin/env bash
# Brings the server to the latest version: new migrations, and the newest CRM
# image GitHub has built. Wait for the "CRM image" workflow to finish on
# GitHub before running it.
#
#   sudo deploy/vps-lite/update.sh
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
git -C "$HERE/../.." pull --ff-only
exec "$HERE/setup.sh"
