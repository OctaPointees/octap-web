You run a console app (or your own app) on `http://localhost:<port>` and its calls to Core fail with:

```
Access to fetch at 'https://api.octap.biz/health' from origin 'http://localhost:4000' has been blocked
by CORS policy: Response to preflight request doesn't pass access control check: The value of the
'Access-Control-Allow-Origin' header in the response must not be the wildcard '*' when the request's
credentials mode is 'include'.
```

Nothing is broken on Core. The app calls `https://api.octap.biz` **directly from the browser** with `credentials: 'include'`, and Core only allows that from the console sites. This page explains why, and how to run the app so it works, including staying signed in when you reload.

## Why it happens

### What `credentials: 'include'` does

`credentials` is a `fetch` option. It decides whether the browser sends cookies with a request:

| Value                     | Cookies sent?                                 | Use it for                                                |
| ------------------------- | --------------------------------------------- | --------------------------------------------------------- |
| `'omit'`                  | Never                                         | Public calls, or calls with an API key                    |
| `'same-origin'` (default) | Only to the page's own origin                 | Most apps                                                 |
| `'include'`               | Always, also to another origin                | A site signed in to an API on another origin by a cookie  |

The consoles use `'include'` so a **reload keeps you signed in**. You sign in with Google once, and Core sets a session cookie, `octap_console_session` (HttpOnly, `Path=/v1`). After a reload, the app calls `/v1/console/me` with that cookie, and Core finds your session without asking Google again. A session ends after 2 hours without use, or 7 days after sign-in.

An API key or a bearer token goes in the `Authorization` header, which is sent whatever `credentials` says. Those calls don't need `'include'`.

### Why Core refuses `localhost`

Two browser rules stop a cookie call from `localhost` to `api.octap.biz`:

- **CORS.** When a call carries cookies to another origin, the browser shows the answer only if the server names that exact origin (`Access-Control-Allow-Origin: http://localhost:4000`, never `*`) and allows credentials. Core does that only for the console sites in `CONSOLE_ORIGINS` (`dash`, `admin`, `otp.internal`). Every other origin gets `*`, which works for header calls and is refused for cookie calls. That's the error above.
- **SameSite.** The cookie is `SameSite=Lax`. A browser sends it only between pages of the **same site**. `dash.octap.biz` and `api.octap.biz` are the same site, so the consoles work. `localhost` and `api.octap.biz` are not, so the cookie is never sent, and Chrome won't even store it.

So adding `http://localhost:4000` to staging's `CONSOLE_ORIGINS` removes the CORS error, but a reload still signs you out. Making the cookie `SameSite=None` would fix that, but it would let every website send the cookie to Core, and weaken the session for everyone on staging. We don't do either. Use one of the setups below.

### Which setups work

| How the local app calls Core                                                  | Works? | Stays signed in on reload? |
| ----------------------------------------------------------------------------- | ------ | -------------------------- |
| Through the dev server's proxy (the browser calls `http://localhost:<port>/v1`) | Yes    | Yes                        |
| Directly to `https://api.octap.biz`, with an API key or bearer token, no `'include'` | Yes    | No session to keep         |
| Directly to `https://api.octap.biz` with `credentials: 'include'`              | No     | No                         |
| Directly to a **local Core** (`http://localhost:3000`) with `'include'`, origin in Core's `.env` | Yes    | Yes                        |

## Fix 1: proxy through the dev server (against staging)

The browser calls its own origin, and the dev server forwards `/v1` to Core. There's no CORS at all, and the cookie belongs to `localhost`, so a reload keeps you signed in.

```
Browser ──► http://localhost:5173/v1/console/me   (same origin: no CORS, the cookie is localhost's)
              │ Vite dev proxy (CORE_API_URL)
              ▼
         https://api.octap.biz/v1/console/me
```

**Our Web apps** already have the proxy. Point it at staging with `CORE_API_URL`, from the `octap-web` root:

```sh
# Git Bash, macOS or Linux
CORE_API_URL=https://api.octap.biz npm run dev -w @octap/admin -- --port 5173 --strictPort
CORE_API_URL=https://api.octap.biz npm run dev -w @octap/internal-otp -- --strictPort   # port 5100
CORE_API_URL=https://api.octap.biz npm run dev -w @octap/business
```

