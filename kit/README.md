# One-command client site kit

Turn a paid client's intake answers into a **noindex preview site** that has already passed the TTA pre-ship gate. Built for the 48-hour go-live: intake in, gated preview out, owner review, then export.

```
npm ci                                   # first time only (Playwright + axe-core)
npm run kit -- path/to/client.intake.json
```

Try it with the fictional sample:

```
npm run kit -- kit/samples/juniper-ridge-painting.intake.json
```

Output goes to `kit/out/<client-slug>/` (gitignored):

- `site/`: the deployable static folder (index + privacy, the `/<trade>/` page and any city pages for library trades, the six `/es/` Spanish pages, `robots.txt` Disallow, `_headers` X-Robots-Tag, `<meta name="robots" content="noindex, nofollow">` on every page)
- `GATE-REPORT.md` and `gate-results.json`: pass/fail and counts for each gate, with report paths
- `kit-build.json`: plan, price cross-check, warnings. `facts.json`: the public facts used (no private fields)

Exit code: `0` all gates pass, `1` a gate failed (see the report), `2` the intake is missing required answers or a tool is missing.

## Input

A JSON file whose keys are the field names on the paid-client intake form (`/workspace/ops/intake/intake-form.md`, live form `ttawebdev.com/intake/`). The kit refuses to build if a required answer is missing.

| Key | Required | Used for |
|---|---|---|
| `public-name` | yes | Business name, exactly as it should appear |
| `public-phone` | yes | Call buttons, call bar, footer |
| `service-area` | yes | Comma list of cities; first one is the home city unless `city` is set |
| `services-list` | yes | One service per line or array item: `Name \| short description \| price` |
| `services` | no | Purchased TTA services, e.g. `["lead-engine"]`. Recorded in `kit-build.json` only; never shown on the site |
| `trade` (or `gbp-category`) | no | Template choice (`node tools/mockup.mjs --list`); unknown falls back to generic-business. One of the six library trades (roofing, handyman, fence, landscaping, painting, concrete, or an alias such as `roofer`, `fencing`, `lawn-care`, `house-painter`) also builds a trade page at `/<trade>/` |
| `state` | no | Two-letter state; defaults to the `, CO` suffix of `city` |
| `city-pages` | no | Library trades only. `[{ "city": "Golden", "local": "200+ words for this city only", "proof": "50+ words about a real job or owner-supplied review there" }]`. Builds `/<trade>/<city>/`. The kit refuses (exit 2) a city outside `service-area`, a short or placeholder slot, copy shared between cities, or more than 5 cities (warns above 3) |
| `project-proof` | no | A real job or owner-supplied review for the trade page. Without it the section is left out |
| `spanish` | no | `/es/` pages are built by default (included free). `false` turns them off, with a warning |
| `services-list-es` | no | One Spanish line per `services-list` line, same order and format. Missing or a different count: the `/es/` pages show the English service names marked `lang="en"` (warning) |
| `hours-es`, `faq-es` | no | Spanish hours line and `[{ "q", "a" }]` FAQ from the owner or a fluent translator |
| `city` | no | e.g. `Lakewood, CO` |
| `public-email` | no | Email button and footer |
| `address` | no | Shown only if it is a real street address (not "service-area only, hide address") |
| `hours_mode`, `hours` | no | `hide` and `use-google` leave hours off; otherwise `hours` is shown verbatim |
| `prices` | no | Contains "show" to print the third `services-list` column. Otherwise "Call for a quote." Prices are never invented |
| `colors` | no | First two hex codes become primary and accent |
| `text_ok` | no | `true` if the public phone takes texts (adds Text buttons) |
| `photos` | no | `[{ "file": "photos/kitchen.jpg", "alt": "Kitchen cabinets after painting" }]` (paths relative to the intake file). Without photos, the gallery is removed instead of showing placeholders |
| `faq` | no | `[{ "q": "...", "a": "..." }]` from the owner only |
| `form-endpoint` | no | https Formspree/Web3Forms/client-Worker URL. Without it, the site has no forms (call/text/email buttons only), so nothing pretends to send |
| `tagline` | no | 90 characters or fewer |

Private fields (`contact-*`, `legal-name`, `lead-email`, `approver`) are never published. The build stops if one leaks into a page.

## What runs

