# Red-Team Report: ProofPulse

## **What it is**

ProofPulse is a Next.js 16 / React 19 TideCloak demo application for privacy-preserving ad measurement. Users authenticate with TideCloak, create campaign briefs, mint anonymous impression receipts, attach conversions, and view a local public audit board. The app uses `@tidecloak/nextjs` for login/session handling, server-side token verification on `/api/protected`, and client-side Tide E2EE helpers (`doEncrypt` / `doDecrypt`) for private receipt/campaign payloads.

**Attacker model used:** privileged insider with root on the app server and database/filesystem access, plus ability to modify deployed code/config. This is stronger than a normal web attacker. Tide can reduce blast radius for properly encrypted/authenticated material, but the application still must enforce server-side JWT verification, DPoP/token replay resistance, policy gating, safe secret handling, CSP/SRI, and safe data lifecycle.

---

## **Posture verdict**

**Mixed / demo-grade.** The application has meaningful TideCloak integration and does perform server-side token verification for the protected API path, but several app-responsibility controls are missing or weakened: DPoP is explicitly disabled, sensitive authorization is mostly client-gated, Forseti/IGA is initialized but not used as application policy enforcement, E2EE is undermined by immediate decrypt-and-store previews, CSP is permissive, and setup defaults include `admin/password`.

The strongest protection present is server-side token verification via the TideCloak server SDK and an embedded JWK in `tidecloak.json`. The largest gap is replay and authorization hardening: the client sends ordinary Bearer tokens while DPoP is disabled, and the app uses broad `offline_access` instead of application-specific / policy-governed roles.

Residual risk remains even with Tide: a root-level server insider can alter bundles, weaken middleware, exfiltrate runtime tokens, tamper with client-delivered JavaScript, or change business logic. Tide protects some cryptographic authentication and encrypted-user-data properties, but it does not automatically make the application’s authorization, CSP, storage, or deployment hygiene safe.

---

## **Findings**

### **F-01 — T-09: Server-side JWT verification exists, but role choice is weak and SDK internals are not independently evidenced**

- **Traditional outcome + severity:** **Medium.** Forged or malformed tokens should be rejected by the protected API and middleware, but authorization is based on `offline_access`, which is commonly granted broadly and is not a strong app-specific authorization boundary.
- **Tide neutralization:** TideCloak’s server SDK is used to validate tokens server-side, and the application ships an embedded JWK in `tidecloak.json`, reducing dependence on client-only checks.
- **Mechanism:**  
  - `/api/protected` extracts `Authorization`, accepts `Bearer` or `DPoP`, and calls `verifyTideCloakToken(tcConfig, token, [ALLOWED_ROLE])`.
  - Middleware protects `/protected` using `createTideCloakMiddleware`.
  - The configured allowed role is `offline_access`, not the realm role `appUser`.
- **Evidence:**  
  - `app/api/protected/route.ts:5` — `const ALLOWED_ROLE = 'offline_access'`  
  - `app/api/protected/route.ts:16-17` — accepts `Bearer` or `DPoP` schemes.  
  - `app/api/protected/route.ts:24-25` — calls `verifyTideCloakToken(tcConfig, token, [ALLOWED_ROLE])`.  
  - `middleware.ts:7-12` — `createTideCloakMiddleware` protects `/protected` with `["offline_access"]`.  
  - `tidecloak.json:1` — embedded `jwk.keys[...]` is present in local config.  
  - `init/realm.json:11` — defines `appUser`, but the runtime app does not use it for `/api/protected` or `/protected`.
- **Residual:** I cannot verify from the supplied files that `@tidecloak/nextjs` internally uses `createLocalJWKSet` rather than `createRemoteJWKSet`, or that it checks `iss`, `azp`, `exp`, and `iat`, because the SDK source is not included. The app does provide an embedded JWK and does not itself call `createRemoteJWKSet`, but this should be confirmed by vendoring/auditing the SDK implementation or pinning a reviewed version.

---

### **F-02 — T-05: DPoP/token replay protection is disabled in the app**

- **Traditional outcome + severity:** **High.** A stolen access token can be replayed as a Bearer token to `/api/protected` until expiry, assuming no other platform-side replay control blocks it.
- **Tide neutralization:** Tide has DPoP support artifacts, including the `tide_dpop_auth.html` flow, but this app disables DPoP in the provider and uses Bearer tokens in fetch calls.
- **Mechanism:**  
  - `TideCloakProvider` is configured with `useDPoP: false`.
  - Client routes send `Authorization: Bearer ${token}`.
  - The server route accepts `DPoP` as a scheme string, but no DPoP proof header or request-bound verification is evident in application code.
