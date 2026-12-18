#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-gen-lang-client-0494334017}"
REGION="${REGION:-asia-south1}"
SERVICE_NAME="${SERVICE_NAME:-saarthi}"
REPO_NAME="${REPO_NAME:-saarthi-apps}"

gcloud config set project "${PROJECT_ID}"

echo "Deleting Cloud Run service ${SERVICE_NAME} in ${REGION}..."
gcloud run services delete "${SERVICE_NAME}" --region="${REGION}" --quiet || true

echo "Deleting Artifact Registry repository ${REPO_NAME} in ${REGION}..."
gcloud artifacts repositories delete "${REPO_NAME}" --location="${REGION}" --quiet || true

echo "Teardown complete. Secret Manager secrets and Firestore database were left untouched."
