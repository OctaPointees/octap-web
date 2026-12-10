You'll build a loyalty web app on OctaP with a Claude Code session doing most of the work. It runs on your machine, but it uses a **real (LIVE) API key** and **real members**: points you earn are real, they're recorded on the chain, and they come out of your organization's budget.

Two pieces work together:

- **The OctaP MCP server** lets Claude read the OctaP docs and inspect your organization (keys, request logs, errors, webhooks). It asks you before it changes anything.
- **The OctaP SDKs** are what your app uses: `@octap/sdk` on your server, `@octap/browser-sdk` in the browser. Both call `https://api.octap.biz` by default.

> **Live means live.** An earn adds real points to a real member's balance, and a redemption spends them. Neither can be undone from your app. Test with small amounts, and with your own account as the first member.

## 0. Before you start (once)

- **Your role.** You are an **Owner** of the organization. Only an Owner can create a LIVE key. A Business Developer can build the app, but an Owner has to create the key and keep an eye on the budget.
- **The program is live.** In the console, the dashboard's setup checklist is done: organization approved, points rules live. Without live points rules, earns are refused.
- **There's budget.** Check **Plan & Billing** and the points budget. Every live earn uses it.
- **A LIVE key.** Open **API keys** and create one with environment **LIVE** and scope **write**. Copy the `octap_live_…` secret straight into your app's `.env.local`. **Never paste it into the chat**, and never commit it.
- **The sign-in origin.** Add `http://localhost:3002` (your app's local address) to the organization's **sign-in origins**. Without it, customer sign-in is refused with 403.

> The assistant can't create API keys, on purpose: a key's secret never goes through the chat. Keys are made in the console only.

## 1. Create the project and install the OctaP plugin

The OctaP plugin connects Claude Code to the MCP server and adds OctaP's rules and `/octap:…` commands. Install it once; it works in every project:

```sh
mkdir my-loyalty-app && cd my-loyalty-app
claude
```

In the session:

```
/plugin marketplace add OctaPointees/octap-claude-plugin
/plugin install octap@octap
```

Choose **Install for you (user scope)**, quit and start `claude` again. Then run `/mcp`, choose `plugin:octap:octap`, **Authenticate** and sign in with Google. You can leave **Also allow it to make changes** off: with a live key, you make changes yourself (section 5). Check the connection with `/octap:connect-check`.

If you added OctaP earlier with `claude mcp add`, remove it (`claude mcp remove octap`) so the tools don't show twice. The plugin's commands and its other uses are in [Use OctaP with Claude](#/business/use-octap-with-claude).

## 2. Give the project a CLAUDE.md

This is the most useful step. Claude reads `CLAUDE.md` in every session, so you set the rules once:

```md
# My loyalty app on OctaP

- Next.js (App Router) + TypeScript. Runs locally on http://localhost:3002.
- OctaP: server code uses `@octap/sdk` with `OCTAP_API_KEY` from `.env.local` (a LIVE key,
  `octap_live_…`). The browser uses `@octap/browser-sdk` only (sign-in and signing). The key never
  reaches the browser, the logs or the chat. Never ask me for it or print it.
- This is live data: real members and real points. Never run an earn, redeem or any other write
  "to test" without asking me first, and use small amounts.
- Before writing OctaP code, read the docs with the octap MCP (`search_docs`, `read_doc`). Don't guess
  method names.
- Verify the customer on the server with `verifyCustomer(token)` before acting for them. Never trust a
  member ID sent by the browser.
- Send an idempotency key with every earn and redeem, so a retry never counts twice.
- After each feature: test it, then check `get_api_errors` / `search_request_logs` with
  environment LIVE.
```

## 3. The first prompt

> Use the `integrate_sdk` prompt from octap to check my setup. Then plan a small web app for my coffee shop that runs on localhost:3002: customers sign in with OctaP, see their points, earn points when I record a purchase on an admin page, and redeem points for a discount. It uses my LIVE key and real members. Read the OctaP docs you need and show me the plan before writing code.

In Claude Code, MCP prompts are also slash commands: type `/` and pick `integrate_sdk`. When a call fails later, `/octap:debug-integration` reads the request log and explains it. Claude checks your key, program, budget and webhook, reads the docs, then proposes the routes and files. Fix the plan before you say "go".

## 4. Build one feature at a time, with real members

Run the app with `npm run dev -- --port 3002` and open `http://localhost:3002`.

| Step     | Say                                                                                          | Claude uses                                                      |
| -------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Sign-in  | "Add the OctaP sign-in button and show the signed-in member."                                | the docs, then `@octap/browser-sdk`                              |
| Balance  | "Add a server route that verifies the customer and returns their balance."                   | `@octap/sdk`: `verifyCustomer`, then the balance read            |
| Earn     | "Admin page: record a purchase and earn points." Then: "Did it work? Check the request log." | `search_request_logs` with environment LIVE                      |
| Redeem   | "Add reserve and finalize for a discount at checkout."                                       | the SDK's redeem calls, with the customer signing in the browser |
| Webhooks | "Add a webhook receiver that verifies the signature."                                        | the SDK's webhook helper                                         |
| History  | "Show the member's last transactions."                                                       | the transactions read, then `get_api_errors` if it fails         |

**Your first real member is you.** Sign in on your own app with the OctaP button. Signing in also enrolls you in the organization. Then earn a small purchase for yourself on the admin page, and check that the balance on your page and in the console's **Members** page agree.

**New members verify a phone number.** On staging, OctaP doesn't send the SMS: a System Admin reads the code on the internal OTP site (`otp.internal.octap.biz`). Ask one if you aren't one.

When something fails, don't paste stack traces. Ask **"Why did my last OctaP call fail?"** and Claude reads `get_api_errors` and the docs.

## 5. Habits that keep it safe

- **Ask for the plan first** ("show me the plan") for anything bigger than one file.
- **You make the changes.** Let Claude read and explain live data through MCP. Create vouchers, change the budget and enable webhook endpoints yourself, in the console. If you did allow changes, every change still waits for your confirmation: read it before you confirm.
- **Every earn and redeem is real.** Ask Claude to wire the button, then press it yourself, with a small amount.
- **Keep the key on the server.** Check that it's only in `.env.local`, that `.env.local` is in `.gitignore`, and that no browser bundle or log prints it.
- **Start every session the same way:** "Read CLAUDE.md, then run `integrate_sdk` to see where we are."

## 6. Webhooks while running locally

Core sends webhook events from the internet, so it can't reach `http://localhost:3002`. To receive them on your machine, expose the receiver through a tunnel, for example `cloudflared tunnel --url http://localhost:3002`. Add the tunnel's HTTPS address plus your route as a webhook endpoint in the console. Then use **Send test event** to check that the signature verifies. A tunnel's address changes each time you start it, so update the endpoint, or turn it off when you stop.

## 7. When you're done testing

- **Revoke the LIVE key** in the console if it was only for local testing, or keep it only in `.env.local` on your machine.
- **Remove `http://localhost:3002`** from the sign-in origins when you no longer run the app locally.
- **Deploying the app:** add its real origin to the sign-in origins and set `OCTAP_API_KEY` in its server environment. The code stays the same.

The Thread & Co. demo store (the `octap-demo` repository) is a complete example of this setup, if you want Claude to follow its structure.

## If something is missing

- **Earns are refused because the program isn't live.** Finish the setup checklist on the console's dashboard. An OctaP admin reviews the points rules before they go live.
- **Earns refused for budget.** Top up or raise the points budget in **Plan & Billing**.
- **Sign-in fails with 403.** Add `http://localhost:3002` to the organization's sign-in origins.
- **401 on every call.** The key in `.env.local` is wrong, revoked or not a LIVE key. Create a new one in the console.
- **No phone code arrives.** Staging doesn't send SMS. A System Admin reads the code on `otp.internal.octap.biz`.
