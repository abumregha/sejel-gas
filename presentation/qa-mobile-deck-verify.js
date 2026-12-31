// Verifies the standalone MOBILE copy of the Sejel presentation in a phone
// viewport (default 390×844, or PHONE=360x740), with no other files beside it.
//   DECK=file:///.../sejel-presentation-mobile.html node qa-mobile-deck-verify.js
const { chromium } = require('playwright')
const AXE = require.resolve('axe-core/axe.min.js')
const FILE = process.env.DECK || 'file:///tmp/sejel-mobile-deck/sejel-presentation-mobile.html'
const SHOTS = '/tmp/sejel-verify-shots'
const [W, H] = (process.env.PHONE || '390x844').split('x').map(Number)

;(async () => {
  const browser = await chromium.launch()
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  const errors = [], external = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
  page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) external.push(r.url()) })
  await page.goto(FILE, { waitUntil: 'load' })
  await page.waitForTimeout(450)

  const results = []
  const ok = (name, pass, detail = '') => { results.push({ name, pass }); console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`) }

  ok('13 slides', (await page.locator('.slide').count()) === 13)
  ok('no horizontal overflow on phone',
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    `w=${W}`)
  ok('no external requests (standalone)', external.length === 0)

  const fonts = await page.evaluate(() => {
    const p = document.querySelector('.slide.active p')
    const h = document.querySelector('.slide.active h1')
    return { body: parseFloat(getComputedStyle(p).fontSize), heading: parseFloat(getComputedStyle(h).fontSize) }
  })
  ok('phone typography is large', fonts.body >= 16 && fonts.heading >= 40, `body=${fonts.body}px h1=${fonts.heading}px`)
  await page.screenshot({ path: SHOTS + `/mobile-deck-${W}-01.png` })

  // labeled touch buttons
  await page.locator('#next').click()
  await page.waitForTimeout(350)
  ok('«التالي» button advances', (await page.locator('#counter').innerText()).startsWith('2'))
  await page.locator('#prev').click()
  await page.waitForTimeout(350)
  ok('«السابق» button goes back', (await page.locator('#counter').innerText()).startsWith('1'))

  // RTL swipe via real TouchEvents
  await page.evaluate(() => {
    const el = document.getElementById('slides')
    const a = new Touch({ identifier: 1, target: el, clientX: 330, clientY: 400 })
    const b = new Touch({ identifier: 1, target: el, clientX: 60, clientY: 400 })
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [a], changedTouches: [a], bubbles: true }))
    el.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [b], bubbles: true }))
  })
  await page.waitForTimeout(350)
  ok('RTL swipe advances', (await page.locator('#counter').innerText()).startsWith('2'))

  // tap-to-zoom on a screenshot (slide 8 = bulk entry)
  await page.evaluate(() => window.sejelMobileDeck.show(7))
  await page.waitForTimeout(450)
  await page.locator('.slide.active .shot img').first().click()
  await page.waitForTimeout(300)
  const opened = await page.locator('#viewer.open').count()
  ok('tap on screenshot opens fullscreen viewer', opened === 1)
  await page.screenshot({ path: SHOTS + `/mobile-deck-${W}-08-zoom.png` })
  await page.locator('#viewer-close').click()
  await page.waitForTimeout(250)
  ok('viewer closes', (await page.locator('#viewer.open').count()) === 0)
  await page.screenshot({ path: SHOTS + `/mobile-deck-${W}-08.png` })

  // all 13 slides must have visible content and no overflow when active
  let bad = []
  for (let i = 0; i < 13; i++) {
    await page.evaluate((n) => window.sejelMobileDeck.show(n), i)
    await page.waitForTimeout(80)
    const state = await page.evaluate(() => {
      const s = document.querySelector('.slide.active')
      return { h: s.scrollHeight, text: s.innerText.trim().length,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1 }
    })
    if (!state.text || state.h < 80 || state.overflow) bad.push(`${i + 1}:${state.h}px/${state.text}ch/ovf=${state.overflow}`)
  }
  ok('every slide renders with content and no horizontal overflow', bad.length === 0, bad.slice(0, 4).join(' | '))

  await page.evaluate(() => window.sejelMobileDeck.show(0))
  await page.addScriptTag({ path: AXE })
  const axe = await page.evaluate(async () =>
    (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }))
      .violations.filter(v => v.impact === 'critical' || v.impact === 'serious').map(v => v.id))
  ok(`axe: no critical/serious violations (${axe.join(',') || 'none'})`, axe.length === 0)
  ok('no console errors', errors.length === 0, errors.slice(0, 2).join(' | '))
  await ctx.close()

  // JS disabled: first slide still visible
  const noJs = await browser.newContext({ viewport: { width: W, height: H }, javaScriptEnabled: false })
  const p2 = await noJs.newPage()
  await p2.goto(FILE, { waitUntil: 'load' })
  const box = await p2.locator('.slide.active h1').first().boundingBox()
  const text = await p2.locator('.slide.active h1').first().innerText()
  ok('without JS: title slide still renders', !!box && box.height > 20 && text.includes('سجل'))
  await noJs.close()

  const failed = results.filter(r => !r.pass).length
  console.log(`\n===== MOBILE COPY SUMMARY (${W}x${H}): ${results.length - failed} passed, ${failed} failed =====`)
  await browser.close()
  process.exit(failed ? 1 : 0)
})().catch(e => { console.error(e); process.exit(1) })
