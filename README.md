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
- **✨ AI Apply Assistant** — per job, drafts an application message and a
  **full tailored CV** (from your uploaded CV + profile, reordered for the
  posting) plus interview prep, with copy buttons, CV download (.txt),
  print/save-as-PDF and an "application pack" checklist. Message/CV
  templates support `{placeholders}` (`{full_name}`, `{company}`,
  `{job_title}`, `{portfolio}`…) that are filled automatically, with any
  unfilled ones flagged. It drafts for your review; it never submits
  anything, and it cannot fill forms on other companies' sites (browsers
  block that) — you upload/paste the pack yourself.
- **My applications** — tracker with statuses and next actions
- **My profile** — name, headline, location (Nigeria), skills, experience
  summary and portfolio link; feeds the AI Apply Assistant
- **CV upload + AI CV Analyzer** — upload a CV (PDF/DOCX/TXT, parsed in the
  browser with PDF.js/mammoth from pinned CDNs, or paste the text). The
  analyzer scores it, detects skills, flags gaps (summary, contact,
  portfolio link, quantified results…) and recommends Nigeria-eligible jobs
  ranked by CV-skill overlap; one click adds detected skills to your niche.
  Analysis is dictionary/keyword-based on this static page, not a live LLM,
  and suggested CV additions are marked "[keep only if true]".
- **Profile picture** — images only (PNG/JPG/JPEG/WebP/GIF, ≤5MB, other
  files rejected), resized in the browser to a small avatar shown in the
  sidebar/profile.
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

## Your data: guest mode vs team accounts

In **guest mode**, the application tracker, profile and custom search
terms are stored in `localStorage` in the browser you use — never
uploaded, but also not synced between devices. In the **team version**
(below), a logged-in member's profile, niche and tracker are stored in
the owner's Supabase project, protected by Row Level Security so each
member only sees their own data, and they follow the member across
devices.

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

## Team version — accounts for your team (Supabase)

Career Desk can run as a **team tool**: you share one link, each team
member signs up with their own email (Gmail works) + password, enters
their own **niche** (what they can do), and then gets job matches,
an AI Apply Assistant and an application tracker personalised to them.
Each member only ever sees their own profile and applications.

Accounts and per-user data live in a free [Supabase](https://supabase.com)
project that **you** own. Until it's connected, the site runs in guest
mode exactly as before (banner: "Team accounts not connected yet").

### Owner setup (one-time, ~5 minutes)

1. Create a free account at [supabase.com](https://supabase.com) and a new
   project (any name/region; save the database password it asks for).
2. In the project, open **SQL Editor → New query**, paste the whole of
   [`supabase-setup.sql`](supabase-setup.sql), and click **Run**. This
   creates the `profiles` and `applications` tables with Row Level
   Security, so every member can only access their own rows.
   **Existing projects** (set up before CV upload existed) must also run
   [`supabase-cv-setup.sql`](supabase-cv-setup.sql) once — it adds the
   `cv_text`, `cv_filename`, `cv_updated_at` and `avatar_data` columns to
   `profiles` (idempotent; RLS already covers them). Until it's run, the
   site still saves profiles but warns that CV/picture can't sync.
3. Open **Project Settings → API** and copy the **Project URL** and the
   **anon public** key into [`config.js`](config.js) (replace the two
   `PASTE_…` placeholders), then commit/push. The anon key is public by
   design and safe in this public repo — **never** put the
   `service_role` key in `config.js` or anywhere in the repo.
4. Open **Authentication → Sign In / Providers** and make sure **Email**
   is enabled (it is by default). Decide whether new members must confirm
   their email before logging in ("Confirm email" toggle).
5. Open **Authentication → URL Configuration**: set **Site URL** to
   `https://christfame.github.io/career-desk/` and add the same URL under
   **Redirect URLs** (needed for email confirmation, password reset and
   Google sign-in to return to the site).
6. Optional — **Continue with Google**: under Authentication → Sign In /
   Providers, enable **Google** and paste a Google OAuth Client ID/secret
   (created in Google Cloud Console, with the Supabase callback URL shown
   on that page as an authorised redirect URI). Until this is done, the
   Google button shows a friendly "not switched on yet" message and
   email + password works regardless.
7. Share the site link with your team. Each person clicks **Create
   account**, signs up, answers "What can you do? Add your niche", and
   their dashboard immediately defaults to jobs matched to their niche
   (Nigeria-eligible foreign remote roles first, US-only hidden).
   Anyone who used the site as a guest on the same device is offered a
   one-click import of their guest tracker/profile into their account.

### How matching works per member

The daily job feed (`data/jobs.json`) is shared; personalisation happens
in the browser. Jobs are scored against the member's niche terms and
skill categories on top of the existing Nigeria-eligibility scoring, and
Find jobs gains a "🎯 Matched to my niche" filter (the default once a
niche is set). The AI Apply Assistant drafts from the logged-in member's
own profile. Tracker and profile read/write Supabase when logged in and
fall back to `localStorage` in guest mode.

### Free-tier notes (honest limits)

Supabase's free tier is generous for a small team (database, auth users
and API requests included), with two things to know: free projects can
be **paused after a period of inactivity** (roughly a week without API
traffic — regular team use avoids this, and a paused project can be
restored from the dashboard), and built-in auth emails (confirmation /
password reset) are rate-limited and sent from a shared Supabase address
unless you configure your own SMTP. If the team grows or you need
guaranteed uptime, the paid tier removes the pausing.
