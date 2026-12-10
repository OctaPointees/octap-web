Ask Claude about your loyalty program in plain words: "how did this week go?", "find Lan Nguyen", "create 30 vouchers of 20,000 ₫ for 500 points". Claude reads your organization with your own access and answers from its data. It can also **prepare** changes, such as a voucher, a batch or a campaign. Nothing changes until you confirm.

You can use it from three Claude apps. They all talk to the same OctaP server, `https://mcp.octap.biz/mcp`:

```
┌────── OctaP MCP server (mcp.octap.biz) ──────┐
│ members, vouchers, campaigns, reports, logs  │
└───────▲─────────────────────────────▲────────┘
        │ connector:                  │ plugin:
        │ paste the server URL        │ paste the GitHub repo
 claude.ai, Claude Desktop        Claude Code
 + OctaP card, Confirm button     + /octap:… commands
```

| You use | Set it up with | What you get |
| --- | --- | --- |
| **claude.ai** in the browser, or **Claude Desktop** | A **connector**: paste the server URL once (section A) | An **OctaP card** under the answer: a member card that opens the member in the console, and for a change, its details with **Confirm** and **Cancel** buttons |
| **Claude Code** (in a terminal or an IDE) | The **OctaP plugin**: paste the GitHub repo (section B) | Names that link to the console, `/octap:…` commands, and Claude Code asks you before every change it makes |

You can use both: the connector on claude.ai and the plugin in Claude Code, on the same organization.

## Before you start

- **Your plan includes MCP.** The Trial, Growth and Enterprise plans do; Starter doesn't. See **Plan & Billing** in the console.
- **Your role** is Owner or Business Developer in the organization. Claude can do what your role can do in the console, nothing more.
- **Sign in with the Google account you use on the console.**

## A. claude.ai and Claude Desktop

