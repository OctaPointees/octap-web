# Changelog

All notable changes to this package are documented in this file.

## [Unreleased]

### Added

- Regenerated from Core #256 after Khánh's review: `canRenew` and `renewal` on an organization's verification (the next authorization letter, sent while the current one is in force), and `renewal` and `claimConflict` on a verification waiting for review.
- Regenerated from Core #254: `console.end` (`POST /v1/console/organizations/:id/vouchers/:id/end`, the Owner ends a published voucher now, with `refundUnused` and `dryRun`) and `endedEarly` on a voucher. **Renamed:** the campaign route's method is now `console.endCampaigns`, because the voucher route took `end`.
- `onVerificationRequired` in `ClientProps` and `VERIFICATION_REQUIRED`: Core refuses a console request to an active organization that isn't verified yet (made before eKYC, or its identity changed) with 403 `VERIFICATION_REQUIRED`; the client tells the app which organization, and the 403 still reaches the caller. Regenerated from the Core fixes branch: an identity's organization gains `verificationStatus`, and `OneTimeCodePurpose` gains `CONSOLE_PHONE_VERIFY`.
- From Core #249 (evidence), merged into the current spec without regenerating the rest: `console.fullHistory` (`GET /v1/console/organizations/:id/evidence/history`, every sealed day with its seal and backup copy id), `archive.anchoredIn` on a sealed day, the `MISMATCH` archive status, and evidence format v3 (`EvidenceManifestV3`, `EvidenceBundleV3`, `EvidenceArchiveAnchor`).
- Regenerated from Core `dev` after #207 and #208: `console.give` (`POST /v1/console/organizations/:id/vouchers/:id/give`, the Owner gives one member a copy with a reason), `reason` on voucher copies and on a member voucher's ledger evidence, and the audit actor type `MEMBER` (a customer acting through the member portal).
- Regenerated from Core `dev` after #203 and #204: the console's `listDeliveries` takes `endpointId`, `eventType`, `status` and `limit` (1–200). It also brings `GET /v1/identity/signer` and the other routes Core added since the last regeneration.

### Fixed

- `health.check()` no longer sends the session cookie, the token or the `X-OctaP-Console` header. Signed out, the client used to send it with `credentials: 'include'`, and a browser on an origin outside Core's `CONSOLE_ORIGINS` (a local app pointed at staging, or a domain not yet registered) blocked it as a CORS error. The generator marks it `anonymous`, a new request option for public routes that never ask who is calling.
- The generator types a parameter Core documents with no schema as `string` (it is text in the URL either way), not `unknown`, which the request's query type refused. Core's `GET /v1/identity/signer` has one, so the package didn't build after a regeneration.
- Regenerated from Core after #194 and #197: `platform.listPending` (`GET /v1/platform/license-orders`, the license orders waiting for payment), the console's sandbox reads (`GET /v1/console/organizations/:id/sandbox/transactions`, `…/sandbox/members/:memberId/balance`) and `campaignId` on the console's transaction list.

### Changed

- Console sessions (OCT-432): without a token, a request sends Core's `HttpOnly` console session cookie (`credentials: 'include'`) and the `X-OctaP-Console` header Core requires of cookie requests. `onUnauthorized` now runs on any 401, since a request without a token is signed in too.

### Added

- Why a transaction failed, synced with `octap-core` #185 on `dev` (`c7258e9`): `failureCode` on transactions (`BUDGET_EXHAUSTED`, `REJECTED` or `NOT_SIGNED` on a FAILED one, `null` otherwise). The spec also carries core #180's `GET /v1/members/{memberId}` (response type only) and #182's console sandbox `earn`, `redeem` and `reset`.
- Webhook controls (OCT-429), synced with `octap-core` #177 on `dev` (`6d039c0`): `updateEndpoint` (`PATCH`: which events and the description), `replayDeliveries` (every failed delivery of an endpoint since a time, `{ replayed, more }`) and `listAttempts` (each HTTP attempt of a delivery). Endpoints gain `eventTypes`, `disabledReason`, `failingSince` and `previousSecretExpiresAt`, `registerEndpoint` takes `eventTypes`, and deliveries gain `eventSequence` and `occurredAt`. The spec also carries #178's `identity.sharePhone`, the customer sign-in's phone-share step, and `GET /v1/events`, an API-key route whose response types are generated.
- Synced with `octap-core` #159 on `dev`: `featuresLost` and `nextPlanName` on `license.expiry_notice`, and the voucher-use changes of #160 (several vouchers with one signature).
- Extra points by level (OCT-413, synced with `octap-core` OCT-411): `multiplierBps` on membership levels, templates and a customer's level and next level; `multiplierBps`, `campaignId` and `level` on transactions and earns.
- Ledger records (OCT-328), synced with `octap-core` #162: `ledger` (`LedgerRecord`: `PENDING`, `CONFIRMED` or `FAILED`, with its digest and when it was confirmed) on every transaction and on budget top-ups, and three reads: `transaction` (one transaction with its ledger record), `voucherTerms` (a voucher's frozen terms) and `voucherOwnership` (a member's voucher: issued, used, refunded) for the console, and `platform.program` for platform admins. The spec also carries core #162's two API-key routes (`/v1/rewards/vouchers/{id}/ledger`, `/v1/rewards/members/{memberId}/vouchers/{voucherOwnershipId}/ledger`); only their response types are generated, since API-key routes belong to `@octap/sdk`.
- Membership levels (OCT-410), synced with `octap-core` #156 after review: `membership.levels` in `LicenseFeature`, `rule.reversedTransactionId` in level history, and `reason` required when the Owner sets a level. `membershipSettings`, `membershipTemplates`, `updateMembership`, `previewMembership`, `memberLevel`, `setMemberLevel`, `memberLevelHistory`, `removeManualLevel`, `level` on members and `levelId` on `listMembers`.
- Typed browser client for the OctaP Core API, generated from `docs/openapi.json` (a copy of `octap-core`'s spec, 142 operations). It covers the 106 operations a signed-in console user can call, grouped as `client.console`, `client.platform`, `client.organizations`, `client.identity` and `client.health`. Merchant routes that need an API key are left out; they belong to `@octap/sdk`. The MCP OAuth routes are left out too: an MCP host signs in through them, not a portal.
- `fetch` transport. Every method returns `{ data, error }`, where `error` is an `OctapError` with `code`, `status` and `body`.
- No auth of its own: `new OctapClient({ apiBaseUrl, getAccessToken, onUnauthorized })` takes the token from the app's auth (`AuthProvider` in `@octap/shared`) and calls `onUnauthorized` on any 401 to a request that carried a token.
- Node generator (`npm run generate`), with a CI check that `src/generated` matches the committed spec.
- Synced with `octap-core` up to `68dfea1`: `from` and `to` on `transactions` and `transactionsLedger` (created at or after `from`, before `to`), and `sendTestEvent` now takes `body: { message }` (1 to 500 characters).
- Synced with `octap-core` up to `4bb34dd`: 28 new console methods for campaigns (create, list, detail, activate, pause, resume, end, archive, and their voucher actions), on-chain evidence (`listEvidence`, `detailEvidence`, `verification`, `bundle`), the audit log (`listAuditLog`), request logs (`listRequestLogs`, `detailRequestLogs`, `summary`, `timeseries`, `errors`, `tail`), ledger reads (`transactionsLedger`, `program`, `reconciliation`), program analytics (`summaryAnalytics`) and `sendTestEvent` for webhook endpoints. DTOs pick up sandbox `environment` on API credentials, `UPDATE_EARN_RATE` change requests and `campaignId` on earns and vouchers.
