// Verifies the deck on a phone-sized viewport and with scripts disabled, using
// ONLY the standalone HTML file (no other files from presentation/).
//   DECK=file:///path/to/sejel-presentation.html node qa-deck-mobile-verify.js
const { chromium } = require('playwright')
const FILE = process.env.DECK || 'file:///tmp/sejel-deck/sejel-presentation.html'
const SHOTS = '/tmp/sejel-verify-shots'

;(async () => {
  const browser = await chromium.launch()
  const results = []
  const ok = (name, pass, detail = '') => { results.push({ name, pass }); console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`) }

  // --- 1. mobile with JavaScript enabled -----------------------------------
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await ctx.newPage()
  const errors = [], external = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
  page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) external.push(r.url()) })
  await page.goto(FILE, { waitUntil: 'load' })
  await page.waitForTimeout(500)

  ok('mobile responsive layout active', await page.evaluate(() => document.body.classList.contains('mobile')))
  const title = await page.locator('.slide.active h1').first()
  const box = await title.boundingBox()
  const font = await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  ok('title is visible and readable on a phone', !!box && box.width > 200 && box.height > 20 && font >= 36,
    `font=${font}px w=${Math.round(box?.width || 0)}`)
  await page.screenshot({ path: SHOTS + '/deck-mobile-01.png' })

  // HUD next button
  await page.locator('#next').click()
  await page.waitForTimeout(450)
  ok('HUD next button advances on mobile', (await page.locator('#counter').innerText()).startsWith('2'))
  // keyboard
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(450)
  ok('ArrowLeft advances on mobile', (await page.locator('#counter').innerText()).startsWith('3'))
  // swipe right-to-left advances (real TouchEvents, as on a phone)
  await page.evaluate(() => {
    const stage = document.getElementById('stage')
    const a = new Touch({ identifier: 1, target: stage, clientX: 320, clientY: 420 })
    const b = new Touch({ identifier: 1, target: stage, clientX: 70, clientY: 420 })
    stage.dispatchEvent(new TouchEvent('touchstart', { touches: [a], changedTouches: [a], bubbles: true }))
    stage.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [b], bubbles: true }))
  })
  await page.waitForTimeout(450)
  ok('swipe advances on mobile', (await page.locator('#counter').innerText()).startsWith('4'))
  await page.screenshot({ path: SHOTS + '/deck-mobile-04.png' })

  // bulk slide on mobile
  await page.evaluate(() => window.sejelDeck.show(7, 1))
  await page.waitForTimeout(500)
  const bulkBox = await page.locator('.slide.active img').first().boundingBox()
  ok('bulk slide image visible on mobile', !!bulkBox && bulkBox.width > 150 && bulkBox.height > 80,
    `${Math.round(bulkBox?.width || 0)}x${Math.round(bulkBox?.height || 0)}`)
  await page.screenshot({ path: SHOTS + '/deck-mobile-08-bulk.png' })

  ok('no external requests', external.length === 0)
  ok('no console errors', errors.length === 0, errors.slice(0, 2).join(' | '))
  await ctx.close()

  // --- 2. JavaScript disabled: must not be a blank screen -------------------
  const noJs = await browser.newContext({ viewport: { width: 390, height: 844 }, javaScriptEnabled: false })
  const p2 = await noJs.newPage()
  await p2.goto(FILE, { waitUntil: 'load' })
  const fallback = await p2.locator('.slide.active h1').first()
  const fbBox = await fallback.boundingBox()
  const fbText = await fallback.innerText()
  ok('without JS: title slide still renders (not blank)', !!fbBox && fbBox.height > 20 && fbText.includes('سجل'),
    `text=${fbText.trim()} h=${Math.round(fbBox?.height || 0)}`)
  await noJs.close()

  const failed = results.filter((r) => !r.pass).length
  console.log(`\n===== MOBILE DECK SUMMARY: ${results.length - failed} passed, ${failed} failed =====`)
  await browser.close()
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
