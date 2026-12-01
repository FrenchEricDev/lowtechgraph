// Accessibility faults a script can decide, in the app as drawn (TODO Q1 step 2, 2026-11-30).
//
//   npm run build && npm run qa:a11y            every kind of page, desktop and phone size
//   node scripts/qa-a11y.mjs --selftest         a page with each fault: every rule must catch its own
//
// Run on demand, not in the build: Cloudflare builds the site and has no browser, so a browser step
// there would stop the deploy. Colour contrast is qa-contrast's, in the build.
//
// NOT checked: what only a person can judge (does a label say the right thing, does the reading order
// make sense, can the builder be used by keyboard), a real screen reader, focus order, zoom, reduced
// motion, dialogs and menus once opened, Firefox and Safari. These rules are a small part of what
// axe-core checks (axe-core is not installed: a download, Eric's yes first). A clean run is not "accessible".
import { chromium } from 'playwright'
import { preview } from 'vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = 4182
const SIZES = { desktop: { width: 1280, height: 800 }, phone: { width: 412, height: 750 } }
const PAGES = ['/en', '/fr', '/en/needs', '/en/resources', '/en/guides', '/en/guide/power-cut-house', '/en/guide/in-a-flat',
  '/en/need/connectivity-communication/everyday-connectivity', '/en/solution/vermicomposting', '/fr/solution/lombricompostage',
  '/en/solution/operator-network', '/en/resource/network-signal', '/en/people', '/en/about', '/en/why',
  '/en/search?q=rain', '/en/tree?add=rainwater-harvesting-and-storage', '/en/tree']

/* Runs in the page. Each fault is "rule: where". */
function audit() {
  const out = []
  const doc = globalThis.document
  const vis = (e) => e.getClientRects().length && globalThis.getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden=true],[inert]')
  const byIds = (v) => (v || '').split(/\s+/).map((i) => doc.getElementById(i)?.textContent || '').join(' ').trim()
  const name = (e) => (e.getAttribute('aria-label') || byIds(e.getAttribute('aria-labelledby')) || e.textContent.trim()
    || [...e.querySelectorAll('img[alt]')].map((i) => i.alt).join(' ') || e.title || '').trim()
  const at = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '')
    + (typeof e.className === 'string' && e.className.trim() ? '.' + e.className.trim().split(/\s+/)[0] : '')
  const all = (q) => [...doc.querySelectorAll(q)]
  const fault = (rule, where) => out.push(`${rule}: ${where}`)

  if (!doc.documentElement.lang) fault('no language', 'html')
  else if (/^\/(en|fr)(\/|$)/.test(globalThis.location.pathname)
    && doc.documentElement.lang.slice(0, 2) !== globalThis.location.pathname.slice(1, 3)) fault('wrong language', doc.documentElement.lang)
  for (const e of all('a[href],button,[role=button],[role=tab],[role=link]')) if (vis(e) && !name(e)) fault('no name', at(e))
  for (const e of all('input:not([type=hidden]),select,textarea')) {
    if (vis(e) && !(e.labels?.length || e.getAttribute('aria-label') || e.getAttribute('aria-labelledby') || e.title)) fault('no label', at(e))
  }
  for (const e of all('img:not([alt])')) fault('image without alt', at(e))
  for (const e of all('svg[role=img]')) if (vis(e) && !name(e) && !e.querySelector('title')) fault('drawing without a name', at(e))
  const ids = {}
  // Not a drawing's own clips and patterns: no label uses them, and a drawing that holds its base twice repeats them.
  for (const e of all('[id]')) if (!/^(clippath|mask|pattern|lineargradient|radialgradient|filter|marker)$/i.test(e.tagName)) ids[e.id] = (ids[e.id] || 0) + 1
  for (const [k, n] of Object.entries(ids)) if (n > 1) fault('id used twice', k)
  for (const a of ['aria-labelledby', 'aria-describedby', 'aria-controls']) {
    for (const e of all(`[${a}]`)) {
      // What a closed button or an unselected tab controls may not be on the page yet.
      if (a === 'aria-controls' && (e.getAttribute('aria-expanded') === 'false' || e.getAttribute('aria-selected') === 'false')) continue
      for (const i of e.getAttribute(a).split(/\s+/)) if (i && !doc.getElementById(i)) fault(`${a} to nothing`, at(e))
    }
  }
  const heads = all('h1,h2,h3,h4,h5,h6').filter(vis)
  const h1 = heads.filter((h) => h.tagName === 'H1').length
  if (h1 !== 1) fault('h1 count', String(h1))
  let prev = 0
  for (const h of heads) {
    const l = Number(h.tagName[1])
    if (prev && l > prev + 1) fault('heading level skipped', `h${prev} to h${l}, "${h.textContent.trim().slice(0, 30)}"`)
    prev = l
  }
  const mains = all('main').filter(vis).length
  if (mains !== 1) fault('main count', String(mains))
  for (const [label, q] of [['search areas', '[role=search]'], ['navigations', 'nav,[role=navigation]']]) {
    const names = all(q).filter(vis).map((e) => e.getAttribute('aria-label') || byIds(e.getAttribute('aria-labelledby')))
    if (new Set(names).size < names.length) fault(`${label} with the same name`, JSON.stringify(names))
  }
  // 24 px, WCAG 2.2's minimum; links inside a sentence and the builder's canvas are left out.
  for (const e of all('a[href],button,select,input')) {
    if (!vis(e) || e.closest('.react-flow') || ['checkbox', 'radio', 'range', 'hidden'].includes(e.type)) continue
    if (globalThis.getComputedStyle(e).display === 'inline') continue
    const r = e.getBoundingClientRect()
    if (r.width < 23.5 || r.height < 23.5) fault('target under 24 px', `${at(e)} ${Math.round(r.width)}x${Math.round(r.height)}`)
  }
  for (const e of all('[aria-hidden=true] a[href],[aria-hidden=true] button,[aria-hidden=true] input,[aria-hidden=true][href]')) {
    if (e.tabIndex >= 0 && e.getClientRects().length) fault('reached by keyboard but hidden from readers', at(e))
  }
  for (const e of all('a[href] button,button a[href],a[href] a[href],button button')) fault('control inside a control', at(e))
  for (const e of all('button[aria-pressed]')) {
    if (/^(show|hide|afficher|masquer|pause|play)\b/i.test(name(e))) fault('label and pressed state both change', at(e))
  }
  if (doc.documentElement.scrollWidth > globalThis.innerWidth + 1) fault('page scrolls sideways', String(doc.documentElement.scrollWidth))
  return [...new Set(out)]
}

