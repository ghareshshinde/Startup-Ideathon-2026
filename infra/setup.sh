#!/usr/bin/env bash
set -euo pipefail

# Saarthi GCP / Cloud Run $0 Hard-Stop Provisioning Script
# Usage:
#   ./infra/setup.sh                     # Strict $0 default (min-instances=0)
#   ./infra/setup.sh --warm              # Live pitch window (min-instances=1 to skip cold start; remember to scale back to 0)
#   ./infra/setup.sh --warm --dry-run    # Print exact deployment config without modifying GCP
#
# NOTE ON BUDGET ENFORCEMENT:
#   Google Cloud Billing Budgets are notification-only (email/PubSub); they do NOT automatically
#   stop Vertex/Gemini API calls or Cloud Run requests. Hard $0 spend safety comes from:
#     1. Free-tier Cloud Run sizing (--min-instances=0 by default, --max-instances=1, --memory=512Mi, --cpu=1)
#     2. Server-side $0 quota & free-tier model allowlist in server/quotaGuard.ts (SAARTHI_ZERO_COST_MODE=true)

PROJECT_ID="${PROJECT_ID:-gen-lang-client-0494334017}"
REGION="${REGION:-asia-south1}"
SERVICE_NAME="${SERVICE_NAME:-saarthi}"
REPO_NAME="${REPO_NAME:-saarthi-apps}"
BILLING_ACCOUNT_ID="${BILLING_ACCOUNT_ID:-}"
ALERT_EMAIL="${ALERT_EMAIL:-}"
MIN_INSTANCES="${MIN_INSTANCES:-0}"
DRY_RUN=0

for arg in "$@"; do
  case "${arg}" in
    --warm)
      MIN_INSTANCES=1
      ;;
    --dry-run)
      DRY_RUN=1
      ;;
    *)
      echo "Unknown option: ${arg}" >&2
      echo "Usage: $0 [--warm] [--dry-run]" >&2
      exit 1
      ;;
  esac
done

IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO_NAME}/${SERVICE_NAME}:manual"
ENV_VARS="NODE_ENV=production,FIREBASE_PROJECT_ID=${PROJECT_ID},SAARTHI_ZERO_COST_MODE=true,ENABLE_SEARCH_GROUNDING=false,SAARTHI_DAILY_USER_AI_LIMIT=60,SAARTHI_DAILY_GLOBAL_AI_LIMIT=300,SAARTHI_DAILY_USER_LIVE_LIMIT=20,SAARTHI_DAILY_GLOBAL_LIVE_LIMIT=100"

# Always require GEMINI_API_KEY; Stripe secrets are optional when payments are deferred.
SECRETS="GEMINI_API_KEY=GEMINI_API_KEY:latest"
if [ -n "${STRIPE_SECRET_KEY:-}" ]; then
  SECRETS="${SECRETS},STRIPE_SECRET_KEY=STRIPE_SECRET_KEY:latest"
fi
if [ -n "${STRIPE_WEBHOOK_SECRET:-}" ]; then
  SECRETS="${SECRETS},STRIPE_WEBHOOK_SECRET=STRIPE_WEBHOOK_SECRET:latest"
fi

if [ "${DRY_RUN}" -eq 1 ]; then
  echo "=== Saarthi Cloud Run Dry-Run Summary ==="
  echo "Project ID     : ${PROJECT_ID}"
  echo "Region         : ${REGION}"
  echo "Service Name   : ${SERVICE_NAME}"
  echo "Artifact Image : ${IMAGE}"
  echo "Min Instances  : ${MIN_INSTANCES} (default 0 for \$0 idle; 1 with --warm)"
  echo "Max Instances  : 1 (cpu=1, memory=512Mi, concurrency=40, port=3000)"
  echo "Env Vars       : ${ENV_VARS}"
  echo "Secrets        : ${SECRETS} (STRIPE_* optional; omitted unless set)"
  if [ "${MIN_INSTANCES}" -gt 0 ]; then
    echo "After judging  : gcloud run services update ${SERVICE_NAME} --region=${REGION} --min-instances=0"
  fi
  exit 0
fi

echo "Configuring gcloud project=${PROJECT_ID} region=${REGION} (min-instances=${MIN_INSTANCES})..."
gcloud config set project "${PROJECT_ID}"

# 1. Enable only the minimum required GCP services
gcloud services enable \
  run.googleapis.com \
  artifactregistry.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  billingbudgets.googleapis.com