```powershell
# PowerShell
$env:CORE_API_URL = 'https://api.octap.biz'
npm run dev -w @octap/admin -- --port 5173 --strictPort
```

**Your own Vite app**: call `/v1/...` (not `https://api.octap.biz/v1/...`), keep `credentials: 'include'` and the `x-octap-console: 1` header, and add the proxy:

```ts
// vite.config.ts
export default defineConfig({
  server: {
    port: 4000,
    proxy: {
      '/v1': { target: 'https://api.octap.biz', changeOrigin: true },
      '/health': { target: 'https://api.octap.biz', changeOrigin: true },
    },
  },
});
```

Before the first run:

- **`.env.local`** in the app's folder holds `VITE_GOOGLE_CLIENT_ID`. Copy `.env.example`. Never commit it.
- **Leave `VITE_CORE_API_URL` empty.** When it's set, the app calls Core directly and skips the proxy, so the error comes back.
- **The port must be allowed for Google sign-in.** The Google OAuth client lists the authorized JavaScript origins. `5173` and `5100` are there; a new port, such as `4000`, has to be added in Google Cloud Console first, or Google sign-in fails before Core sees anything.
- **Use Chrome or Firefox, not Safari.** Behind its load balancer, staging sees HTTPS and marks the cookie `Secure`. Chrome and Firefox keep a `Secure` cookie on `http://localhost`; Safari drops it, so a reload signs you out there.

## Fix 2: drop `credentials: 'include'` (no console session)

If the app only uses an API key or a bearer token, or only calls public routes like `/health`, it doesn't need cookies:

```js
// before
fetch('https://api.octap.biz/health', { credentials: 'include' });

// after: the default sends no cookies to another origin
fetch('https://api.octap.biz/health');
```

Look for the same setting in a shared client too: an axios instance with `withCredentials: true`, or a `fetch` wrapper that adds `credentials: 'include'` to every call.

If the app does sign in to the console, this makes the calls work, but every reload asks you to sign in again. Use Fix 1 instead.

## Fix 3: run Core locally

Against a Core on your machine, calling it directly with cookies works, because `localhost:4000` and `localhost:3000` are the **same site** (a site ignores the port).

1. Start Core, from `octap-core`:

   ```sh
   docker compose up -d postgres redis   # Postgres on 5433
   npm run db:migrate
   npm run start:api                     # http://localhost:3000
   ```

2. In `octap-core/.env`, set the Google client (`CONSOLE_GOOGLE_CLIENT_ID`, the same one the Web apps use) and add the app's origin, then restart Core:

   ```
   CONSOLE_ORIGINS=http://localhost:4000,http://localhost:5173
   ```

3. In the app, call `http://localhost:3000/v1/...` with `credentials: 'include'` and the `x-octap-console: 1` header.

Over plain `http://localhost`, Core doesn't mark the cookie `Secure`, so the browser keeps it. Our Web apps need none of this: their proxy already defaults to `http://127.0.0.1:3000`.

The local database starts empty: you aren't a System Admin or a member of any organization until you create one or run Core's bootstrap-admin script.

## Troubleshooting

| You see                                                                  | Cause and fix                                                                                      |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------- |
| `must not be the wildcard '*' when the request's credentials mode is 'include'` | A cookie call straight to `api.octap.biz`. Use the proxy (Fix 1) or drop `'include'` (Fix 2)       |
| Works, but every reload goes back to sign-in                             | The cookie isn't kept: the app calls another site directly. Use the proxy (Fix 1)                  |
| Calls work, then 401 on `/v1/console/...`                                | The session ended (2 hours idle, 7 days at most) or you signed out. Sign in again                  |
| 403 on a cookie call                                                     | The `x-octap-console: 1` header is missing. Core refuses cookie calls without it                   |
| Google: `The given origin is not allowed for the given client ID`        | The port isn't an authorized JavaScript origin of the Google OAuth client. Add it, or use 5173      |
| The proxy answers 404 or `ECONNREFUSED`                                  | `CORE_API_URL` is unset (it defaults to a local Core on port 3000) or Core isn't running            |
