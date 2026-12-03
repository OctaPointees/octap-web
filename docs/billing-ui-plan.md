# Licenses and billing in Business and Admin: implementation plan

Covers **OCT-331** (Owner's license and payment page, `apps/business`) and **OCT-332** (plans,
licenses and transfers, `apps/admin`). Model and decisions: OCT-75. Backend: octap-core
`api/src/domain/licensing/README.md` (OCT-329, OCT-330, OCT-346), all of it already shipped on
`dev`.

This plan covers business rules, user flows and UI design. Code structure is in section 8. It
follows what the apps already do, not a new layout.

---

## 1. Business rules the screens must respect

Core enforces every rule below. The UI's job is to **explain** them before the user runs into them.
The UI never computes a price or a date that Core decides.

| # | Rule (Core) | What the UI does |
| --- | --- | --- |
| R1 | A license is a plan's entitlements copied from `startsAt` to `endsAt`. Editing a plan never changes a license already granted. | Show the license's own limits, not the plan's current ones. Admin plan form says so (OCT-332). |
| R2 | State comes from the dates: `ACTIVE` until `endsAt`, `GRACE` for 7 days after, then `EXPIRED`. An organization with no license (`NONE`) is never limited. | One state badge everywhere: Active (green), Grace (amber), Expired (red), No license (neutral). |
| R3 | In **grace** nothing is refused. Once **expired**, only *new transactions* (earn, POS reserve, paid voucher claims) are refused with 402 `LICENSE_EXPIRED`. Balances, vouchers customers already hold, reversals and free claims keep working. | The expiry copy must say exactly this: "Customers keep their points and vouchers. New earns and paid claims stop on {date}." No "your account is locked" wording. |
| R4 | Usage resets every **license month**, counted from `startsAt` and not on the calendar month. | Label it "This license month ({start} to {end})", never "This month". |
| R5 | Transactions: a soft limit at 100% and a hard stop at **110%**. Members, API keys and team stop at exactly **100%**. `null` means no limit. | Transactions meter shows a 100% tick and a 110% end. Other meters end at 100%. `null` shows "Unlimited", with no bar. |
| R6 | Warnings at 80% and 100% (`license.usage_threshold`), once per month each. | Meter colour: <80 neutral, 80–99 warning, ≥100 error. A page banner when any meter is ≥80. |
| R7 | Features: `voucher.batches`, `voucher.approval`, `webhooks`, `mcp`, `assistant`, `sandbox`. A missing one gives 402 `LICENSE_FEATURE_NOT_INCLUDED` for **new** uses only. | List included features with checkmarks and excluded ones greyed. Gate the matching buttons app-wide (section 4). |
| R8 | Only the **Owner** of an **ACTIVE** organization can place, view or cancel orders. Owner and Business Developer can read the license. | BD gets a read-only page: no Buy, Renew, orders or QR. Hide; don't disable with a tooltip. |
| R9 | Buyable plans = `active && purchasable`, each with its `termMonthsAllowed` (3/6/12 by default). Trial and Enterprise ("by contract") are not buyable. | Plan picker lists only buyable plans. Enterprise card says "Contact us" (mailto or support link). |
| R10 | Order amount = `monthlyPriceVnd × termMonths`, **computed by Core**. The body is `{ planId, termMonths }` only. | Show the client-side product only as a preview. The QR screen shows `amountVnd` from the order response. |
| R11 | **One pending order at a time.** Placing the same plan and term returns it. Placing anything else **cancels the old one**. | If a pending order exists, the page opens on it ("You have a payment waiting"). A different choice asks for confirmation: "This cancels your earlier QR code. Don't pay it after this." |
| R12 | An order can be paid for **24 h** (`expiresAt`). After that it reads `EXPIRED`, which is derived and never stored. | Countdown on the QR screen. When it expires: hide the QR and offer "Create a new order" with the same plan and term. |
| R13 | Payment is a bank transfer with content `OCTAP` + 8 digits. Underpaying leaves the order unpaid, and a **top-up with the same code** completes it. Overpaying activates, and a System Admin records the refund. Paying an expired, canceled or paid order leaves the money unmatched, for a System Admin to resolve. | Copy on the QR screen: exact amount, "Type the code exactly, nothing else", "Short? Send the rest with the same code within 24 h". `license.payment_needs_attention` shows as a warning with "We're checking your transfer, no action needed". |
| R14 | **Renewal on the same or a lower tier** starts at the current `endsAt` while active or in grace, so no day is lost. After expiry it starts now. **Upgrade** (higher tier) starts now. The value left on the current license and any queued renewal becomes bonus days, rounded down. Free licenses (trial, migration, admin) give no bonus. | Before paying, show what happens: "Starts {date}" (renewal) or "Starts when paid, plus about N bonus days" (upgrade). Mark the bonus as an estimate: Core works it out when the money arrives. |
| R15 | A lower-tier renewal can have lower limits than current usage. | On the review step, compare current usage with the new limits: "You have 1,240 members; Starter allows 1,000. New members will be refused from {startDate}." |
| R16 | Routes answer **503** until SePay's bank account is configured. | Buy button replaced by "Online payment isn't available yet. Contact us." The license read still works. |
| R17 | System Admin grant: an active plan, not trial, 1–36 months, same renewal and upgrade rules, audited as `license.granted`. Every transfer action needs a **reason**. | Admin dialogs make reason a required field, with min length about 5. |
| R18 | The last active trial plan can't be deactivated (409), and plans are never deleted. | Admin: no Delete. "Deactivate" is disabled on the last active trial, with an explanation. |

