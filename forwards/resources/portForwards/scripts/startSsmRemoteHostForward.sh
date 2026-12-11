#!/usr/bin/env bash
set -euo pipefail

# Generic AWS SSM port-forward to a remote host (e.g. an RDS endpoint)
# through an SSM-managed instance, relayed by socat so the forward is
# reachable on 0.0.0.0 (sibling `api` container + host publish), not just
# the loopback address `aws ssm start-session` binds to.
#
#   0.0.0.0:LISTEN_PORT --socat--> 127.0.0.1:INTERNAL_PORT --SSM--> REMOTE_HOST:REMOTE_PORT
#
# Same shape as startSecurity16Sql.sh, but driven entirely by env so other
# forwards can reuse it.
#
# Environment (required):
#   SSM_TARGET       SSM-managed instance id that can reach REMOTE_HOST
#   SSM_PROFILE      aws profile used for the session
#   REMOTE_HOST      host the instance connects to
#   REMOTE_PORT      port on REMOTE_HOST
#   LISTEN_PORT      container-side listen port (bound 0.0.0.0)
#   INTERNAL_PORT    loopback port used between SSM and socat
# Environment (optional):
#   SSM_REGION                 aws region (default us-east-1)
#   FORWARD_LABEL              log prefix (default ssm-forward)
#   HEALTHCHECK_INTERVAL       seconds between listener probes (default 30)
#   HEALTHCHECK_FAILS          consecutive probe failures before exiting (default 3)

: "${SSM_TARGET:?SSM_TARGET is required}"
: "${SSM_PROFILE:?SSM_PROFILE is required}"
: "${REMOTE_HOST:?REMOTE_HOST is required}"
: "${REMOTE_PORT:?REMOTE_PORT is required}"
: "${LISTEN_PORT:?LISTEN_PORT is required}"
: "${INTERNAL_PORT:?INTERNAL_PORT is required}"
SSM_REGION="${SSM_REGION:-us-east-1}"
FORWARD_LABEL="${FORWARD_LABEL:-ssm-forward}"
HEALTHCHECK_INTERVAL="${HEALTHCHECK_INTERVAL:-30}"
HEALTHCHECK_FAILS="${HEALTHCHECK_FAILS:-3}"

SSM_PID=""
SOCAT_PID=""

log() { echo "[${FORWARD_LABEL}] $*"; }
err() { echo "[${FORWARD_LABEL}] $*" >&2; }

cleanup() {
  local pid
  for pid in "$SOCAT_PID" "$SSM_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill -TERM "$pid" 2>/dev/null || true
    fi
  done

  for _ in 1 2 3 4 5; do
    local any_alive=0
    for pid in "$SOCAT_PID" "$SSM_PID"; do
      if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
        any_alive=1
      fi
    done
    [[ "$any_alive" -eq 0 ]] && break
    sleep 0.2
  done

  for pid in "$SOCAT_PID" "$SSM_PID"; do
    if [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null; then
      kill -KILL "$pid" 2>/dev/null || true
    fi
  done

  # `aws ssm start-session` runs session-manager-plugin as a child. If the
  # aws process dies first, the plugin is orphaned but still holds our
  # stdout/stderr pipes open, so the port-forward manager never sees this
  # script exit and the forward looks "running" while it's dead. The manager
  # spawns us detached (we lead our own process group), so signal the whole
  # group, ignoring the signal ourselves.
  trap '' TERM
  kill -TERM 0 2>/dev/null || true
}

trap cleanup EXIT INT TERM

probe() {
  (echo > "/dev/tcp/127.0.0.1/${INTERNAL_PORT}") >/dev/null 2>&1
}

log "starting AWS SSM session (${SSM_PROFILE}, ${SSM_REGION}, ${SSM_TARGET}) on 127.0.0.1:${INTERNAL_PORT} -> ${REMOTE_HOST}:${REMOTE_PORT}"
aws ssm start-session \
  --region "${SSM_REGION}" \
  --target "${SSM_TARGET}" \
  --document-name AWS-StartPortForwardingSessionToRemoteHost \
  --parameters "{\"host\":[\"${REMOTE_HOST}\"],\"portNumber\":[\"${REMOTE_PORT}\"],\"localPortNumber\":[\"${INTERNAL_PORT}\"]}" \
  --profile "${SSM_PROFILE}" &
SSM_PID=$!

# Wait for the SSM listener to come up before starting the relay.
listener_up=0
for _ in $(seq 1 60); do
  if probe; then
    listener_up=1
    break
  fi
  if ! kill -0 "$SSM_PID" 2>/dev/null; then
    err "aws ssm exited before listener was up"
    exit 1
  fi
  sleep 0.5
done
if [[ "$listener_up" -ne 1 ]]; then
  err "SSM listener did not come up on 127.0.0.1:${INTERNAL_PORT} within 30s"
  exit 1
fi

log "starting socat relay 0.0.0.0:${LISTEN_PORT} -> 127.0.0.1:${INTERNAL_PORT}"
socat "TCP-LISTEN:${LISTEN_PORT},bind=0.0.0.0,fork,reuseaddr" "TCP:127.0.0.1:${INTERNAL_PORT}" &
SOCAT_PID=$!

# Supervise both children: if either dies, or the internal SSM listener
# stops accepting connections, exit non-zero so the port-forward manager
# marks it failed and auto-restarts it.
fail_count=0
while :; do
  if ! kill -0 "$SSM_PID" 2>/dev/null; then
    err "aws ssm process exited; tearing down relay"
    exit 1
  fi
  if ! kill -0 "$SOCAT_PID" 2>/dev/null; then
    err "socat relay exited; tearing down SSM session"
    exit 1
  fi

  if probe; then
    fail_count=0
  else
    fail_count=$((fail_count + 1))
    err "internal SSM listener probe failed (${fail_count}/${HEALTHCHECK_FAILS})"
    if [[ "$fail_count" -ge "$HEALTHCHECK_FAILS" ]]; then
      err "SSM listener unreachable after ${HEALTHCHECK_FAILS} probes; exiting"
      exit 1
    fi
  fi

  sleep "${HEALTHCHECK_INTERVAL}"
done
