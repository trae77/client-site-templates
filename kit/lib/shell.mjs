// Shared page chrome for the extra pages the kit adds (trade hub, city pages, /es/ pages): the head,
// header, footer and call bar of the finished home page, re-based for the page's folder depth, so
// every page has the same design, skip link, sticky-header scroll margin and mobile menu.
import { esc } from './finish.mjs';

export const KIT_CSS = `
/* Client site kit: language switch, trade pages, Spanish pages (kit/lib/shell.mjs) */
.lang-switch { display: inline-flex; align-items: center; justify-content: center; min-height: 44px; min-width: 44px; padding: 0 0.85rem; margin-left: auto; border: 1px solid var(--border-strong, rgba(15,23,42,0.14)); border-radius: 999px; font-weight: 700; font-size: 0.92rem; color: var(--text); text-decoration: none; white-space: nowrap; }
.lang-switch:hover { text-decoration: underline; }
.lang-switch:focus-visible, .crumbs a:focus-visible, .city-links a:focus-visible { outline: 3px solid var(--accent); outline-offset: 2px; }
.header-inner > .nav { margin-left: 1rem; }
@media (max-width: 800px) { .lang-switch { margin-left: 0; margin-right: 0.5rem; } .header-inner > .nav { margin-left: 0; } }
/* Closed mobile menu: hidden from keyboard, screen readers and hit-testing, not just faded out. */
@media (max-width: 800px) { .nav:not(.is-open) { visibility: hidden; } .nav { transition: transform .25s, opacity .25s, visibility 0s linear .25s; } .nav.is-open { transition: transform .25s, opacity .25s, visibility 0s; } }
@media (max-width: 420px) { .nav-priority { display: none !important; } .lang-switch { margin-left: auto; } }
.page-hero { padding: 3rem 0 3.25rem; }
.crumbs ol { list-style: none; display: flex; flex-wrap: wrap; gap: 0.25rem 0.5rem; padding: 0; margin: 0 0 1rem; font-size: 0.95rem; }
.crumbs li { display: inline-flex; align-items: center; min-height: 24px; }
.crumbs li + li::before { content: "/"; margin-right: 0.5rem; }
.crumbs a { display: inline-flex; align-items: center; min-height: 24px; color: inherit; text-decoration: underline; text-underline-offset: 2px; }
.steps li::before { display: grid; }
.prose { max-width: 46rem; margin-inline: auto; }
.prose > p { margin: 0 0 1rem; }
.kit-actions { display: flex; flex-wrap: wrap; gap: 0.75rem; margin-top: 1.25rem; }
.city-links { display: flex; flex-wrap: wrap; gap: 0.5rem; list-style: none; padding: 0; margin: 1rem 0 0; }
.city-links a { display: inline-flex; align-items: center; min-height: 44px; padding: 0 1rem; border: 1px solid var(--border-strong, rgba(15,23,42,0.14)); border-radius: 999px; color: var(--text); font-weight: 600; text-decoration: none; }
.city-links a:hover { text-decoration: underline; }
.faq { max-width: 46rem; margin-inline: auto; }
.faq summary { min-height: 44px; display: flex; align-items: center; }
.site-footer .kit-foot-h { color: #fff; font-size: 1rem; margin: 0 0 0.75rem; }
.footer-nav { list-style: none; padding: 0; margin: 0; }
.footer-nav a { display: inline-flex; align-items: center; min-height: 24px; }
`;

const EXTERNAL = /^(https?:|tel:|sms:|mailto:|data:|\/\/)/;

// Prefix relative href/src values with `root` ('' at the site root, '../' one folder down, ...).
export function rebase(html, root) {
  if (!root) return html;
  return html.replace(/\b(href|src)="([^"]*)"/g, (m, attr, url) => {
    if (EXTERNAL.test(url) || url.startsWith('/')) return m;
    if (url === '#top' || url === '#main') return `${attr}="${root}"`;
    return `${attr}="${root}${url}"`;
  });
}

export function readShell(indexHtml) {
  const grab = (re, what) => { const m = indexHtml.match(re); if (!m) throw new Error(`shell: ${what} not found in the finished home page`); return m[0]; };
  const head = grab(/<head>[\s\S]*?<\/head>/, '<head>');
  return {
    head,
    bodyOpen: grab(/<body[^>]*>/, '<body>'),
    header: grab(/<header class="site-header">[\s\S]*?<\/header>/, 'site header'),
    footer: grab(/<footer class="site-footer">[\s\S]*?<\/footer>/, 'site footer'),
    callBar: (indexHtml.match(/<div class="call-bar"[\s\S]*?<\/div>/) || [''])[0],
    scripts: (indexHtml.match(/<script src="script\.js"><\/script>(\s*<script>[^<]*<\/script>)?/) || [''])[0],
  };
}

// The language switch link that goes in the header (or next to the back link on the privacy page).
export function langSwitch(href, toLang) {
  return toLang === 'es'
    ? `<a class="lang-switch" href="${href}" hreflang="es" lang="es">Español</a>`
    : `<a class="lang-switch" href="${href}" hreflang="en" lang="en">English</a>`;
}

// Put the language switch just before the mobile menu button (always visible, 44px target).
export function addLangSwitch(header, link) {
  const h = header.replace(/\n?[ \t]*<a class="lang-switch"[^>]*>[^<]*<\/a>/, '');
  if (/<button class="nav-toggle"/.test(h)) return h.replace(/([ \t]*)<button class="nav-toggle"/, `$1${link}\n$1<button class="nav-toggle"`);
  return h.replace(/(<nav id="site-nav")/, `${link}\n      $1`);
}

export function alternatesHtml(alt) {
  if (!alt || !alt.en || !alt.es) return '';
  return [`<link rel="alternate" hreflang="en" href="${alt.en}">`, `<link rel="alternate" hreflang="es" href="${alt.es}">`, `<link rel="alternate" hreflang="x-default" href="${alt.en}">`].map((l) => `  ${l}`).join('\n');
}

export function jsonLdHtml(blocks) {
  return blocks.map((b) => `  <script type="application/ld+json">${JSON.stringify(b).replace(/</g, '\\u003c')}</script>`).join('\n');
}

// Build a complete page in the site's chrome.
export function renderPage(shell, { root, lang = 'en', title, description, alternates, jsonld = [], header, footer, callBar, main }) {
  let head = shell.head
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(description)}">`)
    .replace(/\n?[ \t]*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '')
    .replace(/\n?[ \t]*<link rel="(alternate|canonical)"[^>]*>/g, '');
  head = rebase(head, root);
  const extra = [alternatesHtml(alternates), jsonLdHtml(jsonld)].filter(Boolean).join('\n');
  if (extra) head = head.replace('</head>', `${extra}\n</head>`);
  return `<!DOCTYPE html>
<html lang="${lang}">
${head}
${shell.bodyOpen}
  <a class="skip-link" href="#top">${lang === 'es' ? 'Saltar al contenido' : 'Skip to content'}</a>
  ${header}

  <main id="top">
${main}
  </main>

  ${footer}
  ${rebase(shell.scripts, root)}
  ${callBar || ''}
</body>
</html>
`;
}
