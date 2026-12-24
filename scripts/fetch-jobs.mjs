#!/usr/bin/env node
/**
 * Career Desk — daily job refresh.
 *
 * Pulls real remote listings from three public APIs (Himalayas, Remote OK,
 * Jobicy), keeps the ones that match the six skill categories, and writes
 * data/jobs.json. No dependencies; needs Node 18+ (global fetch).
 *
 * Only fields the sources actually provide are kept: pay appears only when a
 * posting states it, and location/eligibility is shown as the source states
 * it. A source failing does not kill the run; the script exits non-zero only
 * if every source fails or zero matching jobs are found.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'data', 'jobs.json');
const UA = 'CareerDesk/1.0 (+https://github.com/Christfame/career-desk)';

/* ------------------------------------------------------------------ */
/* Categories                                                          */
/* ------------------------------------------------------------------ */
// Order matters: more specific categories win ties (e.g. "AI video editor"
// is AI video, not book editing; "AI automation" is AI agents).
const CATEGORIES = [
  {
    id: 'ai-video',
    label: 'AI Video',
    keywords: [
      'ai video', 'video editor', 'video editing', 'video producer',
      'video creator', 'video content', 'motion designer', 'motion graphics',
      'videographer', 'youtube editor', 'short-form video', 'short form video',
      'reels editor', 'tiktok editor', 'video production', 'animator',
      'animation designer',
    ],
  },
  {
    id: 'ai-agents',
    label: 'AI Agents',
    keywords: [
      'ai agent', 'agentic', 'ai automation', 'chatbot', 'conversational ai',
      'prompt engineer', 'llm', 'generative ai', 'genai', 'ai solutions',
      'ai consultant', 'ai engineer', 'ai developer', 'ai specialist',
      'ai implementation', 'voice ai', 'ai workflow',
    ],
  },
  {
    id: 'book-editing',
    label: 'Book Editing',
    keywords: [
      'book editor', 'copy editor', 'copyeditor', 'proofreader', 'proofreading',
      'developmental editor', 'manuscript', 'publishing editor',
      'editorial assistant', 'managing editor', 'content editor',
      'ghostwriter', 'book editing', 'literary editor', 'editor', 'proofread',
    ],
  },
  {
    id: 'website-design',
    label: 'Website Design',
    keywords: [
      'web designer', 'website designer', 'web design', 'website design',
      'wordpress', 'webflow', 'shopify designer', 'landing page designer',
      'ui designer', 'ux designer', 'ui/ux', 'ux/ui', 'product designer',
      'visual designer', 'graphic designer', 'brand designer', 'digital designer',
      'multimedia designer', 'presentation designer', 'creative designer',
      'design lead', 'head of design', 'logo designer', 'web developer',
      'wordpress developer', 'shopify developer', 'designer',
      'frontend designer', 'front-end designer',
    ],
  },
  {
    id: 'social-media-marketing',
    label: 'Social Media Marketing',
    keywords: [
      'social media', 'community manager', 'content marketing',
      'digital marketing', 'growth marketing', 'marketing manager',
      'content strategist', 'influencer marketing',
      'seo specialist', 'email marketing', 'brand marketing',
      'content creator', 'social media manager', 'social media specialist',
      'marketing manager', 'marketing specialist', 'marketing lead',
    ],
  },
  {
    id: 'automation',
    label: 'Automation',
    keywords: [
      'automation specialist', 'workflow automation', 'marketing automation',
      'process automation', 'operations automation', 'crm automation',
      'zapier', 'n8n', 'make.com', 'integromat', 'rpa', 'automation engineer',
      'automation consultant', 'systems automation', 'business automation',
      'revenue operations', 'revops', 'automation', 'workflow specialist',
      'integrations specialist', 'crm specialist', 'operations specialist',
    ],
  },
];

