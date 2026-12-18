# Saarthi

Saarthi is a family money companion built for households living together or across cities. It reads emails, statements, and cupboard papers safely, explains bills and nominees in plain English and Hindi, and runs a deterministic cashflow simulation so missed dues, expiring policies, and missing nominees are spotted early.

## Architecture & $0 Hard-Stop Design

- **Frontend:** Static HTML/TS pages (`saarthi/index.html`, `saarthi/app/*.html`) plus React/Vite entry modules backed by a shared Firebase Client SDK layer (`saarthi/app/firebase-client.ts`).
- **Backend:** Express + WebSocket server (`server.ts`, bundled to `server.js`) enforcing:
  - Firebase ID Token verification (`server/firebaseAuth.ts`) on all protected AI, Live voice, and billing routes.
  - Strict tenant ownership on Stripe Checkout sessions, wallets, and transaction histories (`server/billing.ts`).
  - Client & server PII masking (`src/engine/masker.ts`, `server/security.ts`) before any Gemini request.
  - **$0 Hard-Stop Guard (`server/quotaGuard.ts`):**
    - Allowlists only free-tier models (`gemini-4-hydrogen`, `gemini-4-live`, `gemini-3.5-flash-lite`) and blocks paid-only models (`gemini-4-neon`, `gemini-4-carbon`, `gemini-4-argon`).
    - Disables Google Search grounding by default (`ENABLE_SEARCH_GROUNDING=false`).
    - Enforces daily per-user and global AI + Live session caps (`SAARTHI_DAILY_USER_AI_LIMIT=25`, `SAARTHI_DAILY_GLOBAL_AI_LIMIT=150`, `SAARTHI_DAILY_USER_LIVE_LIMIT=5`, `SAARTHI_DAILY_GLOBAL_LIVE_LIMIT=30`) with deterministic rule-engine fallbacks when quotas are reached.
    - Caps Live voice sessions at 2 minutes (`LIVE_SESSION_MAX_MS=120000`) and paper scans to a single sequential vision call.
- **Database:** Cloud Firestore (`firebase-applet-config.json` -> `ai-studio-startupideathon2-a9e8ef4e-65dc-4c41-bf6e-95c07458dce3`) protected by Eight-Pillars `firestore.rules` scoped strictly to authenticated, email-verified owners (`/users/{userId}` and subcollections `members`, `papers`, `items`, `billing`).

## Local Development & Verification

1. Configure server secrets in `.env` (never commit `.env`; copy from `.env.example`):
   ```bash
   cp .env.example .env
   ```
2. Install dependencies & run dev server on port 3000:
   ```bash
   npm install
   npm run dev
   ```
3. Run tests, TypeScript checks, production build, and Firestore rules lint:
   ```bash
   npm test
   npm run lint
   npm run build
   npx eslint firestore.rules
   ```

## Google Cloud Run Deployment ($0 Profile)

> **Important Cost Note:** Google Cloud Billing Budgets are notification-only and do not automatically shut off API calls. Saarthi's application-layer guard in `server/quotaGuard.ts` (`SAARTHI_ZERO_COST_MODE=true`) enforces free-tier model locks and daily request ceilings in code, while Cloud Run uses `--min-instances=0 --max-instances=1 --memory=512Mi` in `asia-south1`.

1. Deploy from Cloud Shell using `infra/setup.sh`:
   ```bash
   chmod +x infra/setup.sh infra/teardown.sh
   PROJECT_ID=gen-lang-client-0494334017 \
   REGION=asia-south1 \
   BILLING_ACCOUNT_ID=XXXXXX-XXXXXX-XXXXXX \
   ALERT_EMAIL=you@example.com \
   GEMINI_API_KEY=... \
   ./infra/setup.sh
   ```
2. Clean up Cloud Run service and Artifact Registry repository anytime:
   ```bash
   ./infra/teardown.sh
   ```
