---
name: saarthi-gmail-extraction
description: Enforce Saarthi's PII masking, schema extraction, verbatim grounding quotes, and deterministic financial triage isolation rules for Gmail and paper scanning.
---

# Saarthi Financial Extraction & Deterministic Triage Rules

Use this skill when modifying `saarthi/app/inbox.js`, `server/ruleReader.ts`, `server/familyAgent.ts`, `server/paperReader.ts`, or `src/engine/*`.

## Privacy & Egress Boundary
1. **Double PII Masking:** All raw email text must pass through `maskSensitiveData()` (`src/engine/masker.ts`) in the browser before upload, and pass through `maskSensitiveData()` + `guardEgress()` (`server/security.ts`) on the server before any Gemini prompt.
2. **Last-4 Retention:** Mask PAN, Aadhaar, email addresses, mobile numbers, and card/account digits down to trailing last-4 characters (`XXXX1234`) so balances and dates remain linkable without exposing credentials or OTPs.
3. **Read-Only Gmail Scope:** Never request send/modify/delete Gmail scopes or store raw mailbox OAuth tokens on the server.

## Strict Separation: AI vs. Deterministic Code
- **Gemini Layer (`gemini-4-hydrogen` / `gemini-4-live`):** Semantic extraction from noisy emails/documents (`category`, `name`, `provider`, `owner`, `sourceQuotes`), bilingual plain-language explanations, and grounded letter drafting (`server/letterWriter.ts` with `figuresMatch()` numeric verification).
- **Deterministic Code Layer (`server/ruleReader.ts`, `src/engine/moneyBrain.ts`, `src/engine/paperVerdict.ts`):**
  - Exact rupee sums, net worth, 30-day cashflow, and shortfall math (e.g., upcoming EMI bounce risk when debit exceeds account balance).
  - Promotional offer & declined-transaction filtering (`isMoneyThatCounts()`), while keeping actionable bounce-charge warnings and missed-renewal grace windows.
  - Missing-nominee flagging, idle subscription alerts, and UDGAM/IEPF compliance routing.
- **UI Provenance:** Always surface whether a result came from Gemini 4 reasoning/extraction or Saarthi's deterministic rules engine.