- **Evidence:**  
  - `app/layout.tsx:19` — `<TideCloakProvider config={{ ...tcConfig, useDPoP: false }}>`  
  - `app/receipts/page.tsx:18` — fetches `/api/protected` with `Authorization: Bearer ${token}`.  
  - `app/conversions/page.tsx:18` — same Bearer-token pattern.  
  - `app/api/protected/route.ts:16-17` — accepts `Bearer` and `DPoP`, but passes only `token` into verification.  
  - `next.config.js:29-30` — rewrites `/tide_dpop/:path*` to `/tide_dpop_auth.html`, showing DPoP support assets exist even though disabled.
- **Residual:** Short access-token lifetime reduces but does not remove replay risk. Root/server compromise or XSS can still harvest active tokens. The application should enable DPoP and verify request-bound proofs server-side.

---

### **F-03 — T-10: Forseti / IGA is initialized, but application authorization is not policy-gated**

- **Traditional outcome + severity:** **High.** Business actions are largely gated by client-side `authenticated` checks and a broad `offline_access` server role. A real policy boundary for campaign creation, receipt minting, conversion submission, and audit access is not enforced server-side.
- **Tide neutralization:** The init script turns on Tide IGA and processes Tide admin change sets, which is a good platform setup step.
- **Mechanism:**  
  - Runtime middleware only protects `/protected`, not `/campaigns`, `/receipts`, `/conversions`, `/audit`, or corresponding business mutations.
  - The protected API only verifies “any logged-in user” via `offline_access`.
  - No server-side Forseti/policy decision call is visible in app code.
- **Evidence:**  
  - `init/tcinit.sh:139-146` — calls `setUpTideRealm` and `toggle-iga` with `isIGAEnabled=true`.  
  - `init/tcinit.sh:169-174` — signs and commits Tide admin change sets.  
  - `middleware.ts:9-12` — only `/protected` is configured, using `offline_access`.  
  - `middleware.ts:36-37` — matcher applies only to `/protected` and `/protected/:path*`.  
  - `app/home/page.tsx:22-24` — page-level client check for `authenticated`.  
  - `app/campaigns/page.tsx:9` — client reads `authenticated`, `login`, `doEncrypt`, `doDecrypt`; no server-side policy gate.  
  - `app/receipts/page.tsx:9` and `app/conversions/page.tsx:9` — same client-side authentication pattern.
- **Residual:** Tide IGA setup does not automatically enforce app business policy. A root insider can bypass client checks or change middleware. Server-side policy checks should wrap each state-changing action.

---

### **F-04 — T-14: CSP is permissive; no client-bundle SRI evidence**

- **Traditional outcome + severity:** **High.** A permissive CSP increases XSS, clickjacking, and script-injection blast radius. In a Tide app, compromised client JavaScript can steal tokens, alter displayed audit counts, tamper with localStorage, or misuse client-side encryption/decryption APIs.
- **Tide neutralization:** Tide can protect threshold authentication material and properly encrypted payloads, but it cannot protect against malicious app JavaScript delivered by the server or allowed by CSP.
- **Mechanism:**  
  - Global CSP only sets `frame-src 'self' *`, permitting arbitrary framing sources and omitting `default-src`, `script-src`, `object-src`, `base-uri`, `connect-src`, `frame-ancestors`, and nonce/hash controls.
  - DPoP route CSP allows `script-src 'unsafe-inline'`.
  - `Allow-CSP-From: *` is broadly permissive.
  - No SRI configuration or static asset integrity mechanism is present in supplied files.
- **Evidence:**  
  - `next.config.js:14-18` — global CSP is only `frame-src 'self' *`.  
  - `next.config.js:21-24` — `/tide_dpop/:path*` uses `script-src 'unsafe-inline'; frame-src 'self' *` and `Allow-CSP-From: *`.  
  - `package.json:6-8` — standard Next build/start scripts; no SRI generation step.  
  - No supplied file contains SRI hashes or a strict CSP nonce/hash policy.
- **Residual:** Even with better CSP/SRI, a root insider controlling the server can still deploy malicious code. CSP/SRI primarily reduces web injection and supply-chain/script-substitution risk, not full server compromise.

---

### **F-05 — T-01/T-02: Secrets and setup credentials are unsafe for anything beyond local demo**

