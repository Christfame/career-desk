# Career Desk

A personal, one-stop career management desk for a multi-skilled digital
generalist — modelled on the "Homa Career Desk" idea, built around six skill
areas:

- **Website design** (WordPress / Webflow / Shopify / UI-UX)
- **Social media marketing**
- **Automation** (Zapier / Make / n8n / CRM & workflow automation)
- **AI agents** (chatbots, agentic workflows, prompt engineering)
- **AI video** (AI video, editing, motion design)
- **Book editing** (developmental / copy editing, proofreading)

It targets **remote / global roles in well-paying countries** and includes:

- **Dashboard** — waiting / applied / interviewing / offers, best untouched matches
- **Find jobs** — search + filters (skill, worldwide vs high-pay markets,
  minimum listed pay), transparent match score, Save and Apply actions
- **My applications** — tracker with statuses and next actions
- **My profile** — optional, editable fields (add the portfolio link whenever
  the website is ready)
- **Interviews** — likely questions and talking angles per saved role
- **Reports** — application funnel and feed breakdowns

## How the daily refresh works

Job postings are **not a frozen snapshot**. Every morning, Muse runs the
refresh and pushes the updated feed to this repo; GitHub Pages then
redeploys the site from the `main` branch automatically:

1. `scripts/fetch-jobs.mjs` pulls real remote listings from the public
   [Himalayas](https://himalayas.app), [Remote OK](https://remoteok.com) and
   [Jobicy](https://jobicy.com) APIs.
2. Listings are categorised into the six skills, deduped, and scored
   (category fit + worldwide/high-pay eligibility + listed pay + recency).
3. The result is written to `data/jobs.json` and committed to the repo,
   which triggers a fresh GitHub Pages deployment.

Only data the sources actually provide is shown: pay appears only when a
posting states it, and location/eligibility is displayed as the source
states it. No listings are invented, and **nothing is auto-submitted** —
Apply opens the original posting so applications are always sent by hand.

## Your data stays in your browser

The application tracker and profile are stored in `localStorage` in the
browser you use. They are never uploaded to GitHub or anywhere else — which
also means they don't sync between devices, and clearing browser data
clears them.

## Enabling GitHub Pages (one-time)

If the site isn't live after the first push:

1. Open the repo on GitHub → **Settings** → **Pages**.
2. Under **Build and deployment → Source**, choose
   **Deploy from a branch**.
3. Choose branch **`main`** and folder **`/ (root)`**, then **Save**.

The site will be published at `https://christfame.github.io/career-desk/`.

## Running locally

No dependencies — just Node 18+ for the fetch script and any static server:

```bash
# Refresh the listings
node scripts/fetch-jobs.mjs

# Serve the site (fetch of data/jobs.json needs http, not file://)
npx serve .
# or: python3 -m http.server 8000
```

Then open the printed local URL.
