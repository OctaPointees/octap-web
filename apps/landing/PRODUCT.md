# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- Businesses in Vietnam, from a single shop to a chain, that want a loyalty program without building one.
  - The person who signs up is usually the business Owner.
  - Their developers connect the program to the business's own POS, website or app.
- Developers integrating it: they read the docs, try a sandbox key, then go live with API keys, the TypeScript SDK and webhooks.
- Members (the businesses' customers) never visit octap.biz. They use the business's own site, which signs them in through OctaP, and the member portal at me.octap.biz.

## Product Purpose

OctaP is a hosted loyalty platform. A business runs points, vouchers, campaigns and membership levels on it, from the OctaP console or through the API. Success means a business goes live without building loyalty infrastructure, and its members trust the numbers.

## Positioning

- Every change to points and vouchers is recorded with a receipt (Trace).
- Each day is sealed, and anyone can check a sealed day with the open-source `@octap/verify` package, without asking OctaP.
- The Owner can keep their own copy of each sealed day in Google Drive, and OctaP re-checks every sealed day daily.
- OctaP is a technical platform (PaaS / API product), not a consumer app. The code is open, which is why it can be trusted; it is not sold as open-source infrastructure.

## Operating Context

The way a business uses OctaP:
1. Sign in with Google and confirm a phone number by SMS.
2. Create the organization, then verify it: eKYC for a household, the business registration certificate plus eKYC and OctaP's review for a company.
3. After approval, set up the program: point value, % back, budget cap.
4. Create a sandbox key, build against it, then switch to a live key and add webhooks.

Day-to-day use:
- Staff run the program in the console (Transactions, Vouchers, Campaigns, Members, Audit).
- Staff can also use Claude through MCP, or the console Assistant. Every change needs a person's confirmation, and AI never moves real points.

## Constraints

- **Claims must match Core today.** Plans and prices appear only on `/plans`, read live from Core's catalogue (`GET /v1/license-plans`), never written into the page. Never claim: multi-shop, card or Stripe payment, mainnet or testnet, "OctaP can never see your data", fixed review times, instant approval, or named laws.
- **Proof wording:**
  - UI says "Verified / Verifying… / Not verified".
  - Sui is named only in the "check it yourself" details.
  - Walrus is not named on the landing page.
- **Labels:** English UI labels. Vietnamese copy must be natural Vietnamese.
- **No fake social proof:** no invented customers, quotes, logos, press or numbers.
- **Navigation:** one general call to action ("Get started", which goes to the console) plus "Read the docs".

## Brand Commitments

- Name "OctaP" and the octopus logo mark (`public/icons/logo_*.png`).
- Brand magenta `#9f0261` on a light ground, shared with the console.
- Google Sans is the brand face, used across the console.