# 2. Artifact Registry repository for Saarthi container images
if ! gcloud artifacts repositories describe "${REPO_NAME}" --location="${REGION}" >/dev/null 2>&1; then
  gcloud artifacts repositories create "${REPO_NAME}" \
    --repository-format=docker \
    --location="${REGION}" \
    --description="Saarthi Cloud Run container images"
fi

# 3. Secret Manager entries (<= 6 free active versions total)
has_secret_version() {
  local name="$1"
  [ "$(gcloud secrets versions list "${name}" --filter='state=ENABLED' --limit=1 --format='value(name)' 2>/dev/null | wc -l)" -gt 0 ]
}

ensure_required_secret() {
  local name="$1"
  local env_val="${!name:-}"
  if ! gcloud secrets describe "${name}" >/dev/null 2>&1; then
    gcloud secrets create "${name}" --replication-policy="automatic"
  fi
  if [ -n "${env_val}" ]; then
    printf "%s" "${env_val}" | gcloud secrets versions add "${name}" --data-file=-
  elif ! has_secret_version "${name}"; then
    echo "ERROR: Required secret ${name} has no active version. Re-run with:" >&2
    echo "  ${name}='YOUR_KEY' $0" >&2
    exit 1
  fi
}

maybe_optional_secret() {
  local name="$1"
  local env_val="${!name:-}"
  if [ -n "${env_val}" ]; then
    if ! gcloud secrets describe "${name}" >/dev/null 2>&1; then
      gcloud secrets create "${name}" --replication-policy="automatic"
    fi
    printf "%s" "${env_val}" | gcloud secrets versions add "${name}" --data-file=-
    echo "${name}=${name}:latest"
  elif gcloud secrets describe "${name}" >/dev/null 2>&1 && has_secret_version "${name}"; then
    echo "${name}=${name}:latest"
  fi
}

ensure_required_secret "GEMINI_API_KEY"
SECRETS="GEMINI_API_KEY=GEMINI_API_KEY:latest"
for opt in STRIPE_SECRET_KEY STRIPE_WEBHOOK_SECRET; do
  binding="$(maybe_optional_secret "${opt}")"
  if [ -n "${binding}" ]; then
    SECRETS="${SECRETS},${binding}"
  else
    echo "Skipping optional secret ${opt} (not set; app runs in non-Stripe \$0 mode)."
  fi
done

# 4. Build and deploy Cloud Run service within Always Free / $0 profile
gcloud builds submit --tag "${IMAGE}" .

gcloud run deploy "${SERVICE_NAME}" \
  --image "${IMAGE}" \
  --region "${REGION}" \
  --platform managed \
  --allow-unauthenticated \
  --port 3000 \
  --cpu 1 \
  --memory 512Mi \
  --min-instances "${MIN_INSTANCES}" \
  --max-instances 1 \
  --concurrency 40 \
  --timeout 120 \
  --set-env-vars "${ENV_VARS}" \
  --set-secrets "${SECRETS}"

# 5. Configure $0 Billing Budget Notification (notification only; app quotas enforce hard $0)
if [ -n "${BILLING_ACCOUNT_ID}" ]; then
  if [ -n "${ALERT_EMAIL}" ]; then
    echo "Creating monitoring email channel & $0 billing budget alert..."
    CHANNEL_ID="$(gcloud beta monitoring channels create \
      --display-name="Saarthi Budget Alert" \
      --type=email \
      --channel-labels="email_address=${ALERT_EMAIL}" \
      --format='value(name)')"
    gcloud billing budgets create \
      --billing-account="${BILLING_ACCOUNT_ID}" \
      --display-name="saarthi-zero-dollar-alert" \
      --budget-amount=0USD \
      --threshold-rule=percent=1.0 \
      --notifications-rule-monitoring-notification-channels="${CHANNEL_ID}" \
      --notifications-rule-disable-default-iam-recipients=false
  else
    gcloud billing budgets create \
      --billing-account="${BILLING_ACCOUNT_ID}" \
      --display-name="saarthi-zero-dollar-alert" \
      --budget-amount=0USD \
      --threshold-rule=percent=1.0
  fi
else
  echo "Skipping Billing Budget creation (set BILLING_ACCOUNT_ID=XXXXXX-XXXXXX-XXXXXX to create $0 alert)."
fi

gcloud run services describe "${SERVICE_NAME}" --region "${REGION}" --format='value(status.url)'

if [ "${MIN_INSTANCES}" -gt 0 ]; then
  echo ""
  echo "WARM PITCH INSTANCE ACTIVE (min-instances=${MIN_INSTANCES}). Scale back to \$0 right after judging with:"
  echo "  gcloud run services update ${SERVICE_NAME} --region=${REGION} --min-instances=0"
fi
