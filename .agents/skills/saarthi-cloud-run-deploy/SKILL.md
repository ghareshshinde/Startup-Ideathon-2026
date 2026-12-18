---
name: saarthi-cloud-run-deploy
description: Enforce Saarthi's $0 hard-stop Cloud Run deployment guardrails, Secret Manager bindings, free-tier Gemini model allowlists, and live-pitch warm-up flag rules.
---

# Saarthi Cloud Run Deployment Guardrails

Use this skill before modifying `Dockerfile`, `cloudbuild.yaml`, `infra/setup.sh`, `infra/teardown.sh`, or `server/quotaGuard.ts`.

## Canonical Service Profile
- **Project ID:** `gen-lang-client-0494334017`
- **Service Name:** `saarthi`
- **Region:** `asia-south1`
- **Artifact Registry:** `asia-south1-docker.pkg.dev/gen-lang-client-0494334017/saarthi-apps/saarthi`
- **Container Port:** `3000` (health check: `GET /api/health`)

## Mandatory $0 Hard-Stop Constraints
1. **Default Idle Cost = $0:** `infra/setup.sh` and `cloudbuild.yaml` MUST default to `--min-instances=0` and `--max-instances=1`, `--cpu=1`, `--memory=512Mi`, `--concurrency=40`.
2. **Temporary Warm Pitch Flag:** Only set `--min-instances=1` via `./infra/setup.sh --warm` (or `MIN_INSTANCES=1`) during a live pitch window to eliminate cold starts. Always run `gcloud run services update saarthi --region=asia-south1 --min-instances=0` immediately after judging.
3. **Secrets Stay in Secret Manager:** Never put API keys in `env` blocks or build args. Require `GEMINI_API_KEY=GEMINI_API_KEY:latest` via `--set-secrets`; `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are optional and only mounted when populated so deferred Stripe setups deploy cleanly.
4. **Runtime Model & Grounding Gates:**
   - `SAARTHI_ZERO_COST_MODE=true` restricts calls to `FREE_TIER_MODELS` (`gemini-4-hydrogen`, `gemini-4-live`, `gemini-3.5-flash-lite`) and rejects `PAID_ONLY_MODELS`.
   - `ENABLE_SEARCH_GROUNDING=false` keeps Google Search grounding disabled by default.
   - Daily caps (`SAARTHI_DAILY_USER_AI_LIMIT=60`, `SAARTHI_DAILY_GLOBAL_AI_LIMIT=300`, `SAARTHI_DAILY_USER_LIVE_LIMIT=20`, `SAARTHI_DAILY_GLOBAL_LIVE_LIMIT=100`) fail gracefully back to Saarthi's deterministic rules engine without user disruption.
