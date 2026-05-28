#!/usr/bin/env bash
# Dev helper — bring the local stack up (postgres in Docker + fresh schema + dev server)
# or tear it back down.
#
# Usage:
#   scripts/dev.sh up     # start container, reset DB, seed, run pnpm dev (foreground)
#   scripts/dev.sh down   # stop dev server on :3000, stop + remove postgres container
#   scripts/dev.sh        # alias for `up`
#
# Ctrl+C while `up` is running leaves the container in place (so you can `up` again
# quickly) but stops the dev server. Use `down` for a full teardown.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

CONTAINER="khaandaan-pg"
PG_PORT="5432"
DEV_PORT="3000"
PG_USER="postgres"
PG_PASS="postgres"

# ─── helpers ─────────────────────────────────────────────────────────────────
log()  { printf '\033[1;36m[dev]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[dev]\033[0m %s\n' "$*" >&2; }
die()  { printf '\033[1;31m[dev]\033[0m %s\n' "$*" >&2; exit 1; }

require_docker() {
  command -v docker >/dev/null 2>&1 || die "docker not found in PATH"
  docker info >/dev/null 2>&1 || die "Docker daemon isn't running — open Docker Desktop."
}

container_state() {
  # echoes: running | stopped | missing
  if docker ps --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    echo running
  elif docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER"; then
    echo stopped
  else
    echo missing
  fi
}

wait_for_pg() {
  log "waiting for postgres to accept connections…"
  local tries=0
  until docker exec "$CONTAINER" pg_isready -h localhost -U "$PG_USER" >/dev/null 2>&1; do
    tries=$((tries + 1))
    if [ "$tries" -gt 60 ]; then
      die "postgres didn't become ready in 60s — check 'docker logs $CONTAINER'"
    fi
    sleep 0.5
  done
  log "postgres ready."
}

kill_dev_server() {
  # Best-effort: kill anything bound to DEV_PORT.
  if command -v lsof >/dev/null 2>&1; then
    local pids
    pids=$(lsof -ti tcp:"$DEV_PORT" 2>/dev/null || true)
    if [ -n "$pids" ]; then
      log "killing process(es) on :$DEV_PORT — $pids"
      # shellcheck disable=SC2086
      kill $pids 2>/dev/null || true
      sleep 0.5
      # shellcheck disable=SC2086
      kill -9 $pids 2>/dev/null || true
    fi
  else
    warn "lsof not found; can't auto-kill processes on :$DEV_PORT"
  fi
}

# ─── subcommands ─────────────────────────────────────────────────────────────
cmd_up() {
  require_docker
  kill_dev_server

  case "$(container_state)" in
    running)
      log "container '$CONTAINER' already running."
      ;;
    stopped)
      log "starting existing container '$CONTAINER'…"
      docker start "$CONTAINER" >/dev/null
      ;;
    missing)
      log "creating container '$CONTAINER' (postgres:16 on :$PG_PORT)…"
      docker run --name "$CONTAINER" \
        -e POSTGRES_PASSWORD="$PG_PASS" \
        -p "$PG_PORT:5432" \
        -d postgres:16 >/dev/null
      ;;
  esac

  wait_for_pg

  log "resetting schema (drop + recreate public)…"
  docker exec -i -e PGPASSWORD="$PG_PASS" "$CONTAINER" \
    psql -h localhost -U "$PG_USER" \
    -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;' >/dev/null

  log "applying drizzle schema (pnpm db:push)…"
  pnpm db:push

  log "seeding (pnpm bootstrap)…"
  pnpm bootstrap

  log "seeding large placeholder family for testing (pnpm seed:large)…"
  pnpm seed:large

  log "starting dev server on http://localhost:$DEV_PORT (Ctrl+C to stop)"
  log "tip: run 'scripts/dev.sh down' in another shell for a full teardown."
  # `exec` so signals (Ctrl+C) reach pnpm/next directly.
  exec pnpm dev
}

cmd_down() {
  require_docker
  kill_dev_server
  case "$(container_state)" in
    running|stopped)
      log "stopping container '$CONTAINER'…"
      docker stop "$CONTAINER" >/dev/null 2>&1 || true
      log "removing container '$CONTAINER'…"
      docker rm "$CONTAINER" >/dev/null 2>&1 || true
      ;;
    missing)
      log "no '$CONTAINER' container to remove."
      ;;
  esac
  log "down."
}

# ─── dispatch ────────────────────────────────────────────────────────────────
case "${1:-up}" in
  up)   cmd_up ;;
  down) cmd_down ;;
  -h|--help|help)
    sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'
    ;;
  *) die "unknown subcommand: $1 (use 'up' or 'down')" ;;
esac
