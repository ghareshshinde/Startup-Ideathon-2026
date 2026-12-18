# Architecture Decisions (DECISIONS.md)

## 1. $0 Hard-Stop Enforcement Strategy
- **Decision:** Enforce `$0` cost boundaries in application code (`server/quotaGuard.ts`) alongside Always-Free Cloud Run sizing (`min-instances=0`, `max-instances=1`, `512Mi`, `asia-south1`) and a `$0` GCP Billing Budget Alert (`infra/setup.sh`).
- **Rationale:** Cloud Billing budgets emit alert notifications only and do not hard-cut Vertex/Gemini API usage. Locking model selection to free-tier models (`gemini-4-hydrogen`, `gemini-4-live`, `gemini-3.5-flash-lite`), blocking paid models (`gemini-4-neon`, `gemini-4-carbon`, `gemini-4-argon`), gating Google Search grounding off (`ENABLE_SEARCH_GROUNDING=false`), and failing over cleanly to deterministic rule/cashflow engines once daily caps hit prevents unexpected spend.

## 2. RS256 Firebase ID Token Verification Without `firebase-admin`
- **Decision:** Verify Firebase Authentication ID tokens in `server/firebaseAuth.ts` using Node's `node:crypto` against Google's official `securetoken@system.gserviceaccount.com` X.509 certificates (`aud`, `iss`, `exp`, `iat`, `email_verified`, RS256 signature).
- **Rationale:** Works cleanly across local development, AI Studio runtime, and Cloud Run Starter Tier without requiring extra service-account JSON key management or Secret Manager quota overhead.

## 3. Eight-Pillars Firestore Rules & Schema Validation
- **Decision:** Persist household workspace state (`members`, `papers`, `items`, `billing`) under `/users/{userId}` with `email_verified == true` checks, strict `affectedKeys().hasOnly(...)` update allowlists, immutable `ownerId` and `createdAt`, and server timestamp verification (`request.time`), validated by `@firebase/eslint-plugin-security-rules`.
- **Rationale:** Prevents unauthenticated reads, cross-user lateral access, and arbitrary field injection while keeping client persistence fast and zero-cost within Firestore Spark/Free quotas.

## 4. Sequential Single-Call Paper Vision & 2.5s Live Frame Cadence
- **Decision:** Replace dual parallel Gemini vision reads in `server/paperReader.ts` with a single sequential `gemini-4-hydrogen` call (falling back to `gemini-4-live` only on error) and slow client live camera frame cadence in `saarthi/app/papers.ts` from `1000ms` to `2500ms`.
- **Rationale:** Cuts vision token usage by >= 50% per document scan and extends live cupboard sessions safely under a 2-minute hard cap.

## 5. Dependency Hygiene (`uuid` Check)
- **Decision:** Keep dependencies free of direct `uuid` usage (`node:crypto.randomUUID()` / `randomBytes()` used directly).
- **Rationale:** Any transitive `uuid` dependency present under `@google/adk` or `firebase` sub-packages is isolated inside upstream packages; first-party Saarthi server and client code uses standard Node Web Crypto APIs directly.
