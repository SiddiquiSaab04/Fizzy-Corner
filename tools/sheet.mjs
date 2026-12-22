// Contact sheet: node tools/sheet.mjs <dir> <out> <cols> <cellW> files...
import { chromium } from 'playwright-core'
import { readFileSync } from 'node:fs'
const [dir, out, cols, w, ...files] = process.argv.slice(2)
const b = await chromium.launch({ channel: 'chrome' })
const p = await b.newPage({ viewport: { width: cols * w, height: 200 } })
await p.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(${cols},1fr);font:12px sans-serif">${files.map((f) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(`${dir}/${f}`, 'base64')}"><b style="position:absolute;left:2px;top:2px;background:#fff">${f.replace('.png', '')}</b></div>`).join('')}`)
await p.waitForTimeout(400)
await p.screenshot({ path: out, fullPage: true })
await b.close()
