# Saarthi family pages (Make it Count, TPF x Stripe)

The front door of the app. `/` redirects here; the earlier app stays at `/?classic=1`.

| Path | What it is |
|---|---|
| `saarthi/index.html` | 3D landing: the AI family CFO for Indians abroad |
| `saarthi/app/*.html` | Set up, Plan, Paid, Family, Reads, Ask, Parent view (Hindi) |
| `saarthi/app/live.js` | Wires the pages to the server: Stripe and Gemini |
| `saarthi/saarthi-ui/` | Reusable kit, no hackathon copy: tokens, components, icons, globe, orb, motion |
| `saarthi/demo-family.js` | Synthetic demo family for the globe |
| `server/billing.ts` | Stripe Checkout, signed webhook, usage meter (test mode only) |
| `server/familyAgent.ts` | Gemini reads a document and answers family questions |

## Payment flow
1. Plan page calls `POST /api/billing/checkout`, which opens Stripe hosted Checkout in USD.
2. Stripe sends signed events to `POST /api/billing/webhook`; the server verifies each signature and rejects anything unsigned.
3. Paid page reads `GET /api/billing/status` and shows the receipt and the verified events.
4. Each "Mark done" on the family page calls `POST /api/billing/usage`, which sends a Stripe meter event ($0.10 per task on the Family plan).

Keys stay in server env only (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `GEMINI_API_KEY`). Without them the pages still run and label every value as a demo.

## Reusing the kit in Saarthi
Copy `saarthi-ui/` into the product (for example `src/design/saarthi-ui`), import `components.css`, and call `createGlobe({ THREE, addons, topojson, canvas, landUrl, places, arcs, states })` or `createOrb({ THREE, addons, canvas })` with the product's own data.