- **Traditional outcome + severity:** **High.** If reused outside local development, the default Keycloak/TideCloak admin credentials and HTTP endpoints enable trivial administrative compromise. Duplicated config files also increase accidental exposure risk.
- **Tide neutralization:** Tide protects some identity and key-management operations at the platform layer, but app/deployment secrets, admin bootstrap credentials, and environment hygiene remain application/operator responsibilities.
- **Mechanism:**  
  - Init defaults include `KC_USER=admin` and `KC_PASSWORD=password`.
  - Admin token is requested using the password grant.
  - The script creates an `admin` user.
  - `tidecloak.json` and `data/tidecloak.json` include local realm/client config and `client-origin-auth-http://localhost:3000`.
- **Evidence:**  
  - `init/tcinit.sh:37-38` — defaults `KC_USER="${KC_USER:-admin}"` and `KC_PASSWORD="${KC_PASSWORD:-password}"`.  
  - `init/tcinit.sh:73-80` — password grant to `/realms/master/protocol/openid-connect/token`.  
  - `init/tcinit.sh:187-192` — creates a new `admin` user.  
  - `tidecloak.json:1` — includes `auth-server-url`, embedded JWK, vendor ID, and `client-origin-auth-http://localhost:3000`.  
  - `data/tidecloak.json:1` — duplicate copy of the same config.
- **Residual:** The embedded JWK appears public and is not itself a signing secret, but bootstrap credentials and origin-auth material must be treated carefully. Root/server compromise can still read all local files and modify config.

---

### **F-06 — E2EE is present, but undermined by immediate decrypt-and-store plaintext previews**

- **Traditional outcome + severity:** **High.** The app encrypts private payloads but immediately decrypts them and stores/display-previews plaintext in local state/localStorage. This reduces E2EE to a demo feature rather than a meaningful confidentiality boundary for these fields.
- **Tide neutralization:** Tide `doEncrypt` / `doDecrypt` can protect ciphertext from a database/server breach when plaintext is never stored and policy is correctly enforced.
- **Mechanism:**  
  - Campaign, receipt, and conversion flows call `doEncrypt`, then immediately call `doDecrypt`.
  - The decrypted value is converted to `privatePreview` and stored in the app store.
  - The store is browser `localStorage`.
  - Realm grants `_tide_message.selfencrypt` and `_tide_message.selfdecrypt` by default, indicating self-encryption/decryption rather than a policy-governed sharing model.
- **Evidence:**  
  - `app/campaigns/page.tsx:9` — imports `doEncrypt`, `doDecrypt`.  
  - `app/campaigns/page.tsx:31-40` — encrypts, decrypts, then stores `privatePreview`.  
  - `app/receipts/page.tsx:44-46` — encrypts, decrypts, then builds receipt with plaintext preview.  
  - `app/conversions/page.tsx:44-46` — same pattern for conversions.  
  - `app/lib/proofpulse.ts:52-57` — reads persisted records from `window.localStorage`.  
  - `app/lib/proofpulse.ts:63-65` — writes full store JSON to `window.localStorage`.  
  - `init/realm.json:15-20` — defines `_tide_message.selfencrypt` and `_tide_message.selfdecrypt`.  
  - `init/realm.json:27-30` — grants those roles in default roles.
- **Residual:** If plaintext previews are removed and only ciphertext is stored, a database/server-file breach has a smaller blast radius. However, endpoint compromise, malicious JavaScript, or an authenticated user with decrypt rights can still reveal plaintext.

---

### **F-07 — Local audit/counting model is client-trust based and tamperable**

- **Traditional outcome + severity:** **Medium to High**, depending on intended use. A user or malicious script can modify `localStorage` and forge campaign, receipt, or conversion counts displayed by the audit board. There is no server-side immutable ledger or signature verification for audit rows.
- **Tide neutralization:** Tide authentication helps identify a real user when `/api/protected` is called, but Tide does not validate the local proof store or prevent client-side tampering.
- **Mechanism:**  
  - Store is entirely `window.localStorage`.
  - Duplicate suppression is an in-memory/localStorage check.
  - Audit board reads local records without authentication or server verification.
- **Evidence:**  
  - `app/lib/proofpulse.ts:37` — `STORE_KEY = 'proofpulse:v1'`.  
  - `app/lib/proofpulse.ts:55-57` — reads campaigns/receipts/conversions from `localStorage`.  
  - `app/lib/proofpulse.ts:65` — writes store to `localStorage`.  
  - `app/lib/proofpulse.ts:77-82` — receipt duplicate check is local.  
  - `app/lib/proofpulse.ts:85-90` — conversion duplicate check is local.  
  - `app/audit/page.tsx:3` — imports local `campaignCounts`.  
  - `app/audit/page.tsx:15-24` — audit result is computed from local store.
- **Residual:** Acceptable for a demo, but not for a production ad-audit system. Production should use server-side signed receipts, append-only storage, replay-resistant submission, and policy-gated audit reads.