---

## 2. Business app (`apps/business`): Owner and Business Developer

### 2.1 Information architecture

- New page **`/organizations/:slug/billing`**, labelled **"Plan & Billing"**, with the `CreditCard`
  icon (it already marks the billing notification category).
- Add it to **both** sidebar focuses in `workspace/focus.ts`, after `settings`, and to the page map in
  `workspace/index.tsx`.
- Entry points:
  - Notification links: change `notifications/links.ts` so `license.*` and `licenseRenewal`
    point to `billing` instead of `settings`.
  - Global banner (2.5) and 402 refusals (section 4) link here.
  - Small plan chip in the toolbar organization menu (`ToolbarMenus.tsx`): "Growth · 23 days left".
- Remove the old mock page from OCT-277 if any of it remains. None is visible on `dev` today, so
  this is a final check only.

### 2.2 Page layout

```
Plan & Billing                                                [Renew] [Change plan]   ← Owner only
─────────────────────────────────────────────────────────────────────────────────────
┌ Current license ───────────────────────────┐ ┌ Payment waiting ────────────────────┐
│ GROWTH            ● Active                 │ │ Growth · 6 months · 17,940,000 ₫    │
│ 1 Dec 2026 → 1 Jun 2027 · 180 days left    │ │ Expires in 21:14:05                 │
│ Bought (source: Purchase)                  │ │ [Show QR]  [Cancel]                 │
│ Next: Growth, 1 Jun → 1 Dec 2027 (queued)  │ └─────────────────────────────────────┘ ← only with a PENDING order
  ↑ needs Core change, see Q4
└────────────────────────────────────────────┘
┌ Usage · license month 1 Dec → 1 Jan ───────────────────────────────────────────────┐
│ Transactions   8,200 / 10,000  ████████████████░░░░|░  82%   resets in 28 days     │
│ Members        1,240 / 5,000   █████░░░░░░░░░░░░░░░░  24%                          │
│ API keys       3 / 10          ██████░░░░░░░░░░░░░░░  30%                          │
│ Team           4 / Unlimited                                                       │
└────────────────────────────────────────────────────────────────────────────────────┘
┌ Included ─────────────────────────────────────────────────────────────────────────┐
│ ✓ Voucher batches  ✓ Voucher approval  ✓ Webhooks  ✓ MCP  ✓ Assistant  ✗ Sandbox  │
└────────────────────────────────────────────────────────────────────────────────────┘
┌ Orders (Owner only) ──────────────────────────────────────────────────────────────┐
│ Date        Plan     Term   Amount        Code            Status                   │
│ 1 Dec 2026  Growth   6 mo   17,940,000 ₫  OCTAP12345678   Paid → license          │
│ 28 Nov      Starter  3 mo    2,970,000 ₫  OCTAP87654321   Canceled                 │
└────────────────────────────────────────────────────────────────────────────────────┘
```

