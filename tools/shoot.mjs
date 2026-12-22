// Visual QA: node tools/shoot.mjs <outDir> <WxH> <t,t,t...> [--mobile] [--reduced] [--labels]
import { chromium } from 'playwright-core'
const [out, size, times = '', ...flags] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const mobile = flags.includes('--mobile')
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await (await browser.newContext({
  viewport: { width, height }, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile, isMobile: mobile,
  reducedMotion: flags.includes('--reduced') ? 'reduce' : 'no-preference',
})).newPage()
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 600)))
page.on('pageerror', (e) => console.log('PAGEERROR', e.message.slice(0, 600)))
const t0 = Date.now()
await page.goto(process.env.URL ?? 'http://localhost:5199/')
await page.waitForSelector('.header', { timeout: 90000 })
console.log('ready in', Date.now() - t0, 'ms')
if (flags.includes('--labels')) {
  for (let i = 0; i < 3; i++) {
    const url = await page.evaluate(async (i) => (await import('/src/experience/label.ts')).paint(i, 1600, 'color').toDataURL('image/png'), i)
    ;(await import('node:fs')).writeFileSync(`${out}/label${i}.png`, Buffer.from(url.split(',')[1], 'base64'))
  }
}
await page.waitForTimeout(3600)
for (const t of times.split(',').filter(Boolean)) {
  await page.evaluate((t) => window.scrollTo(0, (t / 118) * (document.querySelector('.runway').offsetHeight - innerHeight)), +t)
  await page.waitForTimeout(1500)
  await page.screenshot({ path: `${out}/${mobile ? 'm' : 'd'}${String(t).padStart(5, '0')}.png` })
}
console.log(await page.evaluate(async () => {
  let n = 0; const s = performance.now()
  await new Promise((r) => { const f = () => { n++; performance.now() - s > 2000 ? r() : requestAnimationFrame(f) }; f() })
  const g = window.__gl
  const x = g?.getContext().getExtension('WEBGL_debug_renderer_info')
  return { fps: n / 2, calls: g?.info.render.calls, tris: g?.info.render.triangles, gpu: x && g.getContext().getParameter(x.UNMASKED_RENDERER_WEBGL), t: window.__S?.t }
}))
await browser.close()
