// Tests for the six-trade page library (#44) and the free /es/ Spanish pages (#45) in the client site kit.
// Run: npm run test:kit
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { normalizeIntake } from '../kit/lib/intake.mjs';
import { TRADE_IDS, TRADES, resolveTrade, loadTrade, fillTokens, libraryLineOk, wordCount, LIBRARY_DIR } from '../kit/lib/trades.mjs';
import { checkCityPages, CITY_RULES } from '../kit/lib/trade-pages.mjs';
import { ES_PAGES, KIT_SENTENCES, SPANISH_KIT_DIR } from '../kit/lib/spanish.mjs';
import { rebase, addLangSwitch, langSwitch } from '../kit/lib/shell.mjs';
import { checkText } from '../kit/gates/copy-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAMPLE = path.join(ROOT, 'kit/samples/juniper-ridge-painting.intake.json');
const sample = JSON.parse(fs.readFileSync(SAMPLE, 'utf8'));
const LEFTOVER = /\{\{\s*[A-Z_0-9]+\s*\}\}|\[TODO\]|\[[A-ZÁÉÍÓÚÑ ]{3,}\]/;

function build(intake, extraArgs = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kit-tes-'));
  const f = path.join(dir, 'in.json');
  fs.writeFileSync(f, JSON.stringify(intake));
  const r = spawnSync(process.execPath, [path.join(ROOT, 'kit/client-site.mjs'), f, '--out', path.join(dir, 'o'), '--skip-gates', ...extraArgs], { encoding: 'utf8' });
  const site = path.join(dir, 'o/site');
  const read = (p) => fs.readFileSync(path.join(site, p), 'utf8');
  const pages = fs.existsSync(site) ? fs.readdirSync(site, { recursive: true }).filter((x) => x.endsWith('.html')).sort() : [];
  return { r, dir, site, read, pages, cleanup: () => fs.rmSync(dir, { recursive: true, force: true }) };
}
const base = (over = {}) => { const s = { ...sample, ...over }; for (const [k, v] of Object.entries(over)) if (v === undefined) delete s[k]; return s; };
const ldBlocks = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

test('six library trades resolve from trade names and aliases; others fall back cleanly', () => {
  assert.deepEqual(TRADE_IDS, ['roofing', 'handyman', 'fence', 'landscaping', 'painting', 'concrete']);
  for (const [v, id] of [['painting', 'painting'], ['House Painter', 'painting'], ['roofer', 'roofing'], ['Fencing', 'fence'], ['lawn care', 'landscaping'], ['concrete-contractor', 'concrete'], ['handyman', 'handyman']]) assert.equal(resolveTrade(v), id, v);
  for (const v of ['hvac', 'plumbing', '', undefined, 'generic-business']) assert.equal(resolveTrade(v), null, String(v));
  assert.equal(normalizeIntake(base({ trade: 'fencing' })).facts.trade, 'fencing');
  assert.equal(normalizeIntake(base({ trade: 'fence', 'city-pages': undefined })).facts.trade, TRADES.fence.mockup);
  const none = normalizeIntake(base({ trade: undefined, 'city-pages': undefined }));
  assert.deepEqual(none.errors, []);
  assert.equal(none.facts.libraryTrade, null);
  assert.equal(none.facts.trade, 'generic-business');
});