- **Two columns** on desktop (`lg:grid-cols-[2fr_1fr]`) and stacked on mobile. The license card goes
  first, and the payment-waiting card sits beside it so an unfinished payment is never missed.
- **Business Developer:** the same page without the action buttons, payment card and orders table.
  A one-line note: "Only the Owner can buy or renew."
- **Renew** keeps the current plan and opens at the term step. **Change plan** opens at the plan
  step.
- No license (`NONE`): an empty state, "Your organization isn't limited yet. Choose a plan to keep
  it that way after {date}", or simply the plan picker inline.

### 2.3 Buy or renew flow (Owner)

Open it as a **full-height side sheet**, the Base UI `Dialog` styled as a drawer. The license stays
visible behind it, and closing it never loses an order, which lives in Core.

```
1. Plan  ──►  2. Term  ──►  3. Review  ──►  4. Pay (QR)  ──►  5. Done
```

**Step 1: Plan.** Cards side by side for buyable plans: name, price per month, limits and features.
The current tier is badged "Current". Higher tiers are badged "Upgrade, starts when paid". Lower
tiers are badged "Starts {endsAt}" and show the R15 warning inline. An Enterprise card says
"Contact us".

**Step 2: Term.** A segmented control for the plan's `termMonthsAllowed` values (3 / 6 / 12),
showing the total for each.

**Step 3: Review.** A summary:

- Plan, term, total `monthlyPrice × months` (labelled "Total"; it's exact, since Core uses the same
  numbers).
- **When it starts** (R14):
  - Renewal: "Starts 1 Jun 2027 when your current license ends. No days lost."
  - Upgrade: "Starts as soon as we receive your transfer. The time left on Starter becomes about 19
    extra days of Growth."
  - Show the bonus only when the current license was **bought**; free licenses give none.
  - The bonus figure needs Core's help (Q2). Until then, show the start rule without a number.
- Limit warnings (R15).
- If a different pending order exists: the R11 warning, and the button reads "Cancel the earlier
  order and continue".
- Primary button: **Create payment** → `POST …/license/orders`.

**Step 4: Pay.** Data from the order response:

```
┌──────────────────────────────────────────────┐
│          [ VietQR image 240×240 ]            │
│                                              │
│ Amount      17,940,000 ₫            [Copy]   │
│ Bank        Vietcombank (from bankCode, Q5)  │
│ Account     0123456789              [Copy]   │
│ Content     OCTAP12345678           [Copy]   │  ← large, monospace
│                                              │
│ ⏱ Pay within 23:59:12                         │
│ ◌ Waiting for your transfer…                 │  ← live
│                                              │
│ Scan with any banking app. The amount and    │
│ content are filled in. If you type them,     │
│ use the content exactly.                     │
│ [Cancel order]                    [Close]    │
└──────────────────────────────────────────────┘
```

- Copy buttons for amount, account and code. Tapping the QR image enlarges it on mobile.
- **Live update:** the console SSE stream already delivers subject `{ kind: 'license' }`. In
  `live/events.ts`, map `license` to invalidate `licenseKeys.all` and `orderKeys.all`. As a safety
  net while this step is open, also refetch the order every 10 s.
- **On `PAID`:** the step changes to **Done**: a confetti-free success state saying "Growth is active
  until 1 Jun 2027" or "Growth starts 1 Jun 2027". The license card behind it updates.
- **On `EXPIRED`:** hide the QR (it must not be scanned) and show "This payment expired. If you
  already paid, we'll match it for you; contact us." Primary: "Create a new payment", for the same
  plan and term.
- **On `CANCELED`** (from another tab or device): "This order was canceled", plus the same new-order
  action.
- **`license.payment_needs_attention`** event for this organization: a neutral info line, "We
  received a transfer we couldn't match automatically (for example, a short amount). Our team will
  sort it out; you don't need to pay again." If the order is still pending and the amount was short,
  add the top-up hint (R13).

**Cancel order:** a confirmation dialog, "Cancel this payment? Don't transfer money for it after
this." → `POST …/orders/:id/cancel`. A 409 means it was already paid or canceled: refetch.

### 2.4 Orders history (Owner)

