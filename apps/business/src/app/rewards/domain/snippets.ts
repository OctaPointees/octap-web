/**
 * Short Node SDK snippets for the merchant's developers: how their server shows, gives and follows a
 * voucher. Plain strings, so the panel and the voucher's page show the same code.
 */

const idOf = (voucherId?: string) => voucherId ?? '<voucher id, once saved>';

/** How the merchant's server gives this voucher to a member. */
export const grantSnippet = (
  voucherId?: string,
) => `await octap.grantVoucher('${idOf(voucherId)}', {
  organizationEndUserId: memberId,
  idempotencyKey: \`welcome-\${memberId}\`,
});`;

/** The live vouchers to show in the merchant's app. */
export const catalogSnippet = () => `const vouchers = (await octap.listVouchers())
  .filter((voucher) => voucher.status === 'ACTIVE');`;

/** A member claims it. A paid claim returns a transaction the member signs in your app. */
export const claimSnippet = (
  voucherId?: string,
) => `const claim = await octap.claimVoucher('${idOf(voucherId)}', {
  organizationEndUserId: memberId,
  idempotencyKey: \`claim-\${orderId}\`,
});`;

/** The signed webhook that says a member used it, with the order it was used on. */
export const redeemedSnippet =
  () => `const event = constructWebhookEvent(rawBody, req.headers['x-octap-webhook-signature'], secret);
if (event.type === 'voucher.redeemed') {
  const { serialCode, orderReference } = event.data;
  // Apply the benefit to that order.
}`;
