#!/usr/bin/env bash
# Deploys everything from AWS CloudShell: ./deploy.sh
# Running it again updates the app and keeps the email address and alert code.
# To change them: EMAIL=you@example.com ALERT_CODE=at-least-12-chars ./deploy.sh
# To add or change the RailCore key: read -rs RAILCORE_KEY; export RAILCORE_KEY; ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"
export AWS_DEFAULT_REGION=ap-south-1 AWS_REGION=ap-south-1 AWS_PAGER=""
STACK=agli-train

params=()
if ! aws cloudformation describe-stacks --stack-name "$STACK" >/dev/null 2>&1; then
  [ -n "${EMAIL:-}" ] || read -rp "Email address for alerts: " EMAIL
  [ -n "${RAILCORE_KEY:-}" ] || read -rsp "RailCore key for live trains (Enter to skip): " RAILCORE_KEY
  echo
  ALERT_CODE=${ALERT_CODE:-$(python3 -c 'import secrets; print(secrets.token_hex(8))')}
fi
[ -z "${EMAIL:-}" ] || params+=("Email=$EMAIL")
[ -z "${ALERT_CODE:-}" ] || params+=("AlertCode=$ALERT_CODE")
[ -z "${RAILCORE_KEY:-}" ] || params+=("RailcoreKey=$RAILCORE_KEY")

# No "sam build": the code uses only the standard library and the boto3 that Lambda provides.
sam deploy --template-file template.yaml --stack-name "$STACK" --resolve-s3 --capabilities CAPABILITY_IAM \
  --no-confirm-changeset --no-fail-on-empty-changeset ${params[@]+--parameter-overrides "${params[@]}"}

output() {
  aws cloudformation describe-stacks --stack-name "$STACK" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
api=$(output ApiUrl) site=$(output SiteId) url=$(output SiteUrl)

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
(cd frontend && npm ci --no-audit --no-fund && npm run build)
cp -r frontend/dist "$work/site"
echo "window.API_BASE = \"$api\";" > "$work/site/config.js"
python3 -c 'import shutil, sys; shutil.make_archive(sys.argv[1], "zip", sys.argv[2])' "$work/site" "$work/site"
read -r job upload < <(aws amplify create-deployment --app-id "$site" --branch-name main \
  --query '[jobId,zipUploadUrl]' --output text)
curl -fsS -H "Content-Type: application/zip" -T "$work/site.zip" "$upload"
aws amplify start-deployment --app-id "$site" --branch-name main --job-id "$job" >/dev/null

status=PENDING
for _ in $(seq 60); do
  status=$(aws amplify get-job --app-id "$site" --branch-name main --job-id "$job" --query job.summary.status --output text)
  case $status in SUCCEED) break ;; FAILED | CANCELLED) break ;; esac
  sleep 3
done
[ "$status" = SUCCEED ] || { echo "Page deployment ended as $status" >&2; exit 1; }

echo
echo "Page:    $url"
echo "API:     $api/health -> $(curl -fsS "$api/health")"
[ -z "${ALERT_CODE:-}" ] || echo "Alert code (save it, do not publish it): $ALERT_CODE"
[ -z "${EMAIL:-}" ] || echo "Now open the confirmation email from AWS and click the link."
