# Career Desk

A personal, one-stop career management desk for a multi-skilled digital
generalist applying **from Nigeria** — modelled on the "Homa Career Desk"
idea, built around seven skill areas:

- **Website design** (WordPress / Webflow / Shopify / UI-UX)
- **Social media marketing**
- **Automation** (Zapier / Make / n8n / CRM & workflow automation)
- **AI agents** (chatbots, agentic workflows, prompt engineering)
- **AI video** (AI video, editing, motion design)
- **Book editing** (developmental / copy editing, proofreading)
- **Procurement & admin** (procurement/purchasing assistant, virtual &
  operations assistant)

It targets **remote roles a Nigeria-based applicant can actually take** and
includes:

- **Dashboard** — waiting / applied / interviewing / offers, best untouched
  Nigeria-eligible matches
- **Find jobs** — search + filters (skill, eligibility from Nigeria, minimum
  listed pay), an eligibility badge on every job (🌍 Worldwide / 🇳🇬 Open to
  Nigeria-Africa / EMEA / 🇺🇸 US only / specific countries / not stated), and
  US-only roles hidden by default. Transparent match score that boosts
  Nigeria-eligible roles and penalises US-only ones.
- **Add a skill or job title** — type any term (e.g. "procurement assistant")
  to instantly search the current feed; terms persist as removable chips.
  New terms can be copied into a message to Muse to add to the daily feed.
- **✨ AI Apply Assistant** — per job, drafts a tailored cover pitch, CV
  headline + bullets and interview prep from your profile and the posting's
  keywords, with copy buttons and a pre-submit checklist. It drafts for your
  review; it never submits anything.
- **My applications** — tracker with statuses and next actions
- **My profile** — name, headline, location (Nigeria), skills, experience
  summary and portfolio link; feeds the AI Apply Assistant
- **Interviews** — likely questions and talking angles per saved role
- **Reports** — application funnel, feed by skill/source/eligibility

## How the daily refresh works

Job postings are **not a frozen snapshot**. Every morning, Muse runs the
refresh and pushes the updated feed to this repo; GitHub Pages then
redeploys the site from the `main` branch automatically:

1. `scripts/fetch-jobs.mjs` pulls real remote listings from the public
   [Himalayas](https://himalayas.app), [Remote OK](https://remoteok.com),
   [Jobicy](https://jobicy.com) (including its anywhere/EMEA/Europe geo
   feeds), [Remotive](https://remotive.com) and
   [We Work Remotely](https://weworkremotely.com) RSS feeds (whose region
   field states "Anywhere in the World" / "USA Only" / "EMEA Only").
2. Listings are categorised into the seven skills, deduped, classified by
   eligibility from Nigeria (worldwide / Africa / EMEA / US-only /
   other-specific / unspecified — only from what each source states; bare
   "Remote" is "not stated", never assumed worldwide), and scored
   (category fit + Nigeria-eligibility + listed pay + recency).
3. The result is written to `data/jobs.json` and committed to the repo,
   which triggers a fresh GitHub Pages deployment.

Only data the sources actually provide is shown: pay appears only when a
posting states it, and eligibility is classified from the source's stated
location/region (EMEA and "not stated" roles still need a check on the
posting — EMEA does not always include Nigeria). No listings are invented,
and **nothing is auto-submitted** — the AI Apply Assistant drafts, and
applications are always reviewed and sent by hand on the original posting.

## Your data stays in your browser

The application tracker, profile and custom search terms are stored in
`localStorage` in the browser you use. They are never uploaded to GitHub or anywhere else — which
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
