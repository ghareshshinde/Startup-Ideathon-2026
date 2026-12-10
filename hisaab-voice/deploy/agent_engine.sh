#!/usr/bin/env bash
# Deploy to Agent Engine (Agent Runtime) so Gemini Enterprise can use the agent.
# Usage: PROJECT=my-project REGION=us-central1 ./deploy/agent_engine.sh
# Bills to the project. Check your free-trial credit before running.
set -euo pipefail
: "${PROJECT:?set PROJECT}"
REGION="${REGION:-us-central1}"
cd "$(dirname "$0")/.."
adk deploy agent_engine \
  --project "$PROJECT" \
  --region "$REGION" \
  --display_name "Hisaab Voice" \
  --description "Voice money ledger for field agents: money in and out, bank checks, dues, cash" \
  --update_if_exists \
  hisaab_voice
echo "Next: copy the reasoningEngines resource path printed above into docs/gemini-enterprise.md step 3."
