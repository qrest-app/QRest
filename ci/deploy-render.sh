#!/usr/bin/env bash
# Deploys one commit to one Render service and waits until it is live and answers
# (WBS 7.1, D-CICD-2, D-CICD-3; CLAUDE.md section 1, "API host is Render"). Used for
# the API (a web service) and for the web app (a static site, decision 11).
#
# Called by the deploy jobs of .github/workflows/ci.yml after the migration step.
# Render's API is used with curl and jq, both already on the GitHub runner, so the
# pipeline needs no Render CLI or other new tool.
#
# Environment:
#   RENDER_API_KEY     Render API key (GitHub secret; never printed)
#   RENDER_SERVICE_ID  id of the service, srv-... (GitHub secret per environment)
#   COMMIT_SHA         commit to deploy: the one the test job just tested
#   API_URL            public address of the API, for the /health check
#   SITE_URL           public address of the web app, instead of API_URL: the
#                      check is then GET / with HTTP 200 (a static site has no /health)
#
# Exit code 0 only when Render reports the deploy "live" and the check passes:
# GET /health answers 200 with status "ok" (API), or GET / answers 200 (web app).
# Any other end fails the job (D-CICD-3). Render lists
# zero-downtime deploys only for paid plans, so on the free plan the switch to
# the new version may leave a short gap.
set -euo pipefail

: "${RENDER_API_KEY:?}" "${RENDER_SERVICE_ID:?}" "${COMMIT_SHA:?}"
[ -n "${API_URL:-}" ] || [ -n "${SITE_URL:-}" ] || { echo "Set API_URL or SITE_URL" >&2; exit 1; }

API="https://api.render.com/v1/services/${RENDER_SERVICE_ID}"
DEPLOY_TIMEOUT_S=${DEPLOY_TIMEOUT_S:-1200}  # a free instance builds slowly
HEALTH_TIMEOUT_S=${HEALTH_TIMEOUT_S:-120}   # a sleeping free instance needs ~1 min to wake

render() {
  curl -sS --fail-with-body -H "Authorization: Bearer ${RENDER_API_KEY}" \
    -H "Accept: application/json" "$@"
}

echo "Starting deploy of ${COMMIT_SHA} on ${RENDER_SERVICE_ID}"
response=$(render -X POST -H "Content-Type: application/json" \
  -d "{\"commitId\":\"${COMMIT_SHA}\"}" "${API}/deploys")
deploy_id=$(jq -r '.id // empty' <<<"$response")

# Render may answer 202 "Queued" without a body; then find the deploy of this commit.
if [ -z "$deploy_id" ]; then
  for _ in 1 2 3 4 5 6; do
    sleep 5
    deploy_id=$(render "${API}/deploys?limit=10" |
      jq -r --arg sha "$COMMIT_SHA" '[.[] | .deploy | select(.commit.id == $sha)][0].id // empty')
    [ -n "$deploy_id" ] && break
  done
fi
[ -n "$deploy_id" ] || { echo "Render did not create a deploy for ${COMMIT_SHA}" >&2; exit 1; }
echo "Deploy ${deploy_id} created"

deadline=$((SECONDS + DEPLOY_TIMEOUT_S))
while :; do
  status=$(render "${API}/deploys/${deploy_id}" | jq -r '.status')
  echo "Deploy status: ${status}"
  case "$status" in
    live) break ;;
    build_failed | update_failed | canceled | deactivated | pre_deploy_failed)
      echo "Deploy ${deploy_id} ended as ${status}" >&2
      exit 1 ;;
  esac
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "Deploy ${deploy_id} not live after ${DEPLOY_TIMEOUT_S}s" >&2
    exit 1
  fi
  sleep 15
done

deadline=$((SECONDS + HEALTH_TIMEOUT_S))

# Web app (static site): the page itself must answer from its public address.
if [ -z "${API_URL:-}" ]; then
  until code=$(curl -sS -o /dev/null -w '%{http_code}' "${SITE_URL%/}/" 2>/dev/null) && [ "$code" = 200 ]; do
    if [ "$SECONDS" -ge "$deadline" ]; then
      echo "GET ${SITE_URL%/}/ not 200 after ${HEALTH_TIMEOUT_S}s" >&2
      exit 1
    fi
    sleep 5
  done
  echo "Site answers: GET ${SITE_URL%/}/ 200"
  exit 0
fi

# API: Render's own health check already gated the switch; this checks it from
# outside, through the public address the web app uses (US-CICD-03).
until body=$(curl -sS --fail "${API_URL%/}/health" 2>/dev/null) &&
      [ "$(jq -r '.status' <<<"$body")" = "ok" ]; do
  if [ "$SECONDS" -ge "$deadline" ]; then
    echo "GET ${API_URL%/}/health not ok after ${HEALTH_TIMEOUT_S}s" >&2
    exit 1
  fi
  sleep 5
done
echo "Healthy: ${body}"