const browser = await chromium.launch()

if (process.argv.includes('--selftest')) {
  const cases = {
    'no language': ['<!doctype html><main><h1>x</h1></main>', true],
    'no name': '<button></button>', 'no label': '<input>', 'image without alt': '<img src="data:,">',
    'drawing without a name': '<svg role="img" width="40" height="40"><rect width="9" height="9"/></svg>',
    'id used twice': '<p id="a">1</p><p id="a">2</p>', 'aria-labelledby to nothing': '<p aria-labelledby="zz">x</p>',
    'aria-describedby to nothing': '<p aria-describedby="zz">x</p>', 'aria-controls to nothing': '<button aria-controls="zz">x xx xx</button>',
    'h1 count': '<h1>two</h1>', 'heading level skipped': '<h2>a</h2><h4>b</h4>', 'main count': '</main><main>x',
    'search areas with the same name': '<form role="search"></form><form role="search">x</form>',
    'navigations with the same name': '<nav>a</nav><nav>b</nav>',
    'target under 24 px': '<button style="width:10px;height:10px;padding:0" aria-label="x"></button>',
    'reached by keyboard but hidden from readers': '<div aria-hidden="true"><button>hidden one</button></div>',
    'control inside a control': '<div id="nest"></div>', 'label and pressed state both change': '<button aria-pressed="true">Hide it</button>',
    'page scrolls sideways': '<div style="width:4000px;height:9px"></div>',
  }
  const page = await browser.newPage({ viewport: SIZES.desktop })
  let bad = 0
  for (const [rule, c] of Object.entries(cases)) {
    await page.setContent(Array.isArray(c) ? c[0] : `<!doctype html><html lang="en"><main><h1>Title</h1>${c}</main></html>`)
    if (rule === 'control inside a control') await page.evaluate(() => { const a = globalThis.document.createElement('a'); a.href = '#'; a.append(globalThis.document.createElement('button')); globalThis.document.getElementById('nest').append(a) })
    const found = await page.evaluate(audit)
    // 'search areas' needs both forms drawn.
    if (rule === 'search areas with the same name' && !found.some((f) => f.startsWith(rule))) await page.addStyleTag({ content: 'form{display:block;min-height:20px}' })
    const again = found.some((f) => f.startsWith(rule)) ? found : await page.evaluate(audit)
    const ok = again.some((f) => f.startsWith(rule))
    if (!ok) bad += 1
    console.log(`  ${ok ? 'caught' : 'MISSED'}  ${rule}`)
  }
  await page.setContent('<!doctype html><html lang="en"><main><h1>Title</h1><h2>Part</h2><button style="min-width:40px;min-height:40px">Go</button></main></html>')
  const clean = await page.evaluate(audit)
  if (clean.length) { bad += 1; console.log('  a clean page was flagged: ' + clean.join('; ')) } else console.log('  clean   a clean page passes')
  await browser.close()
  console.log(`\nqa-a11y selftest: ${bad ? bad + ' wrong' : 'every rule catches its fault'}`)
  process.exit(bad ? 1 : 0)
}

if (!fs.existsSync(path.join(APP, 'dist', 'index.html'))) { console.log('qa-a11y: no dist/. Run the build first.'); process.exit(1) }
const server = await preview({ root: APP, preview: { port: PORT, strictPort: true, open: false }, logLevel: 'silent' })
const faults = new Map()
let drawn = 0
for (const [size, viewport] of Object.entries(SIZES)) {
  for (const url of PAGES) {
    const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', locale: url.startsWith('/fr') ? 'fr-FR' : 'en-GB' })
    const page = await ctx.newPage()
    await page.goto(`http://localhost:${PORT}${url}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(1200)
    // A page that is not there would pass most rules: say so instead.
    const found = await page.evaluate(audit)
    if (await page.locator('.notfound-search').count()) found.push('page not found: ' + url)
    for (const f of found) faults.set(f, [...(faults.get(f) || []), `${url} (${size})`])
    drawn += 1
    await ctx.close()
  }
}
await browser.close()
await new Promise((r) => server.httpServer.close(r))
for (const [f, where] of faults) console.log(`  FAIL  ${f}\n          ${where.slice(0, 4).join(', ')}${where.length > 4 ? ` and ${where.length - 4} more` : ''}`)
console.log(`\nqa-a11y: ${drawn} pages drawn, ${faults.size} fault(s).`)
console.log('Not checked: reading order and meaning, keyboard use, a real screen reader, opened dialogs, other browsers,'
  + ' and most of what axe-core covers. A clean run is not "accessible".')
process.exit(faults.size ? 1 : 0)
