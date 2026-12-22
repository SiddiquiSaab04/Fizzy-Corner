// Renders the no-WebGL fallback stills from the live scene: node tools/stills.mjs (dev server must be running, URL=...)
import { chromium } from 'playwright-core'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('public/stills', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } })
await page.goto(process.env.URL ?? 'http://localhost:5173/')
await page.waitForSelector('.header', { timeout: 90000 })
await page.addStyleTag({ content: 'body > #root > *:not(.stage) { visibility: hidden !important } .runway { visibility: hidden }' })
await page.waitForTimeout(3600)
for (const [name, t] of [['strawberry', 0], ['pomegranate', 38.5], ['orange', 60]]) {
  await page.evaluate((t) => window.scrollTo(0, (t / 118) * (document.querySelector('.runway').offsetHeight - innerHeight)), t)
  await page.waitForTimeout(1800)
  const png = (await page.screenshot()).toString('base64')
  const webp = await page.evaluate(async (png) => {
    const img = new Image()
    img.src = `data:image/png;base64,${png}`
    await img.decode()
    const c = document.createElement('canvas')
    c.width = img.width; c.height = img.height
    c.getContext('2d').drawImage(img, 0, 0)
    return c.toDataURL('image/webp', 0.86).split(',')[1]
  }, png)
  writeFileSync(`public/stills/${name}.webp`, Buffer.from(webp, 'base64'))
}
await browser.close()
