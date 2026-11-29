// Trade hub (/<trade>/) and city pages (/<trade>/<city>/) from the six-trade page library, in the
// site's own chrome. City pages are built only from owner-supplied unique copy (anti-doorway rules in
// the library README): 200+ words of local content and 50+ words of real local proof per city, no
// copy shared between cities, only towns in the service area, at most five cities per launch.
import fs from 'node:fs';
import path from 'node:path';
import { esc, joinAreas } from './finish.mjs';
import { loadTrade, libraryLineOk, fillTokens, wordCount, TRADES } from './trades.mjs';
import { rebase, renderPage, addLangSwitch, langSwitch } from './shell.mjs';

export const CITY_RULES = { localWords: 200, proofWords: 50, warnAbove: 3, max: 5 };

const telHref = (phone) => { const d = phone.replace(/\D/g, ''); return `+${d.length === 10 ? '1' + d : d}`; };
const sentence = (s) => { s = String(s).trim(); return /[.!?]$/.test(s) ? s : s + '.'; };
const paras = (s) => String(s).split(/\n{2,}|\r?\n/).map((p) => p.trim()).filter(Boolean).map((p) => `        <p>${esc(p)}</p>`).join('\n');
const sentences = (s) => String(s).split(/(?<=[.!?])\s+/).map((x) => x.trim().toLowerCase()).filter((x) => x.split(/\s+/).length >= 6);

// Validate intake city pages (raw intake "city-pages") against the library's anti-doorway rules.
export function checkCityPages(list, areas) {
  const errors = []; const warnings = []; const pages = [];
  if (!Array.isArray(list) || !list.length) return { errors, warnings, pages };
  const norm = (c) => String(c).replace(/,\s*[A-Z]{2}$/, '').trim().toLowerCase();
  const areaSet = new Set(areas.map(norm));
  const seen = new Map();
  for (const [i, p] of list.entries()) {
    const city = String(p?.city || '').replace(/,\s*[A-Z]{2}$/, '').trim();
    const local = String(p?.local || p?.['unique-local-content'] || '').trim();
    const proof = String(p?.proof || p?.['unique-project-proof'] || '').trim();
    const tag = `city-pages[${i}]${city ? ` (${city})` : ''}`;
    if (!city) { errors.push(`${tag}: "city" is required`); continue; }
    if (!areaSet.has(norm(city))) errors.push(`${tag}: ${city} is not in service-area; city pages are only for towns the owner serves`);
    if (wordCount(local) < CITY_RULES.localWords) errors.push(`${tag}: "local" needs at least ${CITY_RULES.localWords} words written for ${city} only (has ${wordCount(local)})`);
    if (wordCount(proof) < CITY_RULES.proofWords) errors.push(`${tag}: "proof" needs at least ${CITY_RULES.proofWords} words about a real ${city} job or owner-supplied review (has ${wordCount(proof)})`);
    if (/\{\{|\}\}|\[[^\]]{1,40}\]|lorem ipsum/i.test(local + proof)) errors.push(`${tag}: local/proof still has a placeholder`);
    for (const s of sentences(`${local} ${proof}`)) {
      if (seen.has(s) && seen.get(s) !== city) errors.push(`${tag}: copy repeated from the ${seen.get(s)} page ("${s.slice(0, 60)}…"); each city needs its own words`);
      else seen.set(s, city);
    }
    if (pages.some((x) => norm(x.city) === norm(city))) errors.push(`${tag}: ${city} is listed twice`);
    pages.push({ city, slug: city.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), local, proof });
  }
  if (pages.length > CITY_RULES.max) errors.push(`city-pages: ${pages.length} cities; at most ${CITY_RULES.max} per launch`);
  else if (pages.length > CITY_RULES.warnAbove) warnings.push(`city-pages: ${pages.length} cities; the library recommends at most ${CITY_RULES.warnAbove} on a first launch`);
  return { errors, warnings, pages };
}

function contactActions(f, telLink) {
  const b = [`<a class="btn btn-accent" href="tel:${telLink}">Call ${esc(f.phone)}</a>`];
  if (f.text) b.push(`<a class="btn btn-ghost-dark" href="sms:${telLink}">Text us</a>`);
  if (f.email) b.push(`<a class="btn btn-ghost-dark" href="mailto:${esc(f.email)}">Email us</a>`);
  return `<p class="kit-actions">${b.join(' ')}</p>`;
}

