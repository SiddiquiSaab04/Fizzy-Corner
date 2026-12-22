// Checks the capitals section: node tools/shout.mjs <outDir>  (URL=... for the dev server)
import { chromium } from 'playwright-core'
const out = process.argv[2]
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const [w, h, reduced] of [[1440, 810], [1920, 1080], [820, 1180], [390, 844], [844, 390], [1440, 810, true]]) {
  const p = await (await b.newContext({ viewport: { width: w, height: h }, reducedMotion: reduced ? 'reduce' : 'no-preference' })).newPage()
  p.on('pageerror', (e) => console.log('PAGEERROR', e.message))
  await p.goto(process.env.URL); await p.waitForSelector('.header'); await p.waitForTimeout(3000)
  const id = `${w}${reduced ? 'r' : ''}`
  const top = await p.evaluate(() => document.querySelector('.shout').getBoundingClientRect().top + scrollY)
  const tall = await p.evaluate(() => document.querySelector('.shout').offsetHeight)
  const at = async (y, name) => { await p.evaluate((y) => scrollTo(0, y), y); await p.waitForTimeout(1600); await p.screenshot({ path: `${out}/${id}-${name}.png` }) }
  await at(top - h * 0.55, 'a'); await at(top + tall * 0.12, 'b'); await at(top + tall - h * 0.8, 'c'); await at(1e7, 'd')
  console.log(id, 'section height', tall, 'sideways', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'edge gaps', await p.evaluate((portrait) => {
    const box = document.querySelector('.shout').getBoundingClientRect()
    return [...document.querySelectorAll(portrait ? '.shout__word' : '.shout__line')].map((r) => Math.round(box.right - [...r.querySelectorAll('[data-letter]')].at(-1).getBoundingClientRect().right))
  }, w / h <= 0.85))
  await p.close()
}
await b.close()
