const { chromium } = require('playwright')
const A = ['--no-sandbox','--proxy-server=http://127.0.0.1:42045','--ignore-certificate-errors']
;(async () => {
  const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: A })
  const p = await (await b.newContext({viewport:{width:1440,height:900}})).newPage()
  await p.goto('http://localhost:8000/', { waitUntil:'domcontentloaded' })
  await p.waitForSelector('section')
  await p.waitForTimeout(18000)
  await p.screenshot({ path: '/home/claude/shots/10-home-hero.png' })

  await p.click('text=Filmes')
  await p.waitForTimeout(15000)
  await p.screenshot({ path: '/home/claude/shots/11-filmes.png' })

  await p.click('.flex.gap-3.overflow-x-auto > div')
  await p.waitForTimeout(9000)
  await p.screenshot({ path: '/home/claude/shots/12-filme-detalhe.png' })
  const est = await p.evaluate(() => { const v=document.querySelector('video'); return v? {src:v.currentSrc.slice(0,90), rs:v.readyState}:null })
  console.log('VIDEO:', JSON.stringify(est))
  await p.keyboard.press('Escape')
  await p.waitForTimeout(1500)

  await p.click('text=Series')
  await p.waitForTimeout(15000)
  await p.screenshot({ path: '/home/claude/shots/13-series.png' })

  await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await p.waitForTimeout(2500)
  await p.screenshot({ path: '/home/claude/shots/14-rodape.png' })
  await b.close()
})()