A TanStack Table of `GET …/license/orders`, newest first. Status chips: Pending (with time left),
Paid, Canceled, Expired. Clicking a pending row reopens step 4. Clicking a paid row shows the license
it created. No invoices exist in Core today (open question Q3).

### 2.5 Expiry and usage banners (whole workspace)

A thin banner under the toolbar in `WorkspaceLayout`, fed by the same license query (cached, 5 min
stale time, invalidated by SSE):

| Condition | Tone | Text | Who |
| --- | --- | --- | --- |
| ≤30 / ≤7 / ≤1 day left and nothing queued | info / warning / warning | "Your Growth license ends in 7 days. [Renew]" | Owner: Renew link; BD: "Ask your Owner to renew" |
| GRACE | warning | "Your license ended on {date}. New transactions stop on {date+7}. [Renew]" | both |
| EXPIRED | error | "Your license expired. New earns and paid claims are refused; members keep their points. [Renew]" | both |
| Any meter ≥ 80% | warning | "You've used 82% of this month's transactions. [See usage]" | both |
| ≥ 100% transactions | error | "Transactions are over your limit; new ones stop at 110%." | both |

- Show one banner at a time, the most severe.
- Dismissible per license month and stage, stored in `localStorage`. **EXPIRED can't be
  dismissed.**

---

## 3. Admin app (`apps/admin`): System Admin

### 3.1 Information architecture

A new sidebar group, **Billing**, in `features/dashboard/index.tsx`:

| Page | Route | API |
| --- | --- | --- |
| Licenses | `/billing/licenses` and `/billing/licenses/:organizationId` | `GET /v1/platform/licenses`, `GET/POST …/organizations/:id/license`, `GET …/license/history` |
| Transfers | `/billing/transfers` and `/billing/transfers/:transferId` | `GET/POST /v1/platform/payment-transfers…` |
| Plans | `/billing/plans` | `GET/POST/PATCH /v1/platform/license-plans` |

- Add a nav badge on **Transfers** with the count of `UNMATCHED` transfers: it's the admin's inbox.
- Add a **License** panel to the Partner detail page, linking to the license detail.
- Remove the old mock plan model (`starter/growth/enterprise` with `monthlyMintCap`). It's no longer
  found on `dev`, so check `admin.service.ts` and the mock seed once more and close that criterion.

### 3.2 Licenses overview

```
Licenses                                          [State ▾] [Tier ▾] [Ends within ▾] [Usage ≥ ▾]
──────────────────────────────────────────────────────────────────────────────────────────────
Organization      Plan        State     Ends          Days   Peak usage            Refused (mo)
Highlands Coffee  Growth      ● Active  1 Jun 2027    180    Tx 82% ██████▒        0
Phuc Long         Starter     ● Grace   28 Nov 2026   -5     Members 100% ███████  12 members
Cafe ABC          —           ○ None    —             —      —                     —
```

- Server-side filters `state`, `tier`, `expiresWithinDays` and `minUsagePercent`. Sort by `daysLeft`
  (the default) or `usage`. Paginate with `limit` and `offset` against `total`.
- Preset chips over the table: "Expiring in 30 days", "In grace", "Expired", "Over 80%", "Refusing".
  These are the questions an admin actually asks.
- The "Peak usage" cell names the metric behind `usagePercent`, and its tooltip lists all four.
- Clicking a row opens the detail.

### 3.3 Organization license detail

- **Header:** the organization, its state badge, the license in force and the same meters as the
  Owner page (reuse the component; see section 5).
- **"Grant or renew" button**, which opens a dialog:
  - Plan select (active, not trial) and months (1–36, a number input with 3/6/12 shortcuts).
  - A computed preview using the R14 rules: "Renewal, starts 1 Jun 2027" or "Upgrade, starts now,
    bonus ≈ 19 days".
  - Note: "Free of charge, recorded in the audit log."
  - Confirm → `POST …/license`. Show the license Core returns.
- **History:** a timeline of every license, newest first. Show source (Trial, Migration, Purchase,
  Admin), dates, price paid, and a "Replaced by upgrade" strike-through when
  `replacedByLicenseId` is set. Each expands to its license months: transactions, when the 80% and
  100% warnings went out, and refused counts.
