// /es/ Spanish core pages, included free on every TTA-built site. Copy and page set come from the
// Spanish page kit (/workspace/ops/spanish-page-kit, override with TTA_SPANISH_KIT): Inicio, Servicios,
// Nosotros, Preguntas frecuentes, Área de servicio, Contacto. Kit sentences that make claims the owner
// has not supplied (insurance, licenses, years in business, "why choose us") are left out; the facts
// come only from the intake. Pages use the site's own chrome, a header language switch, and hreflang
// en/es/x-default wherever an English page is the true equivalent (home <-> /es/, trade hub <->
// /es/servicios/). The fluent-human review requirement is recorded in kit-build.json and GATE-REPORT.md,
// and tools/export-client.mjs refuses to launch /es/ until --es-reviewed is passed.
import fs from 'node:fs';
import path from 'node:path';
import { esc } from './finish.mjs';
import { renderPage, addLangSwitch, langSwitch } from './shell.mjs';

export const SPANISH_KIT_DIR = process.env.TTA_SPANISH_KIT || '/workspace/ops/spanish-page-kit';

// slug -> page facts. `en` is the English toggle target (relative to the site root); `pair` marks a true
// English equivalent that gets reciprocal hreflang.
export const ES_PAGES = [
  { slug: '', label: 'Inicio', file: 'index.html' },
  { slug: 'servicios/', label: 'Servicios', file: 'servicios.html' },
  { slug: 'nosotros/', label: 'Nosotros', file: 'nosotros.html' },
  { slug: 'preguntas-frecuentes/', label: 'Preguntas', file: 'preguntas-frecuentes.html' },
  { slug: 'area-de-servicio/', label: 'Área de servicio', file: 'area-de-servicio.html' },
  { slug: 'contacto/', label: 'Contacto', file: 'contacto.html' },
];

// Sentences reused word for word from the Spanish page kit (after its [PLACEHOLDERS] are filled).
// tests/kit.test.mjs checks each one still exists in the kit, so drift is caught.
export const KIT_SENTENCES = {
  nextStep: 'Cuéntenos qué necesita y le proponemos el siguiente paso.',
  areaCall: 'Si su comunidad no aparece en la lista, llámenos para confirmar si podemos ir.',
  listen: 'Cada trabajo empieza por escuchar lo que usted necesita.',
  options: 'Le explicamos las opciones y, si el trabajo es para nosotros, le enviamos una cotización clara antes de comenzar.',
  quoteQ: '¿Cómo pido una cotización?',
  quoteA: 'Le haremos algunas preguntas sobre el trabajo y, si es necesario, coordinaremos una visita. La cotización no le compromete.',
  zonesQ: '¿En qué zonas trabajan?',
  hoursQ: '¿Cuál es su horario?',
  presentQ: '¿Tengo que estar presente durante el trabajo?',
  presentA: 'Depende del trabajo. En algunos casos basta con darnos acceso; en otros es mejor que usted esté al inicio o al final. Lo acordamos al confirmar la cita.',
  payQ: '¿Qué formas de pago aceptan?',
  payA: 'Le indicamos las formas de pago al enviar la cotización. Así evita sorpresas y confirma lo que le funciona antes de empezar.',
  ready: '¿Listo para empezar?',
  wantQuote: '¿Quiere una cotización?',
  confirmArea: '¿Quiere confirmar si llegamos hasta su dirección?',
  notFound: '¿No encontró su respuesta?',
  helpUs: 'Escríbanos y le ayudamos.',
  stepQuote: 'Reciba su cotización',
  stepQuoteA: 'Le enviamos una propuesta clara, con el alcance del trabajo y los plazos. No le compromete.',
  stepWork: 'Hacemos el trabajo',
};

const joinEs = (a) => (a.length <= 1 ? a.join('') : `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}`);
const tel = (phone) => { const d = phone.replace(/\D/g, ''); return `+${d.length === 10 ? '1' + d : d}`; };
const en = (s) => `<span lang="en">${esc(s)}</span>`;
const dot = (s) => { s = String(s).trim(); return /[.!?]$/.test(s) ? s : s + '.'; };

export function spanishServices(f) {
  if (f.servicesEs?.length) return { translated: true, items: f.servicesEs.map((s) => ({ name: esc(s.name), desc: s.desc ? esc(dot(s.desc)) : '', price: s.price ? esc(s.price) : '' })) };
  return { translated: false, items: f.services.map((s) => ({ name: en(s.name), desc: '', price: s.price ? esc(s.price) : '' })) };
}