1. **Build** with `tools/mockup.mjs` (facts only, `--no-claim`, `--no-track`, call bar), then `kit/lib/finish.mjs` turns it into a client preview: the owner's services verbatim (also in JSON-LD), no mockup, sample, or placeholder wording, no non-sending forms, one privacy link, a privacy page that matches how the site works, and `scroll-margin` so sticky headers don't cover anchor targets.
   - **Trade page (#44).** For the six library trades, the kit reads `/workspace/ops/trade-page-library` (override `TTA_TRADE_LIBRARY`; the library is never copied into this public repo) and writes `/<trade>/` in the site's own chrome: the library's H1, lead, process steps, FAQ (visible FAQ and FAQPage JSON-LD built from the same list), contact intro, and schema type (`RoofingContractor`, `HousePainter`, or `HomeAndConstructionBusiness`), with every `{{TOKEN}}` filled from the intake. The owner's services replace the library's default list (also in the Service `hasOfferCatalog`). Library lines that are editor notes or that the copy check would flag (unsupplied claims such as warranties or licenses, `$` amounts, AI filler) are left out and listed in `kit-build.json`. `city-pages` add `/<trade>/<city>/` pages that follow the library's anti-doorway rules. The home page gets a nav link and a "More about our … work" button. Other trades (hvac, plumbing, …) get the home page only.
   - **Spanish pages (#45).** Every build adds six `/es/` core pages from the Spanish page kit (`/workspace/ops/spanish-page-kit`, override `TTA_SPANISH_KIT`): `/es/` (Inicio), `/es/servicios/`, `/es/nosotros/`, `/es/preguntas-frecuentes/`, `/es/area-de-servicio/`, `/es/contacto/`. They use `lang="es"`, keep the business name in English (`<span lang="en">`), and reuse the kit's Spanish sentences word for word (checked by the tests), leaving out kit lines that make claims the owner did not supply (insurance, licenses, years in business). Reciprocal `hreflang` en/es/x-default is set where an English page is the true equivalent: home ↔ `/es/`, trade page ↔ `/es/servicios/`. Every page has an Español / English switch in the header (44px target, visible at 390px); the privacy page links to `/es/`. The closed mobile menu is `visibility: hidden` so its links are not focusable while invisible. `kit-build.json` and `GATE-REPORT.md` record that a fluent human Spanish reviewer must sign off before go-live.
   - Cross-page links are ordinary links, so every page opens at the top; in-page anchors keep the `scroll-margin` for the sticky header. `prefers-reduced-motion` turns off smooth scrolling and transitions.
2. **Serve** on `127.0.0.1` (a `/sitemap.xml` is generated for the gates).
3. **Gates**, in order:
   1. Ship guard: `/workspace/ops/gates/ship-guard.sh <repo> <base>` (the base is `origin/main` if it shares history with HEAD, else `origin/base/templates-full`; override with `--base`)
   2. Copy proofread: `/workspace/ops/gates/proofread-gate.mjs` (plus a Gemini pass when `GEMINI_API_KEY` is set) **and** `kit/gates/copy-check.mjs` on the rendered text: dev/placeholder text, any `$` amount or TTA plan name not in the intake, every intake service shown verbatim, AI filler, claims the owner did not supply, repeated sentences, doubled words or punctuation, and codespell typos
   3. axe WCAG 2.2 AA (`kit/gates/axe.mjs`) at 1280×800 and 390×844, every page
   4. `/workspace/ops/gates/ux-gate.mjs` (contrast on pixels, sticky chrome, anchors, scroll, overflow, tap targets, axe) at 1280×800 and 390×844, every page
   5. Lychee: `/workspace/ops/qa/lychee-check.sh` for outgoing links plus an offline `lychee --include-fragments` pass for internal links and `#` anchors

Options: `--out DIR`, `--base REF`, `--skip-gates` (build only), `--only proofread,axe,ux,lychee,ship-guard`, `--keep-serving` (keep the local preview up to look at it).

For the Gemini proofread pass, load the key into the environment the same way the gates README says (never print it): `set -a; source /workspace/ops/secrets/routine-env.sh; set +a; npm run kit -- <intake.json>`.

## Prices

The four locked monthly plans are Starter $199, Visibility $399, Lead Engine $599, Growth Engine $899 (`kit/lib/plans.mjs`). Each run cross-checks them against `/workspace/ops/locked-facts.md` and stops on a mismatch; it warns (does not edit) if `/workspace/products/PRICE-SHEET.md` disagrees. Plan prices are TTA records only and never appear on a client site; the copy check fails any page that shows a `$` amount the client did not supply.

## After the preview passes

1. Send the owner the preview for review (host the `site/` folder on a TTA preview host, never the client's live domain).
2. When they approve, `npm run export-client -- --site kit/out/<slug>/site --trade <trade> --site-url https://<client-domain> --es-reviewed` removes noindex, sets canonical/sitemap, makes the relative hreflang and JSON-LD URLs absolute, and runs the pre-launch scan (it flags 555 numbers and example.com, so it only passes on real facts). Pass `--es-reviewed` only after a fluent human Spanish reviewer has signed off on `/es/`; without it the scan lists `/es/` as not ready. `GATE-REPORT.md` prints the exact command.
3. Deploy per `docs/DEPLOY-CLOUDFLARE-PAGES.md` on the client's own account.

Nothing in the kit deploys, sends, or charges anything.

## Tests

```
npm run test:kit
```