---

### **F-08 — T-04: Supply-chain dependency pinning is weak**

- **Traditional outcome + severity:** **Medium.** Broad semver ranges can pull unreviewed versions of framework and auth libraries, changing security behavior without a deliberate review.
- **Tide neutralization:** Tide protocol properties do not neutralize malicious or vulnerable client/server packages. The application must pin, lock, verify, and monitor dependencies.
- **Mechanism:**  
  - Uses floating major/minor ranges: `next: 16.x`, `react: 19.x`, `@tidecloak/nextjs: ^0.13.32`.
  - No lockfile is included in supplied files.
- **Evidence:**  
  - `package.json:12-16` — dependency versions are broad/floating.  
  - No supplied `package-lock.json`, `pnpm-lock.yaml`, or `yarn.lock`.
- **Residual:** Even pinned packages can contain vulnerabilities. Use lockfiles, SCA, provenance checks, and controlled upgrade review.

---

### **F-09 — T-06: HTTP/local development configuration must not reach production**

- **Traditional outcome + severity:** **Medium.** If deployed as-is outside localhost, plaintext HTTP auth endpoints and origins invite token interception and downgrade mistakes.
- **Tide neutralization:** Tide authentication does not remove the need for TLS and correct browser-origin configuration.
- **Mechanism:**  
  - `auth-server-url` and app origins are `http://localhost`.
  - Realm `sslRequired` is `external`, which may be acceptable for local development but must be reviewed for deployment.
- **Evidence:**  
  - `tidecloak.json:1` — `auth-server-url":"http://localhost:8080/"` and `client-origin-auth-http://localhost:3000`.  
  - `init/realm.json:5` — `"sslRequired": "external"`.  
  - `init/realm.json:50-57` — redirect URIs and web origins are HTTP localhost.  
  - `init/tcinit.sh:31-32` — defaults to `http://localhost:8080` and `http://localhost:3000`.
- **Residual:** TLS does not protect against root-level server compromise, but it is required to protect tokens and sessions from network attackers.

---

### **F-10 — Unauthenticated setup/admin routes: no runtime Next.js setup/admin route found, but bootstrap defaults are dangerous**

- **Traditional outcome + severity:** **N/A for runtime routes; High for unsafe bootstrap if exposed.** No application route such as `/setup` or `/admin` is present in the supplied Next.js app. The bootstrap script uses authenticated admin API calls, but defaults are unsafe.
- **Tide neutralization:** Tide admin change-set workflows can add governance, but bootstrap credentials and where/how the script is run remain operator responsibilities.
- **Mechanism:**  
  - Middleware matcher only covers `/protected`; there are no supplied Next route files for setup/admin.
  - Init script calls TideCloak/Keycloak admin APIs with Bearer admin token.
- **Evidence:**  
  - `middleware.ts:36-37` — only `/protected` matcher is configured.  
  - `init/tcinit.sh:73-80` — obtains admin token.  
  - `init/tcinit.sh:139-146` — authenticated calls to Tide realm setup and IGA toggle.  
  - `init/tcinit.sh:37-38` — default `admin/password`.
- **Residual:** If the init script or admin API is exposed in CI/CD, shell history, logs, or a reachable management network, the risk becomes significant.

---

## **App-responsibility checklist**

| Control | Status | Evidence | Notes |
|---|---:|---|---|
| **T-09 server-side JWT verification with embedded JWKS; not client-only role checks** | **PASS / qualified** | `app/api/protected/route.ts:24-25`; `middleware.ts:7-12`; `tidecloak.json:1` | Server-side verification is present and uses local `tcConfig` with embedded JWK. However, SDK internals are not supplied, so `createLocalJWKSet` vs `createRemoteJWKSet` and explicit `iss`/`azp`/`exp`/`iat` checks cannot be independently confirmed from app files. Role is weak: `offline_access`. |
| **T-05 DPoP** | **FAIL** | `app/layout.tsx:19`; `app/receipts/page.tsx:18`; `app/conversions/page.tsx:18`; `app/api/protected/route.ts:16-17` | DPoP is explicitly disabled; clients send Bearer tokens. |
| **T-10 Forseti / policy gating** | **FAIL / partial setup only** | `init/tcinit.sh:139-146`; `middleware.ts:9-12`; `middleware.ts:36-37` | IGA is enabled during init, but app actions are not visibly policy-gated server-side. |
| **T-01/T-02 secrets at rest / server compromise hygiene** | **FAIL for production** | `init/tcinit.sh:37-38`; `init/tcinit.sh:73-80`; `tidecloak.json:1`; `data/tidecloak.json:1` | Demo defaults and duplicated config are unsafe if deployed or committed to sensitive environments. |
| **E2EE: `doEncrypt`/`doDecrypt`, self vs policy-governed** | **FAIL / demo-only** | `app/campaigns/page.tsx:31-40`; `app/receipts/page.tsx:44-46`; `app/conversions/page.tsx:44-46`; `init/realm.json:15-20`; `init/realm.json:27-30` | Encryption exists, but plaintext previews are immediately stored. Roles are self-encrypt/self-decrypt, not policy-governed sharing. |
| **T-14 client-bundle integrity / CSP / SRI** | **FAIL** | `next.config.js:14-24`; `package.json:6-8` | CSP is permissive and allows inline script on DPoP route; no SRI evidence. |
| **Unauthenticated setup/admin routes** | **N/A runtime / bootstrap caution** | `middleware.ts:36-37`; `init/tcinit.sh:139-146`; `init/tcinit.sh:37-38` | No supplied Next.js setup/admin route. Bootstrap script uses admin auth but default credentials are unsafe. |