function header(f, root, current, toggleHref) {
  const nav = ES_PAGES.map((p) => `        <a href="${root}es/${p.slug}"${p.slug === current ? ' aria-current="page"' : ''}>${esc(p.label)}</a>`).join('\n');
  const h = `<header class="site-header">
    <div class="container header-inner">
      <a class="logo" href="${root}es/">${en(f.name)}</a>
      <nav class="nav-priority" aria-label="Enlaces principales"><a href="${root}es/servicios/">Servicios</a><a href="${root}es/contacto/">Contacto</a></nav>
      <button class="nav-toggle" type="button" aria-label="Abrir el menú completo" aria-expanded="false" aria-controls="site-nav"><span class="nav-toggle-label">Menú</span></button>
      <nav id="site-nav" class="nav" aria-label="Principal">
${nav}
        <a class="nav-cta" href="tel:${tel(f.phone)}">Llamar ahora</a>
      </nav>
    </div>
  </header>`;
  return addLangSwitch(h, langSwitch(toggleHref, 'en'));
}

function footer(f, root, ctx) {
  return `<footer class="site-footer">
    <div class="container footer-grid">
      <div>
        <h2 class="kit-foot-h">${en(f.name)}</h2>
        <p>${ctx.oficio ? `${esc(ctx.oficio.charAt(0).toUpperCase() + ctx.oficio.slice(1))} en ` : 'Al servicio de '}${esc(ctx.city)}${f.state ? `, ${esc(f.state)}` : ''}.</p>
      </div>
      <div>
        <h2 class="kit-foot-h">Contacto</h2>
        <p><a href="tel:${tel(f.phone)}">${esc(f.phone)}</a>${f.email ? `<br>\n        <a href="mailto:${esc(f.email)}">${esc(f.email)}</a>` : ''}</p>${ctx.hours ? `\n        <p>${ctx.hours}</p>` : ''}
      </div>
      <div>
        <h2 class="kit-foot-h">Páginas</h2>
        <ul class="footer-nav">
${ES_PAGES.map((p) => `          <li><a href="${root}es/${p.slug}">${esc(p.slug === 'preguntas-frecuentes/' ? 'Preguntas frecuentes' : p.label)}</a></li>`).join('\n')}
        </ul>
      </div>
    </div>
    <div class="container footer-bottom">
      <span><a href="${root}privacy.html" hreflang="en">Política de privacidad (en inglés)</a></span>
      <span>© <span id="year"></span> ${en(f.name)}. Todos los derechos reservados.</span>
    </div>
  </footer>`;
}

function callBar(f) {
  const t = tel(f.phone);
  return `<div class="call-bar" role="region" aria-label="Atajos de contacto">
    <a class="cb-call" href="tel:${t}">Llamar</a>${f.text ? `\n    <a class="cb-alt cb-text" href="sms:${t}">Texto</a>` : ''}${f.email ? `\n    <a class="cb-alt cb-money" href="mailto:${esc(f.email)}">Correo</a>` : ''}
  </div>`;
}

function actions(f, { primary = 'Llamar al' } = {}) {
  const t = tel(f.phone);
  const b = [`<a class="btn btn-accent" href="tel:${t}">${primary} ${esc(f.phone)}</a>`];
  if (f.text) b.push(`<a class="btn btn-ghost-dark" href="sms:${t}">Enviar un texto</a>`);
  if (f.email) b.push(`<a class="btn btn-ghost-dark" href="mailto:${esc(f.email)}">Escribir un correo</a>`);
  return `<p class="kit-actions">${b.join(' ')}</p>`;
}

const cards = (items) => `        <div class="cards">
${items.map((s, i) => `          <article class="card">\n            <div class="card-icon" aria-hidden="true">${String(i + 1).padStart(2, '0')}</div>\n            <h3>${s.name}</h3>${s.desc ? `\n            <p>${s.desc}</p>` : ''}${s.price ? `\n            <p class="price"><strong>${s.price}</strong></p>` : ''}\n          </article>`).join('\n')}
        </div>`;

