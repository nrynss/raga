#!/usr/bin/env bash
#
# Starts (or replaces) the raga container on the Traefik host. Run as root on
# foleyflow after building the image, for example:
#
#   IMAGE=raga:<commit> /srv/raga/deploy/docker-run.sh
#
# Settings (environment):
#   IMAGE         image to run (required)
#   PUBLIC_HOST   public host name (raga.nryn.dev)
#   NAME          container name (raga)
#   NETWORK       Docker network shared with Traefik (proxy)
#   MEMORY_LIMIT  memory cap, swap included (256m)
#
set -euo pipefail

IMAGE="${IMAGE:?set IMAGE, e.g. raga:<commit>}"
PUBLIC_HOST="${PUBLIC_HOST:-raga.nryn.dev}"
NAME="${NAME:-raga}"
NETWORK="${NETWORK:-proxy}"
MEMORY_LIMIT="${MEMORY_LIMIT:-256m}"
PORT=8080
ROUTER=raga

if [[ ! "${PUBLIC_HOST}" =~ ^[a-z0-9.-]+$ ]]; then
  echo "error: PUBLIC_HOST '${PUBLIC_HOST}' is not a lowercase host name" >&2
  exit 1
fi

if ! docker image inspect "${IMAGE}" >/dev/null 2>&1; then
  echo "error: image '${IMAGE}' is not loaded on this host" >&2
  exit 1
fi

if docker container inspect "${NAME}" >/dev/null 2>&1; then
  docker rm -f "${NAME}" >/dev/null
fi

docker run -d \
  --name "${NAME}" \
  --restart unless-stopped \
  --platform linux/amd64 \
  --network "${NETWORK}" \
  --read-only \
  --cap-drop ALL \
  --security-opt no-new-privileges:true \
  --memory "${MEMORY_LIMIT}" \
  --memory-swap "${MEMORY_LIMIT}" \
  --pids-limit 64 \
  --user 65532:65532 \
  -e PORT="${PORT}" \
  --label traefik.enable=true \
  --label "traefik.docker.network=${NETWORK}" \
  --label "traefik.http.routers.${ROUTER}.entrypoints=websecure" \
  --label "traefik.http.routers.${ROUTER}.rule=Host(\`${PUBLIC_HOST}\`)" \
  --label "traefik.http.routers.${ROUTER}.tls=true" \
  --label "traefik.http.routers.${ROUTER}.tls.certresolver=letsencrypt" \
  --label "traefik.http.routers.${ROUTER}.service=${ROUTER}" \
  --label "traefik.http.services.${ROUTER}.loadbalancer.server.port=${PORT}" \
  --label "traefik.http.services.${ROUTER}.loadbalancer.healthcheck.path=/healthz" \
  --label "traefik.http.services.${ROUTER}.loadbalancer.healthcheck.interval=15s" \
  --label "traefik.http.services.${ROUTER}.loadbalancer.healthcheck.timeout=3s" \
  "${IMAGE}"

docker ps --filter "name=^/${NAME}$" --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}'