- Reading history is audited (`platform.license_history.read`). Load it only when the section is
  expanded, and note "Viewing history is recorded in the audit log."

### 3.4 Transfers inbox

```
Transfers                           [Unmatched (4)] [Matched] [Refunded] [Ignored] [All]
──────────────────────────────────────────────────────────────────────────────────────────
Received       Amount        Content                     Reason           Organization
3 Dec 09:12    2,000,000 ₫   CK OCTAP1234567 thanh toan  Unknown code     —
2 Dec 18:40    1,500,000 ₫   OCTAP87654321               Underpaid        Phuc Long (order 2,970,000)
```

- Defaults to `UNMATCHED`, with cursor pagination.
- Reason codes in plain words:
  - `NO_CODE`: "No payment code"
  - `UNKNOWN_CODE`: "Code matches no order"
  - `ORDER_ALREADY_PAID`: "Order already paid"
  - `ORDER_CANCELED`: "Order was canceled"
  - `ORDER_EXPIRED`: "Paid after 24 h"
  - `UNDERPAID`: "Short by X ₫"
  - `PROCESSING_ERROR`: "Couldn't process, retry or resolve"
- Detail page:
  - Amount, bank reference, content, received time, source (webhook or reconcile), linked
    organization and order, and `overpaidVnd` / `refundedVnd`.
  - SePay's raw payload in a collapsible JSON block.
  - The action log (who, what, reason, when).

**Actions.** Each opens a dialog with a required **reason**:

