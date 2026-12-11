import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium' })
const p = await b.newPage({ viewport: { width: 1440, height: 950 } })
await p.goto('http://localhost:8000/', { waitUntil: 'domcontentloaded' })
await p.waitForTimeout(1200)
for (const btn of await p.$$('button')) { const t = await btn.innerText().catch(()=>''); if (/pular/i.test(t)) { await btn.click(); break } }
await p.waitForTimeout(1200)
const nome = await p.$('input[placeholder="Nome"]')
if (nome) { await nome.fill('Fred'); await p.click('button:has-text("Criar")'); await p.waitForTimeout(1200) }
for (const btn of await p.$$('button')) { const t = await btn.innerText().catch(()=>''); if (t.includes('Fred')) { await btn.click(); break } }
await p.waitForTimeout(4000)
await p.screenshot({ path: '/tmp/a1.png' })
await p.click('button:text-is("Acervo")')
await p.waitForTimeout(7000)
await p.screenshot({ path: '/tmp/a2.png' })
const cards = await p.$$('[data-card]')
console.log('cards:', cards.length)
if (cards.length) { await cards[0].click(); await p.waitForTimeout(1800); await p.screenshot({ path: '/tmp/a3.png' }) }
await b.close()
