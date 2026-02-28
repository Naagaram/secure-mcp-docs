#!/usr/bin/env bash
set -euo pipefail

rg -n --hidden --glob '!**/.git/**' --glob '!tests/**' '(api[_-]?key|secret|password)\s*[:=]\s*["\x27]?[A-Za-z0-9_\-]{12,}' . && {
  echo "Potential secrets detected."
  exit 1
}

echo "No obvious plaintext secrets found."