function faqHtml(items, h2 = 'Common questions') {
  if (!items.length) return '';
  return `    <section id="faq" aria-labelledby="faq-title">
      <div class="container">
        <div class="section-head"><h2 id="faq-title">${esc(h2)}</h2></div>
        <div class="faq">
${items.map((q) => `          <details>\n            <summary>${esc(q.q)}</summary>\n            <p>${esc(q.a)}</p>\n          </details>`).join('\n')}
        </div>
      </div>
    </section>`;
}

const faqLd = (items) => (items.length ? [{ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: items.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: q.a } })) }] : []);

// Build the hub (and any city pages) in `shell` (readShell of the finished home page); returns what it wrote.
export function buildTradePages(site, f, shell, { libraryDir } = {}) {
  const t = loadTrade(f.libraryTrade, libraryDir);
  const slug = f.libraryTrade;
  const cityName = f.city.replace(/,\s*[A-Z]{2}$/, '');
  const telLink = telHref(f.phone);
  const towns = joinAreas(f.areas);
  const tokens = { BUSINESS_NAME: f.name, PHONE: f.phone, PHONE_TEL: telLink, PRIMARY_CITY: cityName, STATE: f.state, TOWNS_SERVED: towns, BREADCRUMB_SERVICE_NAME: t.label.toLowerCase() };
  const dropped = [];
  const keep = (s, where, extra = {}) => { const v = fillTokens(s, { ...tokens, ...extra }); if (v && libraryLineOk(v)) return v; if (s) dropped.push({ where, text: s.slice(0, 120) }); return ''; };
  const keepFaq = (items, where, extra) => items.map((q) => ({ q: keep(q.q, `${where} FAQ question`, extra), a: keep(q.a, `${where} FAQ answer`, extra) })).filter((q) => q.q && q.a);
  const ownerFaq = (f.faq || []).map((q) => ({ q: q.q, a: q.a }));
  const business = { '@context': 'https://schema.org', '@type': t.schemaType, '@id': `${'{ROOT}'}#business`, name: f.name, telephone: telLink, ...(f.email ? { email: f.email } : {}), address: { '@type': 'PostalAddress', addressLocality: cityName, ...(f.state ? { addressRegion: f.state } : {}), addressCountry: 'US' }, areaServed: f.areas.map((x) => ({ '@type': 'City', name: x })) };
  const offers = { '@type': 'OfferCatalog', name: `${f.name} services`, itemListElement: f.services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.name, ...(s.desc ? { description: s.desc } : {}) } })) };
  const withRoot = (o, root) => JSON.parse(JSON.stringify(o).replace(/\{ROOT\}/g, root));
  const written = [];
  const header = (root, toggleHref) => addLangSwitch(rebase(shell.header, root).replace(/(<nav id="site-nav"[^>]*>\s*<a href="[^"]*#services">[^<]*<\/a>)/, `$1\n        <a href="${root}${slug}/"${root === '../' ? ' aria-current="page"' : ''}>${esc(t.label)}</a>`), f.spanish ? langSwitch(toggleHref, 'es') : '');

  // ---- hub
  const hubRoot = '../';
  const hubTitle = `${t.serviceName} in ${cityName}${f.state ? `, ${f.state}` : ''} | ${f.name}`;
  const hubLead = keep(t.hub.lead, 'hub lead');
  const procSteps = t.hub.process.steps.map((s, i) => keep(s, `hub process step ${i + 1}`)).filter(Boolean);
  const hubFaq = [...ownerFaq, ...keepFaq(t.hub.faq, 'hub')];
  const contactIntro = keep(t.hub.contactIntro, 'hub contact intro');
  const cityLinks = (root) => (f.cityPages.length ? `\n        <ul class="city-links">\n${f.cityPages.map((c) => `          <li><a href="${root}${slug}/${c.slug}/">${esc(t.label)} in ${esc(c.city)}</a></li>`).join('\n')}\n        </ul>` : '');
  const hubMain = `    <section class="hero page-hero" aria-labelledby="hero-title">
      <div class="container">
        <nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="${hubRoot}">Home</a></li><li aria-current="page">${esc(t.label)}</li></ol></nav>
        <h1 id="hero-title">${esc(keep(t.hub.h1, 'hub h1') || `${t.serviceName} in ${cityName}`)}</h1>
        ${hubLead ? `<p class="lead">${esc(hubLead)}</p>` : ''}
        <div class="hero-actions"><a class="btn btn-primary" href="tel:${telLink}">Call ${esc(f.phone)}</a><a class="btn btn-ghost" href="#services">See services</a></div>
      </div>
    </section>

    <section id="services" aria-labelledby="services-title">
      <div class="container">
        <div class="section-head"><h2 id="services-title">${esc(t.label)} services</h2><p>${f.services.some((x) => x.price) ? 'Prices for common jobs. Call for an exact quote.' : 'Call for a quote; prices depend on the job.'}</p></div>
        <div class="cards">
${f.services.map((s, i) => `          <article class="card">\n            <div class="card-icon" aria-hidden="true">${String(i + 1).padStart(2, '0')}</div>\n            <h3>${esc(s.name)}</h3>${s.desc ? `\n            <p>${esc(sentence(s.desc))}</p>` : ''}${s.price ? `\n            <p class="price"><strong>${esc(s.price)}</strong></p>` : ''}\n          </article>`).join('\n')}
        </div>
      </div>
    </section>
${procSteps.length ? `
    <section id="how-we-work" aria-labelledby="how-title">
      <div class="container">
        <div class="section-head"><h2 id="how-title">${esc(keep(t.hub.process.h2, 'hub process heading') || 'How a job works')}</h2>${keep(t.hub.process.intro, 'hub process intro') ? `<p>${esc(keep(t.hub.process.intro, 'hub process intro'))}</p>` : ''}</div>
        <ol class="steps">
${procSteps.map((s) => `          <li>${esc(s)}</li>`).join('\n')}
        </ol>
      </div>
    </section>
` : ''}${f.projectProof ? `
    <section id="proof" aria-labelledby="proof-title">
      <div class="container prose">
        <h2 id="proof-title">Recent work</h2>
${paras(f.projectProof)}
      </div>
    </section>
` : ''}
    <section id="service-area" aria-labelledby="area-title">
      <div class="container prose">
        <h2 id="area-title">Where we work</h2>
        <p>We take ${esc(t.label.toLowerCase())} jobs in ${esc(towns)}.</p>${cityLinks(hubRoot)}
      </div>
    </section>

${faqHtml(hubFaq)}

    <section id="contact" aria-labelledby="contact-title">
      <div class="container prose">
        <h2 id="contact-title">${esc(keep(t.hub.contactH2, 'hub contact heading') || 'Get in touch')}</h2>
        ${contactIntro ? `<p>${esc(contactIntro)}</p>` : ''}
        ${contactActions(f, telLink)}
      </div>
    </section>`;
  const hubLd = [withRoot(business, hubRoot),
    { '@context': 'https://schema.org', '@type': 'Service', name: t.serviceName, serviceType: t.serviceName, url: './', provider: { '@id': `${hubRoot}#business` }, areaServed: business.areaServed, hasOfferCatalog: offers },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: hubRoot }, { '@type': 'ListItem', position: 2, name: t.label, item: './' }] },
    ...faqLd(hubFaq)];
  const hubDesc = `${f.name}: ${t.serviceName.toLowerCase()} in ${cityName}. Serving ${towns}. Call ${f.phone}.`;
  fs.mkdirSync(path.join(site, slug), { recursive: true });
  fs.writeFileSync(path.join(site, slug, 'index.html'), renderPage(shell, {
    root: hubRoot, title: hubTitle, description: hubDesc, jsonld: hubLd,
    alternates: f.spanish ? { en: './', es: `${hubRoot}es/servicios/` } : null,
    header: header(hubRoot, `${hubRoot}es/servicios/`), footer: rebase(shell.footer, hubRoot), callBar: rebase(shell.callBar, hubRoot), main: hubMain,
  }));
  written.push(`${slug}/index.html`);

  // ---- city pages
  for (const c of f.cityPages) {
    const root = '../../';
    const extra = { CITY: c.city };
    const sisters = f.cityPages.filter((x) => x !== c);
    const cFaq = keepFaq(t.city.faq, `${c.city}`, extra);
    const blurb = keep(t.city.servicesBlurb, `${c.city} services blurb`, extra);
    const cIntro = keep(t.city.contactIntro, `${c.city} contact intro`, extra);
    const main = `    <section class="hero page-hero" aria-labelledby="hero-title">
      <div class="container">
        <nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="${root}">Home</a></li><li><a href="../">${esc(t.label)}</a></li><li aria-current="page">${esc(t.label)} in ${esc(c.city)}</li></ol></nav>
        <h1 id="hero-title">${esc(keep(t.city.h1, `${c.city} h1`, extra) || `${t.label} in ${c.city}`)}</h1>
        ${keep(t.city.lead, `${c.city} lead`, extra) ? `<p class="lead">${esc(keep(t.city.lead, `${c.city} lead`, extra))}</p>` : ''}
        <div class="hero-actions"><a class="btn btn-primary" href="tel:${telLink}">Call ${esc(f.phone)}</a><a class="btn btn-ghost" href="../">${esc(t.label)} services</a></div>
      </div>
    </section>

    <section id="local-context" aria-labelledby="local-title">
      <div class="container prose">
        <h2 id="local-title">${esc(keep(t.city.localH2, `${c.city} local heading`, extra) || `Working in ${c.city}`)}</h2>
${paras(c.local)}
      </div>
    </section>

    <section id="services-in-city" aria-labelledby="svc-title">
      <div class="container prose">
        <h2 id="svc-title">${esc(keep(t.city.servicesH2, `${c.city} services heading`, extra) || `What we do in ${c.city}`)}</h2>
        ${blurb ? `<p>${esc(blurb)}</p>` : ''}
        <p>See every service on the <a href="../">${esc(t.label.toLowerCase())} page</a>.</p>
      </div>
    </section>

    <section id="local-proof" aria-labelledby="proof-title">
      <div class="container prose">
        <h2 id="proof-title">${esc(keep(t.city.proofH2, `${c.city} proof heading`, extra) || `Work in ${c.city}`)}</h2>
${paras(c.proof)}
      </div>
    </section>

    <section id="service-area" aria-labelledby="area-title">
      <div class="container prose">
        <h2 id="area-title">Where we work</h2>
        <p>We take jobs in ${esc(towns)}.</p>${sisters.length ? `\n        <ul class="city-links">\n${sisters.map((x) => `          <li><a href="../${x.slug}/">${esc(t.label)} in ${esc(x.city)}</a></li>`).join('\n')}\n        </ul>` : ''}
      </div>
    </section>

${faqHtml(cFaq)}

    <section id="contact" aria-labelledby="contact-title">
      <div class="container prose">
        <h2 id="contact-title">${esc(keep(t.city.contactH2, `${c.city} contact heading`, extra) || 'Get in touch')}</h2>
        ${cIntro ? `<p>${esc(cIntro)}</p>` : ''}
        ${contactActions(f, telLink)}
      </div>
    </section>`;
    const ld = [withRoot(business, root),
      { '@context': 'https://schema.org', '@type': 'Service', name: `${t.label} in ${c.city}`, serviceType: t.serviceName, url: './', provider: { '@id': `${root}#business` }, areaServed: [{ '@type': 'City', name: c.city }], hasOfferCatalog: offers },
      { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: root }, { '@type': 'ListItem', position: 2, name: t.label, item: '../' }, { '@type': 'ListItem', position: 3, name: `${t.label} in ${c.city}`, item: './' }] },
      ...faqLd(cFaq)];
    fs.mkdirSync(path.join(site, slug, c.slug), { recursive: true });
    fs.writeFileSync(path.join(site, slug, c.slug, 'index.html'), renderPage(shell, {
      root, title: `${t.label} in ${c.city}${f.state ? `, ${f.state}` : ''} | ${f.name}`,
      description: `${f.name}: ${t.label.toLowerCase()} for ${c.city} homes. Based in ${cityName}, serving ${towns}. Call ${f.phone}.`,
      jsonld: ld, header: header(root, `${root}es/area-de-servicio/`), footer: rebase(shell.footer, root), callBar: rebase(shell.callBar, root), main,
    }));
    written.push(`${slug}/${c.slug}/index.html`);
  }
  return { trade: slug, label: t.label, schemaType: t.schemaType, serviceName: t.serviceName, es: TRADES[slug].es, pages: written, dropped };
}