const hero = (h1, lead, extra = '') => `    <section class="hero page-hero" aria-labelledby="hero-title">
      <div class="container">
        <h1 id="hero-title">${h1}</h1>
        ${lead ? `<p class="lead">${lead}</p>` : ''}${extra}
      </div>
    </section>`;

const band = (id, h2, p, link) => `    <section class="cta-band" aria-labelledby="${id}">
      <div class="container prose">
        <h2 id="${id}">${h2}</h2>
        <p>${p}</p>
        ${link}
      </div>
    </section>`;

export function spanishFaq(f, ctx) {
  const ways = [`llámenos al ${f.phone}`, f.email ? `escríbanos a ${f.email}` : ''].filter(Boolean).join(' o ');
  const items = [...(f.faqEs || [])];
  items.push({ q: KIT_SENTENCES.zonesQ, a: `Atendemos ${joinEs(f.areas)}. Si usted vive en otra comunidad cercana, llámenos al ${f.phone} para confirmar si podemos ir.` });
  items.push({ q: KIT_SENTENCES.quoteQ, a: `${ways.charAt(0).toUpperCase() + ways.slice(1)}. ${KIT_SENTENCES.quoteA}` });
  if (ctx.hoursText) items.push({ q: KIT_SENTENCES.hoursQ, a: `Nuestro horario es: ${ctx.hoursText}` });
  items.push({ q: KIT_SENTENCES.presentQ, a: KIT_SENTENCES.presentA });
  items.push({ q: KIT_SENTENCES.payQ, a: KIT_SENTENCES.payA });
  return items;
}

