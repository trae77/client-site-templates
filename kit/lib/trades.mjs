// Six-trade page library -> trade-specific service hub + city pages for the client site kit.
// Source of truth: /workspace/ops/trade-page-library (override with TTA_TRADE_LIBRARY). The library is
// read at build time and never copied into this public repo. Only the trade copy (H1, lead, process
// steps, FAQ, contact intro, schema type) is reused; editor notes, token slots, forms that do not send
// and anything the copy check would flag as an unsupplied claim are dropped. The owner's own services
// (intake services-list) always replace the library's default service list.
import fs from 'node:fs';
import path from 'node:path';
import { DEV_TEXT, AI_FILLER, CLAIMS } from '../gates/copy-check.mjs';

export const LIBRARY_DIR = process.env.TTA_TRADE_LIBRARY || '/workspace/ops/trade-page-library';

// Library trade id -> aliases (kept in step with tools/mockup.mjs --list) and the mockup template id.
export const TRADES = {
  roofing: { mockup: 'roofing', es: 'techos', aliases: ['roofing', 'roofer', 'roofers', 'roof', 'roof-repair', 'gutters', 'metal-roofing', 'roofing-contractor'] },
  handyman: { mockup: 'handyman', es: 'reparaciones del hogar', aliases: ['handyman', 'handy-man', 'home-repair', 'home-repairs', 'repair', 'repairs', 'home-improvement', 'carpentry', 'drywall', 'handyman-service'] },
  fence: { mockup: 'fencing', es: 'cercas', aliases: ['fence', 'fencing', 'fences', 'fence-company', 'fence-contractor', 'fence-installation'] },
  landscaping: { mockup: 'landscaping', es: 'jardinería', aliases: ['landscaping', 'landscape', 'landscaper', 'lawn', 'lawn-care', 'lawncare', 'lawn-service', 'mowing', 'yard', 'yard-care', 'landscape-designer'] },
  painting: { mockup: 'painting', es: 'pintura', aliases: ['painting', 'painter', 'painters', 'house-painting', 'house-painter', 'interior-painting', 'exterior-painting', 'painting-contractor'] },
  concrete: { mockup: 'concrete', es: 'concreto', aliases: ['concrete', 'concrete-contractor', 'concrete-work', 'flatwork', 'stamped-concrete'] },
};
export const TRADE_IDS = Object.keys(TRADES);

export function resolveTrade(value) {
  const v = String(value || '').toLowerCase().trim().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!v) return null;
  for (const [id, t] of Object.entries(TRADES)) if (t.aliases.includes(v)) return id;
  return null;
}

const strip = (s) => String(s).replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim();
const text = (s) => strip(String(s).replace(/<[^>]+>/g, ''));
const section = (html, id) => (html.match(new RegExp(`<section id="${id}">([\\s\\S]*?)<\\/section>`)) || [])[1] || '';
const first = (html, re) => { const m = html.match(re); return m ? strip(m[1]) : ''; };
const faqOf = (html) => [...section(html, 'faq').matchAll(/<summary>([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map((m) => ({ q: text(m[1]), a: text(m[2]) }));

// Parse one trade's service-page.html and city-page.html into reusable copy (tokens still in place).
export function loadTrade(id, dir = LIBRARY_DIR) {
  if (!TRADES[id]) throw new Error(`unknown library trade "${id}"`);
  const files = { hub: path.join(dir, id, 'service-page.html'), city: path.join(dir, id, 'city-page.html') };
  for (const f of Object.values(files)) if (!fs.existsSync(f)) throw new Error(`trade page library file missing: ${f}`);
  const hub = fs.readFileSync(files.hub, 'utf8');
  const city = fs.readFileSync(files.city, 'utf8');
  const ld = [...hub.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const how = section(hub, 'how-we-work');
  const contact = section(hub, 'contact');
  const cContact = section(city, 'contact');
  return {
    id,
    schemaType: first(ld[0] || '', /"@type":\s*"([^"]+)"/),
    serviceName: first(ld[1] || '', /"name":\s*"([^"]+)"/),
    label: text(first(hub, /<li aria-current="page">([\s\S]*?)<\/li>/)),
    hub: {
      h1: text(first(hub, /<h1>([\s\S]*?)<\/h1>/)),
      lead: text(first(hub, /<p class="lead">([\s\S]*?)<\/p>/)),
      process: { h2: text(first(how, /<h2>([\s\S]*?)<\/h2>/)), intro: text(first(how, /<p>([\s\S]*?)<\/p>/)), steps: [...how.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => text(m[1])) },
      faq: faqOf(hub),
      contactH2: text(first(contact, /<h2>([\s\S]*?)<\/h2>/)),
      contactIntro: text(first(contact, /<p>([\s\S]*?)(?:You can also call|<\/p>)/)),
    },
    city: {
      h1: text(first(city, /<h1>([\s\S]*?)<\/h1>/)),
      lead: text(first(city, /<p class="lead">([\s\S]*?)<\/p>/)),
      localH2: text(first(section(city, 'local-context'), /<h2>([\s\S]*?)<\/h2>/)),
      servicesH2: text(first(section(city, 'services-in-city'), /<h2>([\s\S]*?)<\/h2>/)),
      servicesBlurb: text(first(section(city, 'services-in-city'), /<p>([\s\S]*?)<\/p>/)),
      proofH2: text(first(section(city, 'local-proof'), /<h2>([\s\S]*?)<\/h2>/)),
      faq: faqOf(city),
      contactH2: text(first(cContact, /<h2>([\s\S]*?)<\/h2>/)),
      contactIntro: text(first(cContact, /<p>([\s\S]*?)(?:You can also call|<\/p>)/)),
    },
  };
}

// Words that mark library text as an editor note rather than customer copy.
const EDITOR_NOTE = /\b(template|token|this slot|do not publish|delete (this|the)|replace the|owner confirms)\b/i;
// True when a filled library line is safe to publish without the owner supplying it.
export function libraryLineOk(s) {
  return Boolean(s) && !/\{\{|\}\}/.test(s) && !EDITOR_NOTE.test(s) && !DEV_TEXT.test(s) && !AI_FILLER.test(s) && !CLAIMS.test(s) && !/\$\s?\d/.test(s);
}

export function wordCount(s) { return (String(s).match(/[A-Za-zÀ-ÿ0-9'’-]+/g) || []).length; }

// Fill {{TOKENS}} that come straight from intake facts. Returns '' if any token is left.
export function fillTokens(s, v) {
  let out = String(s);
  if (!v.STATE) out = out.replace(/,? \{\{STATE\}\}/g, '');
  if (/^[AEIOU]/i.test(v.CITY || '')) out = out.replace(/\b([Aa]) \{\{CITY\}\}/g, '$1n {{CITY}}');
  out = out.replace(/\{\{([A-Z_0-9]+)\}\}/g, (m, k) => (v[k] !== undefined && v[k] !== '' ? v[k] : m));
  return /\{\{|\}\}/.test(out) ? '' : out;
}
