# Security Summary

This walkthrough documents the security, authentication, Firestore isolation, and `$0` cost safeguards implemented across Saarthi without altering any existing UI layout, theme, typography, or user-facing flows.

## Remediated Vulnerabilities & Hardening

1. **Unauthenticated AI & Billing Endpoints (`CWE-306`):**
   - *Before:* Protected endpoints (`/api/read`, `/api/ask`, `/api/papers/read`, `/api/family/read`, `/api/family/ask`, `/api/family/letter`, `/api/live-token`, `/api/live-tool`, `/api/billing/*`) could be invoked without Firebase authentication.
   - *After:* `server/firebaseAuth.ts` verifies RS256 Firebase ID Tokens against Google's official `securetoken@system.gserviceaccount.com` X.509 certificates (`aud`, `iss`, `exp`, `iat`, `email_verified == true`), enforced via `requireAuth` across `server.ts`, `server/familyAgent.ts`, `server/letterWriter.ts`, `server/paperReader.ts`, `server/billing.ts`, and WebSocket `init` in `server/liveVoiceBridge.ts`.

2. **Cross-Tenant Billing & Live Tool Exposure (`CWE-639` / IDOR):**
   - *Before:* `server/billing.ts` included an unscoped fallback (`stripe.checkout.sessions.list`) and unowned `customer`/`session_id` lookups; `/api/live-tool` only validated the opaque token.
   - *After:* Removed global `sessions.list`, bound Stripe customers and checkout sessions to `req.user.uid` (and `firebase_uid` metadata), and enforced owner checks on `/api/billing/test-session`, `/api/billing/test-complete`, `/api/billing/account`, `/api/billing/transactions`, `/api/billing/wallet`, `/api/billing/status`, `/api/billing/usage`, and `/api/live-tool`. Cross-tenant access returns `HTTP 403`.

3. **Unprotected Firestore Rules & Missing Schema Validation (`CWE-284`):**
   - *After:* Deployed Eight-Pillars `firestore.rules` (validated by `npx eslint firestore.rules` with zero warnings/errors and deployed to Firebase database `ai-studio-startupideathon2-a9e8ef4e-65dc-4c41-bf6e-95c07458dce3`): default deny, `/users/{userId}` and subcollections (`members`, `papers`, `items`, `billing`) restricted to `request.auth.uid == userId` and `email_verified == true`, strict allowed key sets, immutable `ownerId`/`createdAt`, and server timestamp checks (`request.time`).

4. **PII Egress Redaction Edge Case (`CWE-359`):**
   - *Fix in `src/engine/masker.ts`:* Updated negative lookaheads (`(?![\d]|,\d|\.\d)`) so grouped Aadhaar, phone, card, or account numbers followed by a grammatical comma (e.g. `Aadhaar 9999 8888 7777, email...`) are masked cleanly while preserving comma-formatted INR currency amounts (`Rs 1,23,456`).

5. **Strict `$0` Hard-Stop Controls (`server/quotaGuard.ts`, `infra/setup.sh`, `Dockerfile`):**
   - Model selection locked to free-tier models (`gemini-4-hydrogen`, `gemini-4-live`, `gemini-3.5-flash-lite`); paid models (`gemini-4-neon`, `gemini-4-carbon`, `gemini-4-argon`) blocked in code.
   - `ENABLE_SEARCH_GROUNDING` defaults to `false`; per-user and global daily AI/Live quotas (`25/day` user AI, `150/day` global AI, `5/day` user Live, `30/day` global Live) fall back to deterministic rules when exhausted.
   - Hard 2-minute Live session cap (`120_000` ms), single sequential vision read in `server/paperReader.ts`, and `2500` ms live video frame cadence in `saarthi/app/papers.ts`.
   - Cloud Run configured for `--min-instances=0 --max-instances=1 --memory=512Mi` in `asia-south1`, plus `$0` GCP Billing Budget Alert provisioning (noting budget alerts notify only while app-layer quotas enforce `$0` spend).

## PoC Verification

### 1. Security Rules Lint & Deployment
- Command: `npx eslint firestore.rules`
- Result: Exit code `0` (clean Eight-Pillars compliance).
- Deployed `firestore.rules` to project `gen-lang-client-0494334017`.

### 2. Automated Unit, API Auth/Ownership & AI Eval Suites
- Command: `npm test` (`SAARTHI_NO_LISTEN=1 tsx --test tests/*.test.ts`)
- Result: **6 suites, 25 tests, 25 passed, 0 failed**:
  - `tests/unit.test.ts`: PII masking, mail rule extraction, `$0` quota & model allowlist enforcement, RS256 Firebase JWT signature/expiry/aud/iss/email_verified verification.
  - `tests/api.test.ts`: Confirmed `401` on all unauthenticated protected routes and `403` cross-tenant blocking across checkout, status, and transaction routes for `user-a` vs `user-b`.
  - `tests/evals.test.ts`: 16-case golden evaluation suite covering extraction accuracy, cashflow math, English/Hindi grounding, letter digit verification, paper unclaimed/duplicate checks, and adversarial prompt injection redaction.

### 3. Build, TypeScript Lint & Live Port 3000 Smoke Checks
- `tsc --noEmit` (`lint_applet`): Exit code `0`.
- `npm run build` (`compile_applet`): Build succeeded cleanly (`dist/` + `server.js`).
- Live HTTP verification against `http://127.0.0.1:3000`:
  - `GET /api/health` -> `HTTP 200` `{"ok":true,"zeroCostMode":true}`
  - `GET /api/billing/config` -> `HTTP 200` `{"configured":true,"stripeApi":true,"webhook":true,"mode":"test"}`
  - `GET /api/billing/transactions` (unauthenticated) -> `HTTP 401` `{"error":"Sign in with Google to use this action."}`
  - `POST /api/ask` (unauthenticated) -> `HTTP 401` `{"error":"Sign in with Google to use this action."}`
  - `GET /saarthi/`, `/saarthi/app/home.html`, `/saarthi/app/start.html`, `/saarthi/app/papers.html` -> `HTTP 200`.
