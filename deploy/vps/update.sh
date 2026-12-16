#!/usr/bin/env bash
# Brings the server to the latest version of this branch: new code, new
# migrations, the CRM rebuilt. Data and secrets are kept.
#
#   sudo deploy/vps/update.sh
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
git -C "$HERE/../.." pull --ff-only
exec "$HERE/setup.sh"