---

## **Breach blast-radius**

### Exposed under server/root compromise

A privileged server insider can likely:

- Read and alter all application source/config, including `tidecloak.json` and duplicated `data/tidecloak.json`.
- Replace client bundles and weaken or remove `TideCloakProvider`, middleware, or API verification.
- Exfiltrate active Bearer tokens from logs/instrumented code or malicious JavaScript.
- Change CSP headers to allow more injection.
- Modify `next.config.js`, middleware matchers, and protected route logic.
- Abuse default/bootstrap credentials if still valid.
- Serve malicious client JavaScript that calls `doDecrypt` in an authenticated user’s browser.
- Tamper with local audit logic, since counts are derived from localStorage and client code.

### Exposed under browser/client compromise or XSS

A malicious script can likely:

- Read and modify `proofpulse:v1` in `localStorage`.
- Forge campaign/receipt/conversion audit rows.
- Read stored plaintext `privatePreview` values.
- Reuse the Bearer access token until expiry if available in client state.
- Trigger encryption/decryption operations as the authenticated user.

### Protected or reduced by Tide when correctly used

Tide can reduce blast radius for:

- Token authenticity, assuming server-side verification is correct and SDK claim checks are enforced.
- User private key / threshold-authentication properties managed by Tide.
- E2EE ciphertext confidentiality **if** the app stores only ciphertext and does not persist plaintext previews.
- Governance workflows **if** Forseti/IGA policy decisions are actually called/enforced by the app server.

### Not protected by Tide automatically

Tide does not automatically protect:

- Weak CSP/SRI.
- Malicious app JavaScript served by a compromised server.
- Broad `offline_access` authorization choices.
- Bearer-token replay when DPoP is disabled.
- LocalStorage tampering.
- Default admin credentials.
- Supply-chain drift from unpinned packages.
- App-specific business-policy enforcement.

---

## **Residual risk**

Residual risk remains material. This app is appropriate as a local demo of TideCloak login and E2EE APIs, not as a production ad-measurement backend.

Key residuals:

- **T-12/T-15/T-18/T-19/T-20 inherited platform residuals:** These remain outside the app’s code boundary and should be tracked as Tide/platform residual risks. The app should not claim these are eliminated; it should document reliance on Tide’s platform guarantees and operational controls.
- **Privileged insider risk:** A root-level insider can still alter delivered code, weaken verification, harvest runtime tokens, or change business logic.
- **Replay risk:** DPoP is off, so token theft has meaningful impact until token expiry.
- **Policy risk:** IGA/Forseti initialization is not equivalent to application policy enforcement.
- **Confidentiality risk:** E2EE is weakened by storing decrypted previews.
- **Audit integrity risk:** LocalStorage-backed counts are tamperable and not suitable for production audit claims.
- **Web injection risk:** CSP is permissive and no SRI evidence was found.
- **Deployment risk:** Defaults are local/demo-oriented and unsafe for production without hardening.

Recommended hardening priorities:

1. Enable DPoP and verify request-bound DPoP proofs server-side.
2. Replace `offline_access` with app-specific roles such as `appUser` and policy-gated permissions.
3. Add server-side Forseti/IGA decisions for each protected business action.
4. Remove plaintext `privatePreview` storage; store ciphertext only.
5. Move mutable business records to a server-side signed/append-only store.
6. Replace demo credentials and HTTP origins with production secrets/TLS.
7. Add strict CSP with nonces/hashes and SRI/integrity controls.
8. Pin dependencies with a lockfile and audit the Tide SDK implementation for local JWKS and claim validation.