// Write the /es/ pages. `pairs` maps an es slug to its true English equivalent (relative to the site root) for
// hreflang; `toggle` is where the header English switch goes (the matching section of the home page otherwise).
export function buildSpanishPages(site, f, shell, { hub = null, homeLd = null } = {}) {
  const city = f.city.replace(/,\s*[A-Z]{2}$/, '');
  const oficio = hub?.es || '';
  const ctx = { city, oficio, hours: f.hoursEs ? esc(f.hoursEs) : f.hours ? en(f.hours) : '', hoursText: f.hoursEs ? dot(f.hoursEs) : '' };
  const svc = spanishServices(f);
  const t = tel(f.phone);
  const where = `${esc(city)}${f.state ? `, ${esc(f.state)}` : ''}`;
  const areas = esc(joinEs(f.areas));
  const pills = `<div class="pill-list">${f.areas.map((a) => `<span class="pill">${esc(a)}</span>`).join('')}</div>`;
  const pairs = { '': '', 'servicios/': hub ? `${hub.trade}/` : null };
  const toggle = { '': '', 'servicios/': hub ? `${hub.trade}/` : '#services', 'nosotros/': '#about', 'preguntas-frecuentes/': '', 'area-de-servicio/': '#about', 'contacto/': '#contact' };
  const faq = spanishFaq(f, ctx);
  const svcNamesPlain = (f.servicesEs?.length ? f.servicesEs : f.services).map((s) => s.name);
  const contactWays = ['Llámenos', f.text ? 'envíenos un texto' : '', f.email ? 'escríbanos un correo' : ''].filter(Boolean);
  const contactLine = contactWays.length > 1 ? `${contactWays.slice(0, -1).join(', ')} o ${contactWays[contactWays.length - 1]}` : contactWays[0];

  const mains = {
    '': hero(oficio ? `Servicios de ${esc(oficio)} en ${where}` : `${en(f.name)} en ${where}`,
      `Atendemos ${areas}. ${esc(contactLine)} para pedir una cotización: <a href="tel:${t}">${esc(f.phone)}</a>. ${KIT_SENTENCES.nextStep}`,
      `\n        <div class="hero-actions"><a class="btn btn-primary" href="servicios/">Ver servicios</a><a class="btn btn-ghost" href="tel:${t}">${esc(f.phone)}</a></div>`) + `

    <section id="servicios" aria-labelledby="services-title">
      <div class="container">
        <div class="section-head"><h2 id="services-title">Nuestros servicios</h2><p>${svc.items.some((s) => s.price) ? 'Precios de trabajos comunes. Llame para una cotización exacta.' : 'Llame para una cotización; el precio depende del trabajo.'}</p></div>
${cards(svc.items)}
      </div>
    </section>

    <section id="area" aria-labelledby="area-title">
      <div class="container prose">
        <h2 id="area-title">Área de servicio</h2>
        <p>Atendemos ${areas}. ${KIT_SENTENCES.areaCall}</p>
        <p class="kit-actions"><a class="btn btn-accent" href="area-de-servicio/">Ver el área de servicio</a></p>
      </div>
    </section>

${band('home-contact-title', KIT_SENTENCES.ready, `Llámenos al ${esc(f.phone)}.`, actions(f))}`,

    'servicios/': hero('Servicios', oficio ? `Servicios de ${esc(oficio)} para ${esc(city)} y las comunidades cercanas.` : `Servicios para ${esc(city)} y las comunidades cercanas.`) + `

    <section id="lista" aria-labelledby="list-title">
      <div class="container">
        <div class="section-head"><h2 id="list-title">Qué ofrecemos</h2><p>${KIT_SENTENCES.listen} ${KIT_SENTENCES.options}</p></div>
${cards(svc.items)}
      </div>
    </section>

    <section id="proceso" aria-labelledby="proceso-title">
      <div class="container">
        <div class="section-head"><h2 id="proceso-title">Cómo trabajamos</h2></div>
        <ol class="steps">
          <li><strong>Contáctenos.</strong> Llámenos al ${esc(f.phone)} para contarnos sobre el trabajo y, si hace falta, coordinamos una visita.</li>
          <li><strong>${KIT_SENTENCES.stepQuote}.</strong> ${KIT_SENTENCES.stepQuoteA}</li>
          <li><strong>${KIT_SENTENCES.stepWork}.</strong> Acordamos el día y, al terminar, repasamos el resultado con usted.</li>
        </ol>
      </div>
    </section>

${band('servicios-cta', KIT_SENTENCES.wantQuote, 'Cuéntenos qué necesita.', `<p class="kit-actions"><a class="btn btn-accent" href="../contacto/">Ir a contacto</a></p>`)}`,

    'nosotros/': hero(`Sobre ${en(f.name)}`, oficio ? `Somos un negocio local de ${esc(oficio)} que sirve a ${esc(city)} y a las comunidades vecinas.` : `Somos un negocio local que sirve a ${esc(city)} y a las comunidades vecinas.`) + `

    <section id="quienes" aria-labelledby="about-title">
      <div class="container prose">
        <h2 id="about-title">Lo que hacemos</h2>
        <p>${en(f.name)} ofrece ${svc.translated ? esc(joinEs(svcNamesPlain.map((x) => x.charAt(0).toLowerCase() + x.slice(1)))) : svcNamesPlain.map((x) => en(x)).join(', ')} en ${esc(city)} y alrededores.</p>
        <p><strong>Comunidades que atendemos:</strong></p>
        ${pills}
      </div>
    </section>

${band('nosotros-cta', '¿Hablamos de su proyecto?', `Llámenos al ${esc(f.phone)}.`, `<p class="kit-actions"><a class="btn btn-accent" href="../contacto/">Ir a contacto</a></p>`)}`,

    'preguntas-frecuentes/': hero('Preguntas frecuentes', `Si su pregunta no está aquí, llámenos al <a href="tel:${t}">${esc(f.phone)}</a>.`) + `

    <section id="preguntas" aria-labelledby="faq-title">
      <div class="container">
        <div class="section-head"><h2 id="faq-title">Lista de preguntas</h2></div>
        <div class="faq">
${faq.map((q) => `          <details>\n            <summary>${esc(q.q)}</summary>\n            <p>${esc(q.a)}</p>\n          </details>`).join('\n')}
        </div>
      </div>
    </section>

${band('faq-cta', KIT_SENTENCES.notFound, KIT_SENTENCES.helpUs, `<p class="kit-actions"><a class="btn btn-accent" href="../contacto/">Ir a contacto</a></p>`)}`,

    'area-de-servicio/': hero('Área de servicio', oficio ? `Llevamos servicios de ${esc(oficio)} a ${esc(city)} y a las comunidades de los alrededores.` : `Atendemos ${esc(city)} y las comunidades de los alrededores.`) + `

    <section id="zona" aria-labelledby="zona-title">
      <div class="container prose">
        <h2 id="zona-title">Dónde trabajamos</h2>
        <p>Trabajamos en ${areas}. Si no está seguro de si su dirección queda dentro de nuestra zona, llámenos al ${esc(f.phone)} y se lo confirmamos antes de agendar.</p>
        ${pills}
      </div>
    </section>

${band('area-cta', KIT_SENTENCES.confirmArea, `Llámenos al ${esc(f.phone)}.`, actions(f))}`,

    'contacto/': hero('Contacto', `${esc(contactLine)} y le responderemos lo antes posible.`) + `

    <section id="datos" aria-labelledby="datos-title">
      <div class="container prose">
        <h2 id="datos-title">Datos de contacto</h2>
        <ul class="contact-list">
          <li><strong>Teléfono:</strong> <a href="tel:${t}">${esc(f.phone)}</a></li>${f.email ? `\n          <li><strong>Correo:</strong> <a href="mailto:${esc(f.email)}">${esc(f.email)}</a></li>` : ''}
          <li><strong>Área de servicio:</strong> ${areas}</li>${ctx.hours ? `\n          <li><strong>Horario:</strong> ${f.hoursEs ? esc(f.hoursEs) : en(f.hours)}</li>` : ''}${f.address ? `\n          <li><strong>Dirección:</strong> ${esc(f.address)}</li>` : ''}
        </ul>
        ${actions(f, { primary: 'Llamar al' })}
      </div>
    </section>`,
  };

  const written = [];
  for (const p of ES_PAGES) {
    const root = p.slug ? '../../' : '../';
    const pair = pairs[p.slug];
    const alternates = pair !== undefined && pair !== null ? { en: `${root}${pair}`, es: './' } : null;
    const title = p.slug === '' ? (oficio ? `Servicios de ${oficio} en ${city}` : `${f.name} en ${city}`) + ` | ${f.name}` : `${p.slug === 'preguntas-frecuentes/' ? 'Preguntas frecuentes' : p.label} | ${f.name} en ${city}`;
    const desc = p.slug === '' ? `${f.name} en ${city}${f.state ? `, ${f.state}` : ''}: ${svcNamesPlain.slice(0, 3).join(', ').toLowerCase()}. Atendemos ${joinEs(f.areas)}. Llame al ${f.phone}.`
      : `${p.slug === 'preguntas-frecuentes/' ? 'Preguntas frecuentes' : p.label} de ${f.name} en ${city}. Atendemos ${joinEs(f.areas)}. Llame al ${f.phone}.`;
    const jsonld = [];
    if (p.slug === '' && homeLd) jsonld.push({ ...homeLd, inLanguage: 'es' });
    if (p.slug === 'preguntas-frecuentes/') jsonld.push({ '@context': 'https://schema.org', '@type': 'FAQPage', inLanguage: 'es', mainEntity: faq.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: q.a } })) });
    const main = mains[p.slug];
    const html = renderPage(shell, {
      root, lang: 'es', title, description: desc, alternates, jsonld,
      header: header(f, root, p.slug, `${root}${toggle[p.slug]}`),
      footer: footer(f, root, ctx), callBar: callBar(f), main,
    });
    const dir = path.join(site, 'es', p.slug);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'index.html'), html);
    written.push(`es/${p.slug}index.html`);
  }
  return { pages: written, servicesTranslated: svc.translated, hreflangPairs: Object.entries(pairs).filter(([, v]) => v !== null).map(([k, v]) => ({ es: `es/${k}`, en: v || '/' })) };
}

// Reciprocal hreflang + language switch on the English home page (and the privacy page's back link).
export function linkEnglishHome(indexHtml) {
  let h = indexHtml.replace(/\n?[ \t]*<link rel="alternate" hreflang="[^"]*"[^>]*>/g, '');
  h = h.replace('</head>', `  <link rel="alternate" hreflang="en" href="./">\n  <link rel="alternate" hreflang="es" href="es/">\n  <link rel="alternate" hreflang="x-default" href="./">\n</head>`);
  h = h.replace(/<header class="site-header">[\s\S]*?<\/header>/, (m) => addLangSwitch(m, langSwitch('es/', 'es')));
  return h;
}

export function linkPrivacy(html) {
  return html.replace(/(<p><a href="index\.html">[^<]*<\/a>)(<\/p>)/, `$1 · <a href="es/" hreflang="es" lang="es">Sitio en español</a>$2`);
}

export function spanishKitAvailable(dir = SPANISH_KIT_DIR) { return fs.existsSync(path.join(dir, 'es', 'index.html')); }
