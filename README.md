# ProofPulse

> an ad audit layer where an advertiser creates a campaign, a real viewer creates a one-time anonymous impression receipt, a buyer can attach a conversion, and the public dashboard…

## Why use it

Digital advertising is a trillion-dollar honor system where the casino sells the chips, spins the wheel, and then grades its own homework.

Every brand in this room has paid for impressions that might be bots, clicks that might be farms, and conversions that might be self-attributed fiction. The buyer sees a spreadsheet. The ad network says, “trust us.” The viewer gets surveilled across the web just to make that spreadsheet believable.

We built **ProofPulse**: an ad audit layer where an advertiser creates a campaign, a real viewer creates a one-time anonymous impression receipt, a buyer can attach a conversion, and the public dashboard updates with verifiable counts the publisher cannot inflate. No cookies. No device fingerprint. No broker-owned black box.

The Tide edge is the whole company. TideCloak PRISM login establishes that a real eligible human is present without a password hash sitting in some ad-tech database. Tide’s threshold-signed token gives us a stable private viewer identifier, so ProofPulse can reject duplicate receipts from the same viewer without learning who that viewer is. Tide `doEncrypt` seals the private receipt payload on the viewer’s device, then decrypts it only for that same viewer; the server stores ciphertext and the public count, not a surveillance dossier. Our protected verifier API checks Tide tokens server-side using TideCloak verification, so a publisher can’t forge receipts by posting JSON. And the architecture is ready for Forseti contracts: the “count this outcome once” policy can move into ORK-executed rules that no ad network, publisher, or ProofPulse admin can bypass.

Why can’t ordinary ad tech build this? Because ordinary systems choose between identity and privacy. If they know you, they track you. If they don’t know you, they can’t dedupe you. Tide gives us the missing verb: prove eligibility and uniqueness without revealing identity, and seal evidence without ever handing the platform a key.

The buyer is every performance marketer, retail media network, and regulator tired of arguing over whose dashboard is “truth.” The timing is now because privacy laws are killing third-party tracking, bots are getting cheaper, and advertisers still need accountable spend.

## What it is

A [Next.js](https://nextjs.org) app secured with [TideCloak](https://tidecloak.com) — decentralized identity where keys are split across a network, so **no single server (not even this app) ever holds a usable copy**. Login, sessions, and the app's sensitive data are protected by that model.

## Prerequisites

- **Node.js 20+**
- **Docker** (to run TideCloak locally)
- **`jq`** and **`curl`** (used by the init script)

## Run it locally

**1. Start TideCloak** (the public dev image — has a pre-configured entrypoint, do *not* append `start-dev`):

```bash
docker run -d --name tidecloak -p 8080:8080 \
  -e KC_BOOTSTRAP_ADMIN_USERNAME=admin \
  -e KC_BOOTSTRAP_ADMIN_PASSWORD=password \
  tideorg/tidecloak-dev:latest

# wait until it answers:
until curl -sf http://localhost:8080 >/dev/null; do sleep 3; done
```

**2. Install and initialise** (the init script wires up TideCloak — see below):

```bash
cd app
npm install
npm run init
```

**3. Start the app:**

```bash
npm run dev
```

Open **http://localhost:3000**.

## Initialising TideCloak (what `npm run init` does)

`npm run init` runs [`init/tcinit.sh`](app/init/tcinit.sh) against your local TideCloak and:

- creates the **`nextjs-test`** realm and the **`myclient`** client,
- enables the **Tide IdP** and **IGA** (identity governance),
- creates an **`admin`** user and prints an account-link invite,
- writes the adapter config to **`tidecloak.json`**, which the app reads.

TideCloak admin console: **http://localhost:8080** (`admin` / `password`).

## Using it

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

---

Built on [TideCloak](https://tidecloak.com). The product story is in **[pitch.md](pitch.md)**.
