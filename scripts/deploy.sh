#!/usr/bin/env bash
# Deploy script used by the CD job (runs on the target server over SSH).
# Usage: EVENTHUB_IMAGE=ghcr.io/<owner>/eventhub:<tag> ./scripts/deploy.sh
set -euo pipefail

: "${EVENTHUB_IMAGE:?EVENTHUB_IMAGE must be set}"
export EVENTHUB_IMAGE

echo "Pulling $EVENTHUB_IMAGE"
docker pull "$EVENTHUB_IMAGE"
docker compose up -d --no-build eventhub

echo "Waiting for health check..."
for i in $(seq 1 20); do
  if curl -fsS http://localhost:3000/api/health >/dev/null; then
    echo "Deployment healthy."
    exit 0
  fi
  sleep 3
done

echo "Deployment failed health check - rolling back logs:" >&2
docker logs --tail 50 eventhub-container >&2
exit 1
