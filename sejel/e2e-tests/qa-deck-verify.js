// Verifies the standalone HTML5 deck: loads from file://, 12 slides, keyboard /
// click / overview navigation, animated counters, no console errors, and no
// external network requests (the file must be fully self-contained).
const { chromium } = require('playwright')

const FILE = process.env.DECK || 'file:///tmp/sejel-deck/sejel-presentation.html'
const SHOTS = '/tmp/sejel-verify-shots'

;(async () => {
  const browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  const external = []
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)) })
  page.on('request', (r) => { if (!r.url().startsWith('file://') && !r.url().startsWith('data:')) external.push(r.url()) })

  await page.goto(FILE, { waitUntil: 'load' })
  await page.waitForTimeout(600)

  const total = await page.locator('.slide').count()
  const results = []
  const ok = (name, pass, detail = '') => { results.push({ name, pass }); console.log(`[${pass ? 'PASS' : 'FAIL'}] ${name}${detail ? ' — ' + detail : ''}`) }

  ok('deck has 13 slides', total === 13, `total=${total}`)
  ok('first slide active', await page.locator('.slide').first().evaluate((el) => el.classList.contains('active')))
  ok('no external requests (self-contained)', external.length === 0, external.slice(0, 3).join(' | '))

  await page.screenshot({ path: SHOTS + '/deck-01-title.png' })

  // keyboard forward (RTL: ArrowLeft)
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(500)
  const activeAfter = await page.locator('.slide.active h2').first().innerText().catch(() => '')
  ok('ArrowLeft advances', activeAfter.includes('التحدي'), activeAfter)

  // jump to the deposit-balance slide and check the animated counter lands
  await page.evaluate(() => window.sejelDeck.show(6, 1))
  await page.waitForTimeout(1600)
  const nums = await page.locator('.slide.active .big-num').allInnerTexts()
  ok('deposit flow slide shows the real numbers', nums.join(',').includes('100,000') && nums.join(',').includes('50,000'), nums.join(' / '))
  await page.screenshot({ path: SHOTS + '/deck-07-balance.png' })

  // bulk slide with embedded screenshot
  await page.evaluate(() => window.sejelDeck.show(7, 1))
  await page.waitForTimeout(700)
  const bulkImgs = await page.locator('.slide.active img').count()
  ok('bulk shipments slide embeds the form screenshot', bulkImgs === 1, `imgs=${bulkImgs}`)
  await page.screenshot({ path: SHOTS + '/deck-08-bulk.png' })

  // screenshots slide
  await page.evaluate(() => window.sejelDeck.show(9, 1))
  await page.waitForTimeout(700)
  const imgs = await page.locator('.slide.active img').count()
  const broken = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.slide.active img')).filter((i) => !i.complete || i.naturalWidth === 0).length)
  ok('simple-mode slide embeds two images', imgs === 2, `imgs=${imgs}`)
  ok('embedded images actually render', broken === 0)
  await page.screenshot({ path: SHOTS + '/deck-09-simple-tour.png' })

  // overview
  await page.keyboard.press('o')
  await page.waitForTimeout(400)
  const open = await page.locator('#overview.open').count()
  const items = await page.locator('#ogrid button').count()
  ok('overview opens with all slides', open === 1 && items === 13, `items=${items}`)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(300)
  ok('Escape closes overview', (await page.locator('#overview.open').count()) === 0)

  // click navigation (left half advances in RTL)
  await page.evaluate(() => window.sejelDeck.show(11, 1))
  await page.waitForTimeout(400)
  await page.mouse.click(300, 400)
  await page.waitForTimeout(400)
  const counter = await page.locator('#counter').innerText()
  ok('clicking the left half advances', counter.startsWith('13'), counter)

  // last slide + navigation cron
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(400)
  ok('deck stops at the last slide', (await page.locator('#counter').innerText()).startsWith('13'))

  await page.screenshot({ path: SHOTS + '/deck-11-accessibility.png' })
  ok('no console errors', errors.length === 0, errors.slice(0, 2).join(' | '))

  const failed = results.filter((r) => !r.pass).length
  console.log(`\n===== DECK SUMMARY: ${results.length - failed} passed, ${failed} failed =====`)
  await browser.close()
  process.exit(failed ? 1 : 0)
})().catch((e) => { console.error(e); process.exit(1) })