test('every library trade parses: schema type, H1, process steps and FAQ, no leftover tokens once filled', { skip: !fs.existsSync(LIBRARY_DIR) && 'trade page library not on this machine' }, () => {
  const types = { roofing: 'RoofingContractor', painting: 'HousePainter', handyman: 'HomeAndConstructionBusiness', fence: 'HomeAndConstructionBusiness', landscaping: 'HomeAndConstructionBusiness', concrete: 'HomeAndConstructionBusiness' };
  const v = { BUSINESS_NAME: 'Acme', PHONE: '(555) 010-0100', PHONE_TEL: '+15550100100', PRIMARY_CITY: 'Lakewood', STATE: 'CO', TOWNS_SERVED: 'Lakewood and Golden', CITY: 'Golden', BREADCRUMB_SERVICE_NAME: 'x' };
  for (const id of TRADE_IDS) {
    const t = loadTrade(id);
    assert.equal(t.schemaType, types[id], id);
    assert.ok(t.label && t.serviceName && t.hub.h1 && t.city.h1, id);
    assert.ok(t.hub.process.steps.length >= 3, `${id} steps`);
    assert.ok(t.hub.faq.length >= 3 && t.city.faq.length >= 3, `${id} faq`);
    for (const s of [t.hub.h1, t.hub.lead, t.city.h1, t.city.lead, ...t.hub.faq.flatMap((q) => [q.q, q.a])]) assert.doesNotMatch(fillTokens(s, v), /\{\{/, `${id}: ${s}`);
  }
});

test('library copy rules drop editor notes, unsupplied claims and prices', () => {
  assert.equal(libraryLineOk('We look at the roof before we quote.'), true);
  for (const s of ['This template does not invent a warranty.', 'Licensed and insured crews.', 'Repairs from $99.', 'Replace the token with a real job.', 'Call {{PHONE}}', 'We elevate every room.']) assert.equal(libraryLineOk(s), false, s);
  assert.equal(fillTokens('Roofing in {{CITY}}, {{STATE}}', { CITY: 'Parker', STATE: '' }), 'Roofing in Parker');
  assert.equal(fillTokens('Request a {{CITY}} visit', { CITY: 'Arvada' }), 'Request an Arvada visit');
  assert.equal(fillTokens('{{NOT_SUPPLIED}} here', {}), '');
});

test('city pages follow the anti-doorway rules (200/50 words, service area only, unique, capped)', () => {
  const words = (n, w = 'word') => Array.from({ length: n }, (_, i) => `${w}${i}`).join(' ');
  const ok = { city: 'Golden', local: words(CITY_RULES.localWords, 'g'), proof: words(CITY_RULES.proofWords, 'p') };
  assert.deepEqual(checkCityPages([ok], ['Lakewood', 'Golden']).errors, []);
  const e = (list, areas = ['Lakewood', 'Golden', 'Arvada']) => checkCityPages(list, areas).errors.join(' | ');
  assert.match(e([{ ...ok, local: words(50) }]), /at least 200 words/);
  assert.match(e([{ ...ok, proof: words(10) }]), /at least 50 words/);
  assert.match(e([{ ...ok, city: 'Denver' }]), /not in service-area/);
  assert.match(e([ok, { ...ok, city: 'Arvada' }]), /repeated from the Golden page/);
  assert.match(e([{ ...ok, local: `${words(200)} [CITY FACT]` }]), /placeholder/);
  const many = ['A', 'B', 'C', 'D', 'E', 'F'].map((c) => ({ city: c, local: words(200, c), proof: words(50, `${c}p`) }));
  assert.match(e(many, ['A', 'B', 'C', 'D', 'E', 'F']), /at most 5/);
  assert.match(checkCityPages(many.slice(0, 4), ['A', 'B', 'C', 'D']).warnings.join(' '), /at most 3 on a first launch/);
  assert.match(normalizeIntake(base({ trade: 'hvac' })).errors.join(' '), /city-pages need a trade from the page library/);
});

test('sample build: painting hub + 2 city pages + 6 /es/ pages, all noindex, zero leftover tokens', { skip: !fs.existsSync(LIBRARY_DIR) && 'trade page library not on this machine' }, () => {
  const b = build(sample);
  try {
    assert.equal(b.r.status, 0, b.r.stderr + b.r.stdout);
    assert.deepEqual(b.pages, ['es/area-de-servicio/index.html', 'es/contacto/index.html', 'es/index.html', 'es/nosotros/index.html', 'es/preguntas-frecuentes/index.html', 'es/servicios/index.html',
      'index.html', 'painting/arvada/index.html', 'painting/golden/index.html', 'painting/index.html', 'privacy.html']);
    for (const p of b.pages) {
      const h = b.read(p);
      assert.match(h, /<meta name="robots" content="noindex, nofollow">/, p);
      assert.doesNotMatch(h, LEFTOVER, p);
      assert.doesNotMatch(h, /<form|action="#"|placeholder|BORRADOR|template/i, p);
      assert.doesNotMatch(h, /\$(199|399|599|899)\b/, p);
      assert.doesNotMatch(h, /ADA compl/i, p);
      for (const k of ['contact-email', 'contact-phone', 'contact-name', 'legal-name', 'lead-email']) assert.ok(!h.includes(sample[k]), `${k} in ${p}`);
      for (const d of ldBlocks(h)) assert.doesNotMatch(JSON.stringify(d), /aggregateRating|"review"/, p);
      assert.equal((h.match(/<h1[\s>]/g) || []).length, p === 'privacy.html' ? 1 : 1, `one h1 in ${p}`);
    }
    const hub = b.read('painting/index.html');
    assert.match(hub, /<h1 id="hero-title">Interior and exterior painting in Lakewood, CO<\/h1>/);
    for (const s of sample['services-list']) assert.ok(hub.includes(s.split('|')[0].trim()), s);
    const [biz, svc, crumbs, faq] = ldBlocks(hub);
    assert.equal(biz['@type'], 'HousePainter');
    assert.equal(svc['@type'], 'Service');
    assert.deepEqual(svc.hasOfferCatalog.itemListElement.map((o) => o.itemOffered.name), sample['services-list'].map((s) => s.split('|')[0].trim()));
    assert.equal(crumbs['@type'], 'BreadcrumbList');
    const visibleQ = [...hub.matchAll(/<summary>([^<]*)<\/summary>/g)].map((m) => m[1].replace(/&#39;|&amp;/g, (x) => ({ '&#39;': "'", '&amp;': '&' }[x])));
    assert.deepEqual(faq.mainEntity.map((q) => q.name.replace(/'/g, "'")), visibleQ.map((q) => q.replace(/&quot;/g, '"')));
    assert.match(hub, /href="golden\/"|href="\.\.\/painting\/golden\/"/);
    const golden = b.read('painting/golden/index.html');
    assert.match(golden, /<h1 id="hero-title">House painting in Golden, CO<\/h1>/);
    assert.ok(golden.includes(sample['city-pages'][0].proof.slice(0, 60)));
    assert.ok(!golden.includes(sample['city-pages'][1].local.slice(0, 60)), 'Arvada copy must not appear on the Golden page');
    assert.match(golden, /href="\.\.\/arvada\/"/);
    assert.match(b.read('painting/arvada/index.html'), /Request an Arvada painting visit/);
    const home = b.read('index.html');
    assert.match(home, /<a href="painting\/">Painting<\/a>/);
    assert.match(home, /href="painting\/">More about our painting work</);
    const kb = JSON.parse(fs.readFileSync(path.join(b.dir, 'o/kit-build.json'), 'utf8'));
    assert.equal(kb.tradeLibrary.trade, 'painting');
    assert.equal(kb.spanish.humanReviewRequired, true);
    assert.equal(kb.spanish.pages.length, 6);
  } finally { b.cleanup(); }
});

test('/es/ pages: lang="es", reciprocal hreflang en/es/x-default, header language switch, Spanish services', { skip: !fs.existsSync(LIBRARY_DIR) && 'trade page library not on this machine' }, () => {
  const b = build(sample);
  try {
    assert.equal(b.r.status, 0, b.r.stderr);
    const alt = (h) => Object.fromEntries([...h.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]));
    assert.deepEqual(alt(b.read('index.html')), { en: './', es: 'es/', 'x-default': './' });
    assert.deepEqual(alt(b.read('es/index.html')), { en: '../', es: './', 'x-default': '../' });
    assert.deepEqual(alt(b.read('painting/index.html')), { en: './', es: '../es/servicios/', 'x-default': './' });
    assert.deepEqual(alt(b.read('es/servicios/index.html')), { en: '../../painting/', es: './', 'x-default': '../../painting/' });
    assert.deepEqual(alt(b.read('es/contacto/index.html')), {}, 'no hreflang where there is no English equivalent page');
    for (const p of ES_PAGES) {
      const h = b.read(`es/${p.slug}index.html`);
      assert.match(h, /<html lang="es">/, p.slug);
      assert.match(h, /<a class="lang-switch" href="[^"]*" hreflang="en" lang="en">English<\/a>/, p.slug);
      assert.match(h, /<span lang="en">Juniper Ridge Painting<\/span>/, p.slug);
      assert.match(h, /Saltar al contenido/, p.slug);
      assert.match(h, /Política de privacidad \(en inglés\)/, p.slug);
    }
    for (const p of ['index.html', 'painting/index.html', 'painting/golden/index.html']) assert.match(b.read(p), /<a class="lang-switch" href="[^"]*" hreflang="es" lang="es">Español<\/a>/, p);
    assert.match(b.read('privacy.html'), /href="es\/" hreflang="es" lang="es">Sitio en español</);
    const esHome = b.read('es/index.html');
    assert.match(esHome, /<h1 id="hero-title">Servicios de pintura en Lakewood, CO<\/h1>/);
    for (const s of sample['services-list-es']) assert.ok(esHome.includes(s.split('|')[0].trim()), s);
    const faq = b.read('es/preguntas-frecuentes/index.html');
    const fq = ldBlocks(faq).find((d) => d['@type'] === 'FAQPage');
    assert.deepEqual(fq.mainEntity.map((q) => q.name), [...faq.matchAll(/<summary>([^<]*)<\/summary>/g)].map((m) => m[1]));
    assert.match(faq, /Nuestro horario es: De lunes a viernes/);
    const css = fs.readFileSync(path.join(b.site, 'styles.css'), 'utf8');
    assert.match(css, /\.lang-switch \{[^}]*min-height: 44px/);
    assert.match(css, /prefers-reduced-motion: reduce/);
    assert.match(css, /\.nav:not\(\.is-open\) \{ visibility: hidden; \}/);
  } finally { b.cleanup(); }
});

test('/es/ falls back to English service names (lang="en") without services-list-es; generic trade still gets /es/', () => {
  const b = build(base({ trade: 'hvac', 'public-name': 'Juniper Ridge Heating', 'city-pages': undefined, 'services-list-es': undefined, 'hours-es': undefined }));
  try {
    assert.equal(b.r.status, 0, b.r.stderr);
    assert.match(b.r.stdout, /services-list-es missing/);
    assert.ok(!b.pages.some((p) => /^(painting|roofing|handyman|fence|landscaping|concrete)\//.test(p)), 'no trade hub for a non-library trade');
    assert.equal(b.pages.filter((p) => p.startsWith('es/')).length, 6);
    const esHome = b.read('es/index.html');
    assert.match(esHome, /<h3><span lang="en">Interior painting<\/span><\/h3>/);
    assert.match(esHome, /<h1 id="hero-title"><span lang="en">Juniper Ridge Heating<\/span> en Lakewood, CO<\/h1>/);
    assert.doesNotMatch(b.read('es/servicios/index.html'), /hreflang="en" href/);
  } finally { b.cleanup(); }
});

test('spanish: false skips /es/ with a warning; mismatched services-list-es falls back to English names; short city copy is exit 2', () => {
  const off = build(base({ spanish: false }));
  try {
    assert.equal(off.r.status, 0, off.r.stderr);
    assert.match(off.r.stdout, /spanish: off/);
    assert.ok(!off.pages.some((p) => p.startsWith('es/')));
    assert.doesNotMatch(off.read('index.html'), /hreflang|lang-switch/);
  } finally { off.cleanup(); }
  const bad = build(base({ 'services-list-es': ['Solo uno | x'] }));
  try {
    assert.equal(bad.r.status, 0, bad.r.stderr);
    assert.match(bad.r.stdout, /services-list-es has 1 lines but services-list has 4; Spanish lines ignored/);
    assert.match(bad.read('es/index.html'), /<h3><span lang="en">Interior painting<\/span><\/h3>/);
    assert.doesNotMatch(bad.read('es/index.html'), /Solo uno/);
  } finally { bad.cleanup(); }
  const short = build(base({ 'city-pages': [{ city: 'Golden', local: 'Too short.', proof: 'Also short.' }] }));
  try { assert.equal(short.r.status, 2); assert.match(short.r.stderr, /at least 200 words/); assert.ok(!fs.existsSync(short.site)); } finally { short.cleanup(); }
});

test('every library trade builds a hub with no leftover tokens', { skip: !fs.existsSync(LIBRARY_DIR) && 'trade page library not on this machine' }, () => {
  for (const id of TRADE_IDS) {
    const b = build(base({ trade: id, 'public-name': `Juniper Ridge ${id}`, 'city-pages': undefined }));
    try {
      assert.equal(b.r.status, 0, `${id}: ${b.r.stderr}`);
      const hub = b.read(`${id}/index.html`);
      assert.doesNotMatch(hub, LEFTOVER, id);
      assert.doesNotMatch(hub, /template|warranty|guarantee/i, id);
      assert.match(hub, /aria-current="page"/, id);
      assert.ok(ldBlocks(hub).length >= 3, id);
    } finally { b.cleanup(); }
  }
});

test('copy check is language aware: Spanish "todo" is fine, Spanish claims are not', () => {
  const { facts } = normalizeIntake(sample);
  const ok = 'Juniper Ridge Painting\n(555) 010-0142\nLe explicamos todo el trabajo antes de empezar.';
  assert.deepEqual(checkText(ok, facts, 'http://x/es/contacto/', 'es'), []);
  const bad = 'Juniper Ridge Painting\n(555) 010-0142\nEstamos asegurados y con garantía.\nBORRADOR: revisar.';
  const probs = checkText(bad, facts, 'http://x/es/contacto/', 'es').map((f) => f.problem).join(' | ');
  assert.match(probs, /claim the owner did not supply/);
  assert.match(probs, /dev \/ placeholder/);
  const esHome = checkText('Juniper Ridge Painting\n(555) 010-0142\nInterior painting', facts, 'http://x/es/', 'es');
  assert.ok(esHome.some((f) => /service text missing/.test(f.problem)), 'Spanish home must show the Spanish service lines');
});

test('reused Spanish sentences still exist word for word in the Spanish page kit', { skip: !fs.existsSync(SPANISH_KIT_DIR) && 'Spanish page kit not on this machine' }, () => {
  const kit = fs.readdirSync(path.join(SPANISH_KIT_DIR, 'es')).map((f) => fs.readFileSync(path.join(SPANISH_KIT_DIR, 'es', f), 'utf8')).join('\n').replace(/\s+/g, ' ');
  for (const [k, s] of Object.entries(KIT_SENTENCES)) assert.ok(kit.includes(s), `${k}: "${s}"`);
});

test('shell helpers: rebase keeps external links, language switch sits before the menu button', () => {
  assert.equal(rebase('<a href="#services">S</a><a href="tel:+1">T</a><a href="privacy.html">P</a><a href="#top">H</a><a href="https://x.y/">X</a>', '../'),
    '<a href="../#services">S</a><a href="tel:+1">T</a><a href="../privacy.html">P</a><a href="../">H</a><a href="https://x.y/">X</a>');
  const h = addLangSwitch('<header class="site-header">\n      <button class="nav-toggle" type="button"></button>\n</header>', langSwitch('es/', 'es'));
  assert.match(h, /<a class="lang-switch" href="es\/" hreflang="es" lang="es">Español<\/a>\n\s*<button class="nav-toggle"/);
  assert.equal((addLangSwitch(h, langSwitch('x/', 'es')).match(/lang-switch/g) || []).length, 1, 'no duplicate switch');
});

test('export-client makes hreflang + JSON-LD URLs absolute and holds /es/ until --es-reviewed', { skip: !fs.existsSync(LIBRARY_DIR) && 'trade page library not on this machine' }, () => {
  const b = build(sample);
  try {
    assert.equal(b.r.status, 0, b.r.stderr);
    const out = path.join(b.dir, 'export');
    const run = (extra) => spawnSync(process.execPath, [path.join(ROOT, 'tools/export-client.mjs'), '--site', b.site, '--trade', 'painting', '--out', out, '--site-url', 'https://client.test', ...extra], { encoding: 'utf8' });
    const r1 = run(['--force']);
    assert.match(r1.stdout, /es\/: Spanish pages need a fluent human Spanish reviewer/);
    const hub = fs.readFileSync(path.join(out, 'painting/index.html'), 'utf8');
    assert.match(hub, /<link rel="alternate" hreflang="es" href="https:\/\/client\.test\/es\/servicios\/">/);
    assert.match(hub, /<link rel="canonical" href="https:\/\/client\.test\/painting\/">/);
    const crumbs = ldBlocks(hub).find((d) => d['@type'] === 'BreadcrumbList');
    assert.deepEqual(crumbs.itemListElement.map((i) => i.item), ['https://client.test/', 'https://client.test/painting/']);
    assert.equal(ldBlocks(hub).find((d) => d['@type'] === 'Service').url, 'https://client.test/painting/');
    assert.equal(ldBlocks(fs.readFileSync(path.join(out, 'index.html'), 'utf8'))[0].url, 'https://client.test/');
    const r2 = run(['--force', '--es-reviewed']);
    assert.doesNotMatch(r2.stdout, /fluent human Spanish reviewer/);
  } finally { b.cleanup(); }
});