| Action | When enabled | Dialog |
| --- | --- | --- |
| **Pay order** | `UNMATCHED` | Order: defaults to the order it was matched to (late or short). Otherwise enter or search an order (see Q1). Shows the order's amount against this transfer, and the license that will be granted. Order must be `PENDING`. |
| **Record refund** | `UNMATCHED` (up to what's left) or `MATCHED` with `overpaidVnd > refundedVnd` | Amount (max shown, prefilled with the max), bank reference (optional), reason. Warns: "Send the money from the bank first. This only records it." |
| **Ignore** | `UNMATCHED` | Reason. "Use for money that isn't an OctaP payment." |

After an action: toast, refetch the detail, decrement the nav badge.

### 3.5 Plans

- **Table:** tier, name, price per month, terms, trial days, purchasable, active, and a summary of
  limits and features.
- **Create / Edit form** (TanStack Form, in a drawer):
  - Tier (fixed once created) and name.
  - `monthlyPriceVnd` as an integer with thousands separators, and the ₫ suffix.
  - Terms (multi-select chips, 1–36). Required when purchasable.
  - `durationDays` (trial only).
  - Four limit inputs, each with an "Unlimited" toggle (`null`), and six feature switches.
  - Persistent note at the top: **"Changes apply to new purchases only. Licenses already granted
    and orders already placed keep their terms."** (R1)
- **Deactivate / Activate** instead of delete. Deactivation is disabled for the last active trial
  (R18). A 409 shows Core's message.

---

## 4. Handling license refusals across the Business app

Today a 402 shows as a generic error. Add one shared handler in the API error layer:

- **`LICENSE_LIMIT_REACHED`** `{ limit, used, allowed }`: an inline or toast message, "Your plan
  allows {allowed} {members/API keys/team members}. [Upgrade]". For transactions: "This month's
  transactions are used up."
- **`LICENSE_FEATURE_NOT_INCLUDED`** `{ feature }`: "{Feature} isn't in your plan. [See plans]".
- **`LICENSE_EXPIRED`**: "Your license has expired. [Renew]".
- The link goes to `billing` for the Owner. A BD sees "Ask your Owner".

**Gate up front** where the license already says no, so users rarely hit a 402:

- New voucher batch, the approval setting, new webhook endpoint, MCP connect, assistant input and
  sandbox key creation.
- Disable these with a lock icon and a "Not in your plan" popover.
- Existing items keep working (R7). Don't hide or disable what's already there.

---

## 5. UI pieces

Everything starts **inside its feature**. Some pieces (badge, meters, VND formatting) will be wanted
by both apps. When admin slice 7 needs them, propose moving them to `packages/shared`; that's the
developer's call, not part of this plan. Until then admin may have its own small copy.

| Component | Used by | Notes |
| --- | --- | --- |
| `LicenseStateBadge` | both apps | ACTIVE, GRACE, EXPIRED, NONE. Colour plus a text label, never colour alone. |
| `UsageMeter` | both | Props: `used`, `allowed`, `hardCap?` (1.1 for transactions). Renders "Unlimited" for `null`. `role="meter"` with aria values. |
| `UsageMeters` | both | The four meters with the license-month caption. |
| `FeatureList` | both | Included and excluded, with accessible labels. |
| `formatVnd` | both | `Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })`. Integers only. |
| `LicensePeriod` | both | "1 Dec 2026 → 1 Jun 2027 · 180 days left", plus the grace end when relevant. |
| `PaymentQrPanel`, `PlanCard`, `TermPicker`, `CheckoutSheet` | business | Checkout only. |
| `ReasonDialog` | admin | Base for pay, refund and ignore: a required reason, with Core's message on 409. |

**Visual language:**

- DaisyUI semantic colours: `success` active, `warning` grace and 80%, `error` expired and ≥100%.
- Money uses `tabular-nums`. The payment code is set in monospace at `text-xl`.
- No new colours.

**States every screen handles:**

| State | Treatment |
| --- | --- |
| Loading | Skeletons in the card shapes |
| Error | Card-level error with Retry |
| 403 | "Only Owners and Business Developers can see billing" |
| 404 | Organization not found |
| 503 | Payment unavailable (R16) |
| No license | Empty state |
| No orders | Empty state |

---

## 6. Delivery slices

Each slice can be shipped and reviewed on its own.

| # | Slice | App | Depends on |
| --- | --- | --- | --- |
| 1 | `billing` feature skeleton: domain rules plus tests, `licenseKeys`, SSE `license` → invalidate | business | none |
| 2 | Plan & Billing page, read-only: license, usage, features; BD view; notification links → billing | business | 1 |
| 3 | Checkout sheet: steps 1–3, order creation, the R11 replace confirmation | business | 2 |
| 4 | Pay step: QR, countdown, live status, expired and canceled handling; orders table | business | 3 |
| 5 | Workspace banners and 402 handling, plus feature gating | business | 2 |
| 6 | Admin Plans | admin | 1 |
| 7 | Admin Licenses list and detail, grant and history | admin | 1 |
| 8 | Admin Transfers inbox and actions, plus the nav badge | admin | 7 (links to orders and organizations) |

**End-to-end acceptance** (from the tickets), in SePay Test Mode:

1. An admin creates a plan (6).
2. The Owner buys it (3, 4).
3. A simulated transfer turns the license active without a reload.
4. A deliberately short transfer shows up Unmatched (Underpaid). It's either topped up by the Owner
   or paid by the admin with a reason (8).
5. A BD sees the license and usage but no buy controls (2).

---

## 7. Gaps in Core and open questions

**Q1. Admin "Pay order" for an unknown code needs an order id.** Core has no platform route to list
or search orders, by payment code or by organization. Options:

- (a) Add `GET /v1/platform/license-orders?code=&organizationId=&status=` in Core (recommended).
- (b) Make the admin paste the order id, which is error-prone.

**Q2. Upgrade bonus preview: confirmed gap.** Bonus days are computed only when the payment lands.
`LicenseDto` has no `monthlyPriceVnd` (price paid), so the console can't estimate them. Options:

- (a) Add `POST …/license/orders/preview` `{ planId, termMonths }` → `{ kind: NEW | RENEWAL |
  UPGRADE, startsAt, endsAt, bonusDays }` (recommended: it also answers R14 exactly).
- (b) Add `monthlyPriceVnd` to `LicenseDto`.

Until then, show "Starts when paid; unused time is added as extra days".

**Q3. Receipts or invoices.** Vietnamese businesses usually need a VAT e-invoice (hoá đơn điện tử).
Nothing exists yet. Do we show a "Request invoice" mailto for now?

**Q4. A queued renewal: confirmed gap.** `GET …/license` returns only the license in force. There's
no queued or next license, so the "Next:" line and "nothing queued" in the banner rule can't be
shown. Add `next: LicenseDto | null` to the console license response, or drop the line.

**Q5. Bank name: partly covered.** The order carries `bankAccount` and `bankCode`, but no bank name
or account holder. Map `bankCode` to a display name client-side (a small table of VietQR codes).
The account holder ("OCTAP …") needs a Core env and field if we want it shown.

**Q6. Enterprise contact.** Which email or link goes on "Contact us"?

**Q7. Who is told about an underpayment?** `license.payment_needs_attention` goes to the Owner's
console. The order response has no amount received so far, so the pay step can't say "received
1,500,000 ₫ of 2,970,000 ₫". Add `receivedVnd` to `LicenseOrderDto` if we want the top-up hint to
be specific.

**Q8. Usage percent and refusals in the console.** The console `LicenseUsage` has raw counts only.
That's fine: compute `floor(used × 100 / allowed)` client-side, the same rule as Core. Refused
counts (`refusedThisMonth`) are platform-only. Do Owners want "12 transactions were refused this
month"? It's a strong upgrade nudge, and would need the field on the console route.

---

## 8. Code structure (follow what exists)

Copy the shape of the newest features (`exports`, `team`) in business and `partners` in admin. No
new folders, libraries or patterns without asking first.

**Business: `apps/business/src/app/billing/`**

```
billing/
  index.tsx                 page: composes the cards, picks Owner or BD view
  components/               LicenseCard, UsageCard, FeatureList, OrdersCard,
                            CheckoutSheet (+ PlanStep, TermStep, ReviewStep, PayStep)
  domain/                   pure, tested: licenseState copy, usagePercent (floor, as Core does),
                            meterTone (80/100/110), renewalStart / isUpgrade (R14),
                            limitWarnings (R15), bannerFor(license, usage), formatVnd
  hooks/                    useLicense, useLicensePlans, useLicenseOrders, usePlaceOrder,
                            useCancelOrder; licenseKeys / orderKeys
```

- **Hooks** do what `exports/hooks/useExportJobs.ts` does:
  - `useAuth().api.console.*` with `unwrap`, `useOrganization()` for the id.
  - Key factories shaped `['console', 'organization', id, …]`.
  - Mutations invalidate through `meta: { invalidates }`, and toasts go through `notify`.
- **Live updates:** add `license` to the key map in `app/live/events.ts`. No separate SSE code.
- **Business rules** (R1–R18 where the UI computes anything) live in `domain/` as pure functions with
  tests. Components only render and call hooks.
- **Role:** read from `useOrganization()` (`organization.owner`), the same as `ToolbarMenus`.
- **402 handling** (section 4): extend the existing error path in `@octap/shared/authentication` /
  `notify`, not a new interceptor. Gate buttons from a `useLicense()` selector inside each feature
  (webhooks, rewards, assistant…). Import only through `billing`'s public entry.
- **Routing:** one entry in `router.tsx`, `workspace/index.tsx` (label and icon) and `focus.ts`.
  `notifications/links.ts` → `billing`.

**Admin: `apps/admin/src/app/features/dashboard/pages/billing/`**

```
billing/
  index.tsx                 nested routes: licenses, licenses/:organizationId, transfers,
                            transfers/:transferId, plans
  licenses/  transfers/  plans/
    index.tsx, components/, hooks.ts, types.ts   ← same shape as partners/ and notifications/
```

- Tables use TanStack Table with the existing `ColumnMenu`. Forms use TanStack Form with the
  existing `Field`. Both are already in admin.
- Register it in `features/dashboard/index.tsx` (nav item and `<Route path="/billing/*">`).

**Rules that apply throughout:**

- Base UI for Dialog, Popover, Tooltip, Select and Tabs; DaisyUI classes for looks. No `title`
  attribute for hints.
- Every query view has loading, error and empty states.
- No `any`. Any `as` (for example on `unwrap` results) gets a one-line reason.
- Dates go through the project's existing helpers (`date-fns` is already a dependency; reuse
  whatever wrapper the feature next door uses).
- Default exports are used for pages here (`router.tsx` imports `ExportsPage from './exports'`).
  Follow the project for pages and use named exports everywhere else, as the existing features do.
- Done means `npm run typecheck`, `npm run lint` and `npm run build` pass. Run tests for `domain/`.
