You'll build a web app on OctaP with a Claude Code session doing most of the work. Two pieces work together:

- **The OctaP MCP server** lets Claude read the OctaP docs, inspect your organization (keys, request logs, webhooks) and test in the sandbox, always asking you before it changes anything.
- **The OctaP SDKs** are what your app uses: `@octap/sdk` on your server, `@octap/browser-sdk` in the browser.

After the steps below, every new session already knows OctaP, and you only give it the product idea.

## 0. Before you start (once)

- **Your role.** You are an Owner or a **Business Developer** of an organization whose loyalty program is set up, with at least one member to test with.
- **A sandbox write key.** In the console, open API keys and create one with environment **SANDBOX** and scope **write**. Copy the `octap_test_…` secret straight into your app's `.env.local`. **Never paste it into the chat.**
- **The sign-in origin.** Add your app's origin, such as `http://localhost:3002`, to the organization's sign-in origins. Without it, customer sign-in is refused with 403.

> The assistant can't create API keys, on purpose: a key's secret never goes through the chat. Keys are made in the console only.

## 1. Create the project and connect MCP

```sh
mkdir my-loyalty-app && cd my-loyalty-app
claude mcp add --transport http octap https://mcp.octap.biz/mcp
claude
```

In the session, run `/mcp`, choose `octap` and sign in with Google. **Allow changes** if you want Claude to use the sandbox tools.

## 2. Give the project a CLAUDE.md

This is the most useful step. Claude reads `CLAUDE.md` in every session, so you set the rules once:

```md
# My loyalty app on OctaP

- Next.js (App Router) + TypeScript. Port 3002.
- OctaP: server code uses `@octap/sdk` with `OCTAP_API_KEY` from `.env.local`; the browser uses
  `@octap/browser-sdk` only (sign-in and signing). The API key never reaches the browser.
- Before writing OctaP code, read the docs with the octap MCP (`search_docs`, `read_doc`). Don't guess
  method names.
- Develop against the SANDBOX key (`octap_test_…`). Never ask me for the key or print it.
- Verify the customer on the server with `verifyCustomer(token)` before acting for them.
- After each feature: test it, then check `get_api_errors` / `search_request_logs` with
  environment SANDBOX.
```

## 3. The first prompt

> Use the `integrate_sdk` prompt from octap to check my setup. Then plan a small web app for my coffee shop: customers sign in with OctaP, see their points, earn points when I record a purchase on an admin page, and redeem points for a discount. Read the OctaP docs you need and show me the plan before writing code.

In Claude Code, MCP prompts are also slash commands: type `/` and pick `integrate_sdk`. Claude checks your key, program and webhook, reads the docs, then proposes the routes and files. Fix the plan before you say "go".

## 4. Build one feature at a time, and test each

| Step       | Say                                                                                          | Claude uses                                                      |
| ---------- | -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Sign-in    | "Add the OctaP sign-in button and show the signed-in member."                                | the docs, then `@octap/browser-sdk`                              |
| Balance    | "Add a server route that verifies the customer and returns their balance."                   | `@octap/sdk`: `verifyCustomer`, then the balance read            |
| Earn       | "Admin page: record a purchase and earn points." Then: "Did it work? Check the request log." | `search_request_logs` with environment SANDBOX                   |
| Test data  | "Give member Lan a sandbox earn of 200,000 VND so I can test redeeming."                     | `sandbox_earn`, after you **confirm**                            |
| Redeem     | "Add reserve and finalize for a discount at checkout."                                       | the SDK's redeem calls, with the customer signing in the browser |
| Webhooks   | "Add a webhook receiver that verifies the signature. Send a test event."                     | the SDK's webhook helper, then `send_test_webhook`               |
| Start over | "Reset the sandbox."                                                                         | `reset_sandbox`, after you confirm                               |

When something fails, don't paste stack traces. Ask **"Why did my last OctaP call fail?"** and Claude reads `get_api_errors` and the docs.

## 5. Habits that keep it smooth

- **Ask for the plan first** ("show me the plan") for anything bigger than one file.
- **Confirmations are your safety net.** Every change the assistant makes through MCP shows "Sandbox only: …" and waits for you. Read it before you confirm.
- **Keep live changes for yourself.** Let the assistant read and explain live data, but issue live keys, change budgets and enable webhook endpoints yourself in the console.
- **Start every session the same way:** "Read CLAUDE.md, then run `integrate_sdk` to see where we are."

## 6. What the sandbox does and doesn't do

Sandbox calls use real members and the real program, but write only to a separate sandbox ledger. No real balance moves, nothing reaches the chain, no budget is spent and no webhook fires. Every sandbox response carries `isSandbox: true`.

Not simulated: real signatures, budget limits, webhook events from real activity, and writes other than earn and redeem (they answer 403 `SANDBOX_NOT_SUPPORTED`). Use **Send test event** on a webhook endpoint to test your receiver.

## 7. Going live

1. An Owner creates a **LIVE** key in the console.
2. Swap `OCTAP_API_KEY` in production. The code stays the same: same routes, same response shapes, without `isSandbox`.
3. After the first real purchase, ask Claude to "check the API usage and errors with environment LIVE".

The Thread & Co. demo store (the `octap-demo` repository) is a complete example of this setup, if you want Claude to follow its structure.

## If something is missing

- **`sandbox_earn` isn't in the tool list.** Your connection doesn't allow changes, or you're not an Owner or Business Developer. Reconnect with `/mcp` and allow changes.
- **"There is no active sandbox write key."** Create one in the console (SANDBOX, scope write).
- **Sign-in fails with 403.** Add your app's origin to the organization's sign-in origins.
