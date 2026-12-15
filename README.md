# Alpine Ascents

Educational mountaineering website — 11 pages, live weather, news, field tools, gallery and an **AI Mountain Assistant** (OpenRouter), with working contact/membership forms.

```
public/        the website (only this folder is served)
lib/           shared server logic: AI chat, news feed, forms, rate limiting
netlify/functions/   Netlify adapters      api/   Vercel adapters      server.js   Express (local / any Node host)
tests/         `npm test` — 16 unit + adapter tests
```

## Run locally

```bash
npm install
cp .env.example .env        # add OPENROUTER_API_KEY
npm run dev                 # http://localhost:3000
npm test
```

Without a key the site still works: the assistant answers from its built-in knowledge base and labels itself **LOCAL KNOWLEDGE MODE**.

## Deploy to Netlify (current live host)

1. Push this folder to GitHub/GitLab and import it in Netlify. `netlify.toml` already sets publish dir `public`, the functions folder and security headers.
2. **Site settings → Environment variables**: add `OPENROUTER_API_KEY` (and the optional ones below).
3. Deploy. Check `https://YOUR-SITE/api/health` → `"configured": true`.

> The previous version used an Express server, which Netlify does **not** run — that is why the AI never connected on the live site. The same logic now runs as Netlify Functions at `/api/chat`, `/api/news`, `/api/contact`, `/api/health`.

## Deploy to Vercel

Import the repo. `vercel.json` publishes `public/` and serves `/api/*` from the `api/` folder. Add the same environment variables.

## Any Node host (Render, Railway, VPS)

`npm install && npm start` — Express serves `public/` and the API.

## Environment variables

| Name | Needed | Purpose |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | for AI | Server-side only. Never put it in `public/`. |
| `OPENROUTER_MODEL` | no | Default `openai/gpt-4o-mini`. |
| `OPENROUTER_FALLBACK_MODEL` | no | Tried automatically if the main model fails. |
| `CONTACT_WEBHOOK_URL` **or** `RESEND_API_KEY` + `CONTACT_TO_EMAIL` | for forms | Where contact/membership messages are delivered. If neither is set the form tells the visitor plainly that nothing was sent. |
| `CONTACT_FROM_EMAIL`, `SITE_NAME`, `SITE_URL` | no | Branding / sender. |

## How the assistant works

`public/js/assistant.js` → `POST /api/chat` with the last 10 messages → `lib/core.js` adds the system prompt, calls OpenRouter (20 s timeout) → `{ answer }`.

- Real conversation memory, persisted per browser tab across pages.
- Answers render safely (bold / lists) — model output is never inserted as HTML.
- Honest status badge from `/api/health`: `AI ONLINE`, `LOCAL KNOWLEDGE MODE`, `AI BUSY · LOCAL ANSWERS`.
- On failure: built-in answer + clear note + **Try AI again** button; rate limit (30 / 15 min per IP) is explained.
- Hardened prompt (scope, safety boundaries, injection resistance); input length/role validation; no key ever returned to the browser.

## Notes

- Rate limiting on Netlify/Vercel is per warm function instance (best effort). For hard limits add an edge/WAF rule or a shared store.
- Hero/gallery video and photos hotlink Pexels/Unsplash; swap in your own files for full control.
- The contact page shows a personal email and phone number publicly — consider a role address.