1. On [claude.ai](https://claude.ai), open **Settings → Connectors → Add custom connector**. On a Team or Enterprise Claude plan, an owner of your Claude organization may have to allow custom connectors first.
2. Name: `OctaP`. URL: `https://mcp.octap.biz/mcp`. Click **Add**.
3. Click **Connect** next to OctaP. OctaP's sign-in page opens:
   - sign in with Google;
   - choose the organization;
   - tick **Also allow it to make changes** if you want Claude to prepare vouchers and other changes. Leave it off to only read;
   - click **Allow**.
4. Start a new chat. In the tools menu (**+**), check that **OctaP** is on.
5. **Claude Desktop** uses the same connectors as your claude.ai account: quit it completely and open it again.

Check it: ask `Which OctaP organization am I connected to, and as which role?`

## B. Claude Code

1. Install [Claude Code](https://claude.com/claude-code) and sign in. On Windows, Claude Code needs [Git for Windows](https://git-scm.com/download/win).
2. In Claude Code, add OctaP's plugin from its GitHub repository and install it:
   ```
   /plugin marketplace add OctaPointees/octap-claude-plugin
   /plugin install octap@octap
   ```
   Choose **Install for you (user scope)**. In a terminal, the same commands are `claude plugin marketplace add OctaPointees/octap-claude-plugin` and `claude plugin install octap@octap`.
3. Quit Claude Code and start it again (`claude`), from any folder.
4. Sign in: type `/mcp`, choose **plugin:octap:octap**, then **Authenticate**. The same OctaP sign-in page opens as in A.3.
5. Check it: `/octap:connect-check`.

If you added OctaP earlier with `claude mcp add`, remove it (`claude mcp remove octap`) so the tools don't show twice. Update the plugin with `claude plugin update octap@octap`; remove it with `/plugin uninstall octap@octap`.

### The commands

You don't have to type them: asking in plain words works, and Claude picks the right one. They are shortcuts.

| Command | What it does | Try |
| --- | --- | --- |
| `/octap:connect-check` | Which organization and role you're connected as, when the sign-in ends, and whether changes are allowed | `/octap:connect-check` |
| `/octap:vouchers` | Create, change, activate and check vouchers, batches and campaigns the way OctaP expects | `/octap:vouchers 30 vouchers G20K, 20,000 ₫ off, 500 points` |
| `/octap:owner-report` | A short report for the owner: points, members, vouchers, campaigns, budget, and what to do next | `/octap:owner-report last 7 days` |
| `/octap:debug-integration` | Why your store's calls to OctaP fail or webhooks don't arrive, from the real request log | `/octap:debug-integration earns failing today` |
| `/octap:safe-changes` | The rules Claude follows for any change: prepare, show you, confirm only after your yes, read it again | Used by Claude on its own |

## Signing in

- A sign-in lasts **one hour**. After that, click **Connect** again (claude.ai) or `/mcp` → **Authenticate** (Claude Code).
- One connection reaches **one organization**. To work on another, sign in again and choose it.
- To make changes, the sign-in must have **Also allow it to make changes** ticked. Sign in again to change it.
- The console lists every app signed in as you under **Connected MCP apps**, where you can sign any of them out.

## What to ask

| You want to | Ask, for example |
| --- | --- |
| Know how the program is doing | `How did my loyalty program do in the last 7 days?` · `Which vouchers does nobody use?` · `How many days of points budget are left?` |
| Find a customer | `Find the member Lan Nguyen` · `Find the customer with phone 0901234567` |
| Create a voucher | `Create a voucher: 30,000 ₫ off orders from 150,000 ₫, 1,500 points, 100 of them, at most 2 per member, code SALE30K` |
| Create many vouchers | `Create 5 vouchers, 10% off up to 40,000 ₫, 800 points each, code B10` (a batch: B10-001 … B10-005) |
| Put a voucher live | `Activate voucher SALE30K`, then `Is SALE30K live yet?` |
| Plan a promotion | `Suggest a campaign from how my members earned and spent lately, and prepare it as a draft` |
| Fix your integration (developers) | `Why did my store's API calls fail today?` · `Are my webhooks delivering?` |

### Every kind of voucher

Claude makes every kind the console's voucher form offers: an amount or a percent off (with a cap), a free item, buy X get Y, free delivery, a special price, or a custom reward, with a minimum order and what it applies to.

- **"5 vouchers, code X"** is a batch of five separate vouchers, X-001 to X-005. **"Quantity 100"** is one voucher that 100 members can claim.
- A kind that needs a value you didn't give (the special price, the item) makes Claude ask for it. It never switches to another kind to do without it.

## How changes work

1. Claude **prepares** the change and shows it: on claude.ai and Claude Desktop as a card with its details, in Claude Code as a summary.
2. **Nothing has changed yet.** You confirm: **Confirm** on the card, or answer yes in Claude Code, which then asks your permission once more. A prepared change expires after 5 minutes.
3. A new voucher is a **draft**: customers don't see it until it's activated. Activating puts its terms on the blockchain, where they can never change, and it goes live a few seconds later.

A Business Developer's vouchers need an Owner's approval when the organization requires it: Claude prepares **submit for approval** instead of activating.

## Privacy

- Claude never sees customers' or staff's **email addresses and phone numbers**: they show as `[hidden]`. It can still find a customer by email or phone. To see a contact, open the member in the console.
- What Claude reads from OctaP (names, balances, vouchers…) goes to Anthropic, under your Claude account's terms.

## If something goes wrong

- **No OctaP tools in the chat.** claude.ai: turn OctaP on in the tools menu, or click **Connect** again. Claude Code: `/mcp`, then sign in to **plugin:octap:octap**.
- **"The sign-in expired."** It lasts an hour: connect again.
- **"The organization's license doesn't allow this."** Your plan doesn't include MCP, or a limit is used up. An Owner can upgrade in **Plan & Billing**.
- **"This connection was allowed to read only."** Sign in again and tick **Also allow it to make changes**.
- **A change was refused because of your role.** Some things are an Owner's only: staff, invitations, the refund policy, approving vouchers.
- **Claude says a change wasn't made, but you pressed Confirm.** Ask it to check again: it reads the record and tells you what's there.
