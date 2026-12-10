The **Assistant** is a chat inside the OctaP console. Ask about your program in your own words: it reads your organization's data, answers with figures and charts, and links the members, vouchers and campaigns it talks about. It can also **prepare** a change for you, such as a voucher or a campaign, which you confirm on a card. Nothing to install.

## Before you start

- **Your plan includes the Assistant.** The Trial, Growth and Enterprise plans do; Starter doesn't. See **Plan & Billing**.
- **Your role** is Owner or Business Developer. The Assistant can do what your role can do in the console, nothing more.

## Open it

- **Assistant** in the console's menu opens the full chat page.
- **Ctrl+I** (Windows) or **Cmd+I** (Mac) opens it from any page of the organization.
- The **round OctaP button** at the bottom right of every page opens a small chat box over the page, so you can keep looking at it. Each page keeps its own chat; the box can open it on the full chat page.
- On **Campaigns**, **Suggest with Assistant** asks it to suggest a campaign from your members' recent activity and prepare it as a draft.

The chat starts with questions that fit the page you're on and your role. Click one, or type your own.

## What to ask

| You want to | Ask, for example |
| --- | --- |
| See how things are going | `What changed this week?` · `Are people using their points?` · `What should I look at first?` |
| Know your customers | `Who are my best customers?` · `Who has points but never used them?` · `Who stopped coming back?` |
| Check vouchers and campaigns | `Which vouchers do people like?` · `Which vouchers close soon?` · `Did points go up during my campaigns?` |
| Make a voucher | `Create a voucher: free delivery up to 20,000 ₫ for orders from 100,000 ₫, 500 points, code SHIP20` |
| Make many vouchers | `Create 30 vouchers of 20,000 ₫ off, 500 points each, code G20K` (a batch: G20K-001 … G20K-030) |
| Put a voucher live | `Activate voucher SHIP20` |
| Check the integration (developers) | `Is the integration healthy?` · `What went wrong in the last day?` · `Are my webhooks delivering?` |

It makes every kind of voucher the voucher form offers: an amount or a percent off (with a cap), a free item, buy X get Y, free delivery, a special price or a custom reward, with a minimum order and what it applies to.

## Confirming a change

When you ask for a change, the Assistant doesn't make it. It shows a **card** with what will be made: the code, the title, the **offer** ("Free delivery, up to 20.000 ₫, orders from 100.000 ₫"), the points, the quantity and so on.

- **Confirm** makes it. **Cancel** drops it. A card waits **5 minutes** ("Expires in 4 min"), then expires; ask again if you still want it.
- The badge says what happened: **Waiting for you**, **Done**, **Cancelled**, **Expired**, **Not made** (with the reason), or **Check first** when the answer got lost and the change may have been made: open the record before trying again.
- A new voucher is a **draft**: customers don't see it until it's activated. When you activate one, the card follows it: "Done. The voucher goes live once its terms are verified, usually in seconds." Its terms then sit on the blockchain and can never change.
- When the organization requires approval, a Business Developer's voucher waits for an Owner: "An Owner has to approve it before it goes live."

## Your chats

- Chats are kept **in this browser**, for this organization. Another browser or computer doesn't have them.
- **New chat** starts over. The chat menu at the top switches between your chats.

## Limits

- A few questions a minute: if you ask too fast, wait a moment.
- One answer reads up to 12 things (reports, lists, records). For a big question, ask it in parts.
- It answers from your organization's data only, and says so when a read fails instead of guessing.

## Privacy

- Answers come from **OpenAI**. What the Assistant reads, including member details, is sent to OpenAI to write the answer.
- It never sees customers' or staff's **email addresses and phone numbers**. It can still find a customer by email or phone; open the member to see the contact.

## The Assistant or Claude?

| | Console Assistant | Claude (claude.ai, Desktop, Code) |
| --- | --- | --- |
| Where | Inside the console | Your Claude app |
| Set up | Nothing | A connector or a plugin: see [Use OctaP with Claude](#/business/use-octap-with-claude) |
| Answers come from | OpenAI | Anthropic |
| Changes | Prepared, you press Confirm | Prepared, you confirm |

Both read the same data with your access, and neither changes anything without you.
