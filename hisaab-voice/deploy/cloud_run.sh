#!/usr/bin/env bash
# Deploy the ADK web UI with live voice to Cloud Run (for the demo video and judges' link).
# Usage: PROJECT=my-project ./deploy/cloud_run.sh
# Cloud Run has a monthly free tier; keep max instances at 1 so the JSON ledger stays consistent.
set -euo pipefail
: "${PROJECT:?set PROJECT}"
REGION="${REGION:-asia-south1}"
cd "$(dirname "$0")/.."
adk deploy cloud_run \
  --project "$PROJECT" \
  --region "$REGION" \
  --service_name hisaab-voice \
  --with_ui \
  --env GOOGLE_GENAI_USE_ENTERPRISE=TRUE \
  --env GOOGLE_CLOUD_PROJECT="$PROJECT" \
  --env GOOGLE_CLOUD_LOCATION=us-central1 \
  --env HISAAB_AGENT=FA-01 \
  hisaab_voice
gcloud run services update hisaab-voice --project "$PROJECT" --region "$REGION" --max-instances 1
