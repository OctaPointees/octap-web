# Changelog

All notable changes to this package are documented in this file.

## [Unreleased]

### Added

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
