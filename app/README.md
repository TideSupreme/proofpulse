## What it is

ProofPulse is a TideCloak-powered Next.js MVP for privacy-preserving ad measurement. Advertisers create campaigns, viewers mint anonymous one-time human impression receipts, conversions can be linked to those receipts, and the public audit board shows counts that change only when proof records exist.

The product point: advertise without surveillance and audit without trusting the ad network. ProofPulse uses Tide authentication, server-side Tide token verification, and Tide `doEncrypt` / `doDecrypt` to keep private proof evidence sealed to the user while exposing only duplicate-resistant public counts.

## How to run

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. TideCloak is expected to be running already; this project reads the copied `tidecloak.json` adapter from the app root and `data/tidecloak.json`.

## Pages & features

- `/` — branded ProofPulse login cover with a “Continue with Tide” CTA.
- `/home` — post-auth product dashboard with campaign, receipt, conversion, and audit routes.
- `/campaigns` — advertiser creates a campaign; the buyer memo is encrypted and decrypted with Tide before it is stored locally.
- `/receipts` — viewer submits an impression; the app verifies the Tide token server-side, derives a one-viewer-one-campaign receipt id, encrypts private evidence, and updates the visible count.
- `/conversions` — checkout flow links an order outcome to a receipt using the Tide-verified viewer and encrypted private payload.
- `/audit` — advertiser/auditor queries campaign counts and sees accepted receipt/conversion evidence.

## What's mocked vs real

Real:

- TideCloak provider and login are wired through `@tidecloak/nextjs`.
- The protected verifier API calls `verifyTideCloakToken` server-side.
- Feature form handlers call Tide `doEncrypt` and `doDecrypt` with the `_tide_message` tag.
- Duplicate-resistant ids are derived from Tide token identity (`vuid` / user key) plus campaign or order context.

Mocked for MVP:

- Persistence uses browser `localStorage` instead of a production database.
- Public proof records are local demo records rather than a shared transparency ledger.
- Forseti contract enforcement is described as the production path; this build demonstrates the form flow and policy shape without deploying a new ORK contract.