/** Countries/regions treated as high-pay markets for filtering/scoring. */
const HIGH_PAY = [
  'united states', 'usa', 'u.s.', 'united kingdom', 'uk', 'canada',
  'germany', 'netherlands', 'france', 'ireland', 'switzerland', 'australia',
  'new zealand', 'singapore', 'united arab emirates', 'uae', 'saudi arabia',
  'qatar', 'norway', 'sweden', 'denmark', 'finland', 'belgium', 'austria',
  'luxembourg', 'iceland', 'japan', 'south korea', 'israel', 'spain',
  'italy', 'portugal', 'europe', 'emea', 'north america',
];
const WORLDWIDE = [
  'worldwide', 'anywhere', 'global', 'remote', 'work from anywhere',
  'fully remote', '',
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */
const stripHtml = (s = '') =>
  String(s)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0?39;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();

const excerpt = (s, n = 260) => {
  const t = stripHtml(s);
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

const norm = (s = '') => String(s).toLowerCase().replace(/[-_/]+/g, ' ');

/**
 * Score a listing against the categories. Title/tag hits count most;
 * a description-only hit needs to be a strong phrase to qualify, so generic
 * postings that merely mention e.g. "social media" once don't flood in.
 * Returns { category, relevance, matched } or null.
 */
const EXCLUDE_TITLE = [
  'sales', 'account executive', 'account manager', 'business development',
  'product manager', 'machine learning', 'data scientist', 'test automation',
  'qa automation', 'robotics', 'full stack', 'full-stack', 'software engineer',
  'customer success', 'recruiter', 'human resources', 'fashion designer',
  'interior designer', 'industrial designer', 'game designer', 'news editor',
];

function categorize({ title, tags = [], description = '' }) {
  const t = norm(title);
  if (EXCLUDE_TITLE.some((x) => t.includes(norm(x))) && !t.includes('ai agent')) return null;
  const tagText = norm(tags.join(' '));
  const d = norm(stripHtml(description)).slice(0, 4000);
  let best = null;
  for (const cat of CATEGORIES) {
    let score = 0;
    const matched = [];
    for (const kw of cat.keywords) {
      const k = norm(kw);
      if (t.includes(k)) { score += 40; matched.push(kw); }
      else if (tagText.includes(k)) { score += 25; matched.push(kw); }
      else if (k.includes(' ') && d.includes(k)) { score += 8; matched.push(kw); }
    }
    if (score >= 33 && (!best || score > best.relevance)) {
      best = { category: cat.id, categoryLabel: cat.label, relevance: score, matched };
    }
  }
  return best;
}

function classifyEligibility(locationLabel) {
  const l = norm(locationLabel);
  if (WORLDWIDE.some((w) => l === w || l.startsWith('worldwide') || l.includes('anywhere') || l.includes('work from anywhere'))) {
    return 'worldwide';
  }
  if (HIGH_PAY.some((c) => l.includes(c))) return 'high-pay';
  // Bare "Remote" with a qualifier we don't recognise: keep as stated.
  return l.includes('remote') && l.length <= 12 ? 'worldwide' : 'other';
}

/** Annualised USD figure for the min-pay filter; null when not stated in USD. */
function annualUsd(min, max, currency, period) {
  const v = min || max;
  if (!v || (currency && currency.toUpperCase() !== 'USD')) return null;
  const p = norm(period || 'annual');
  const mult = p.includes('hour') ? 2080
    : p.includes('month') ? 12
    : p.includes('week') ? 52
    : p.includes('day') ? 260
    : 1; // annual / yearly / unknown-but-stated
  return Math.round(v * mult);
}

function matchScore(job, relevance) {
  const reasons = [`Matches ${job.categoryLabel}`];
  let score = 45 + Math.min(20, Math.round(relevance / 4)); // 45–65 from relevance
  if (job.eligibility === 'worldwide') { score += 12; reasons.push('Open worldwide'); }
  else if (job.eligibility === 'high-pay') { score += 10; reasons.push('High-pay market'); }
  if (job.payAnnualUsd) {
    score += job.payAnnualUsd >= 100000 ? 10 : job.payAnnualUsd >= 60000 ? 7 : 4;
    reasons.push('Pay listed');
  }
  const ageDays = job.postedAt ? (Date.now() - Date.parse(job.postedAt)) / 864e5 : 99;
  if (ageDays <= 3) { score += 6; reasons.push('Posted in last 3 days'); }
  else if (ageDays <= 7) { score += 3; reasons.push('Posted this week'); }
  return { score: Math.min(98, score), reasons };
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': UA, Accept: 'application/json' },
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return res.json();
}

function finish(raw, cat) {
  const job = { ...raw, category: cat.category, categoryLabel: cat.categoryLabel };
  job.eligibility = classifyEligibility(job.locationLabel);
  job.payAnnualUsd = annualUsd(job.payMin, job.payMax, job.payCurrency, job.payPeriod);
  const { score, reasons } = matchScore(job, cat.relevance);
  job.matchScore = score;
  job.matchReasons = reasons;
  if (!job.payMin && !job.payMax) {
    delete job.payMin; delete job.payMax; delete job.payCurrency; delete job.payPeriod;
  }
  return job;
}

/* ------------------------------------------------------------------ */
/* Sources                                                             */
/* ------------------------------------------------------------------ */
async function fromRemoteOk() {
  const data = await fetchJson('https://remoteok.com/api');
  const rows = Array.isArray(data) ? data.filter((r) => r && r.position) : [];
  const jobs = [];
  for (const r of rows) {
    const cat = categorize({ title: r.position, tags: r.tags || [], description: r.description });
    if (!cat) continue;
    jobs.push(finish({
      id: `remoteok:${r.id || r.slug}`,
      title: r.position,
      company: r.company || 'Unknown company',
      source: 'Remote OK',
      url: r.url || r.apply_url,
      applyUrl: r.apply_url || r.url,
      locationLabel: r.location || 'Remote',
      type: '',
      postedAt: r.date || (r.epoch ? new Date(r.epoch * 1000).toISOString() : null),
      excerpt: excerpt(r.description),
      tags: (r.tags || []).slice(0, 6),
      payMin: r.salary_min || null,
      payMax: r.salary_max || null,
      payCurrency: r.salary_min || r.salary_max ? 'USD' : null,
      payPeriod: r.salary_min || r.salary_max ? 'annual' : null,
    }, cat));
  }
  return jobs;
}

const JOBICY_QUERIES = [
  '"web designer"', 'wordpress,webflow', '"social media manager"',
  '"community manager"', '"digital marketing"', '"content marketing"',
  'zapier,n8n,"workflow automation"', '"marketing automation"',
  '"ai agent",chatbot,"prompt engineer"', '"ai video"', '"video editor"',
  '"motion designer"', '"youtube editor"', '"copy editor"', 'proofreader',
  '"book editor"', '"developmental editor"', 'ghostwriter',
  '"content editor"', '"ux designer","ui designer"',
];

async function fromJobicy() {
  const seen = new Map();
  for (const q of JOBICY_QUERIES) {
    const url = `https://jobicy.com/api/jobs?count=50&tag=${encodeURIComponent(q)}`;
    let data;
    try { data = await fetchJson(url); } catch (e) {
      console.warn(`  jobicy query ${q} failed: ${e.message}`);
      continue;
    }
    for (const r of data.jobs || []) {
      if (seen.has(r.id)) continue;
      seen.set(r.id, r);
    }
  }
  const jobs = [];
  for (const r of seen.values()) {
    const cat = categorize({
      title: r.jobTitle,
      tags: [...(r.jobIndustry || []), ...(r.jobType || [])],
      description: r.jobDescription || r.jobExcerpt,
    });
    if (!cat) continue;
    jobs.push(finish({
      id: `jobicy:${r.id}`,
      title: r.jobTitle,
      company: r.companyName || 'Unknown company',
      source: 'Jobicy',
      url: r.url,
      applyUrl: r.url,
      locationLabel: r.jobGeo || 'Remote',
      type: (r.jobType || []).join(', '),
      postedAt: r.pubDate || null,
      excerpt: excerpt(r.jobExcerpt || r.jobDescription),
      tags: (r.jobIndustry || []).slice(0, 4),
      payMin: r.salaryMin || null,
      payMax: r.salaryMax || null,
      payCurrency: r.salaryCurrency || null,
      payPeriod: r.salaryPeriod || null,
    }, cat));
  }
  return jobs;
}

async function fromHimalayas(pages = 40) {
  const jobs = [];
  let cursor = null;
  for (let page = 0; page < pages; page++) {
    const url = 'https://himalayas.app/jobs/api?limit=20' +
      (cursor ? `&cursor=${encodeURIComponent(cursor)}` : '');
    const data = await fetchJson(url);
    const rows = data.jobs || [];
    if (!rows.length) break;
    for (const r of rows) {
      const cat = categorize({
        title: r.title,
        tags: [...(r.categories || []), ...(r.parentCategories || [])],
        description: r.description || r.excerpt,
      });
      if (!cat) continue;
      const locs = r.locationRestrictions || [];
      jobs.push(finish({
        id: `himalayas:${r.guid || r.applicationLink}`,
        title: r.title,
        company: r.companyName || 'Unknown company',
        source: 'Himalayas',
        url: r.applicationLink,
        applyUrl: r.applicationLink,
        locationLabel: locs.length ? locs.join(', ') : 'Worldwide',
        type: r.employmentType || '',
        postedAt: r.pubDate ? new Date(r.pubDate * 1000).toISOString() : null,
        excerpt: excerpt(r.excerpt || r.description),
        tags: (r.parentCategories || []).slice(0, 4),
        payMin: r.minSalary || null,
        payMax: r.maxSalary || null,
        payCurrency: r.currency || null,
        payPeriod: r.salaryPeriod || null,
      }, cat));
    }
    cursor = data.nextCursor;
    if (!cursor) break;
  }
  return jobs;
}

/* ------------------------------------------------------------------ */
/* Main                                                                */
/* ------------------------------------------------------------------ */
const SOURCES = [
  ['Himalayas', fromHimalayas],
  ['Remote OK', fromRemoteOk],
  ['Jobicy', fromJobicy],
];

async function main() {
  const all = [];
  const sourceStatus = {};
  for (const [name, fn] of SOURCES) {
    try {
      const jobs = await fn();
      sourceStatus[name] = { ok: true, matched: jobs.length };
      console.log(`${name}: ${jobs.length} matching jobs`);
      all.push(...jobs);
    } catch (e) {
      sourceStatus[name] = { ok: false, error: e.message };
      console.warn(`${name}: FAILED — ${e.message}`);
    }
  }

  // Dedupe across sources by company + normalised title, keep best score.
  const byKey = new Map();
  for (const job of all) {
    if (!job.url || !job.title) continue;
    const key = `${norm(job.company)}|${norm(job.title)}`;
    const prev = byKey.get(key);
    if (!prev || job.matchScore > prev.matchScore) byKey.set(key, job);
  }
  const sorted = [...byKey.values()]
    .sort((a, b) => b.matchScore - a.matchScore || String(b.postedAt).localeCompare(String(a.postedAt)));
  const perCat = {};
  const jobs = sorted.filter((j) => {
    perCat[j.category] = (perCat[j.category] || 0) + 1;
    return perCat[j.category] <= 40;
  }).slice(0, 400);

  if (!jobs.length) {
    console.error('No matching jobs from any source — leaving existing data untouched.');
    process.exit(1);
  }

  const counts = {};
  for (const j of jobs) counts[j.category] = (counts[j.category] || 0) + 1;

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify({
    generatedAt: new Date().toISOString(),
    sources: sourceStatus,
    counts,
    jobs,
  }, null, 2) + '\n');

  console.log(`Wrote ${jobs.length} jobs to data/jobs.json`);
  for (const c of CATEGORIES) console.log(`  ${c.label}: ${counts[c.id] || 0}`);
}

main().catch((e) => { console.error(e); process.exit(1); });
