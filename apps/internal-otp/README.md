# internal-otp

An internal site for the team, on dev and staging: the one-time codes Core keeps instead of sending
them (OCT-423), so a tester can sign up in one tab and read the code here.

- `OTP_DELIVERY=mock`: every code, SMS and email, is kept and shows here.
- `OTP_DELIVERY=smtp` (staging, once email is on): email codes are really emailed, and a copy still
  shows here, marked **Emailed** (since 2026-12-20). SMS codes are only kept, as there is no SMS
  provider yet. A test code sent by email is emailed too.
- Mainnet: Core keeps no plain code, so nothing shows.

- **Messages:** every kept message, newest first, with its code, a copy button, and where the code
  stands (waiting, used, expired, replaced, locked). Refreshes every 3 seconds while the tab is
  visible. Filter by channel and destination. Core keeps messages for a day.
- **Send a test code:** a `TEST` code to a phone number or an email address, then check one, to try
  the flow end to end. Same rules as any code: 5 minutes, once, 60 seconds between codes.

System Admins only, with the same Google sign-in as the admin portal. Core refuses everything else.
On a Core with codes off, or on mainnet, the site says so and shows nothing.

## Run it

```sh
# Core, with in .env: OTP_DELIVERY=mock and OTP_CODE_KEY=<openssl rand -base64 32>
npm run db:migrate && npm run start:api

# Here
npm run dev:internal-otp   # http://localhost:5100
```

`VITE_GOOGLE_CLIENT_ID` is the console's Google client, as in `apps/admin/.env.local`. Add
`http://localhost:5100`, and the deployed origin, to that client's **Authorized JavaScript origins**.
`CORE_API_URL` points the dev proxy at Core (default `http://127.0.0.1:3000`); a deployment sets
`VITE_CORE_API_URL` to Core's origin.
