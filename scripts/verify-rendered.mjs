import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import * as cheerio from 'cheerio'
const site='https://iqamatime-v2.vercel.app'
const b=await chromium.launch()
try{
 const p=await b.newPage({viewport:{width:390,height:844},timezoneId:'America/Chicago'})
 p.setDefaultTimeout(9000)
 const mas='https://masdfw.org/programs.html?cat=adults'
 try {
  const r=await p.request.get(mas)
  const $=cheerio.load(await r.text())
  console.log('PROGRAMS',r.status(),$('title').text().slice(0,80),$('a.program-item').length,$('.card__title').length,$('a:has(.card__title)').first().attr('class'))
  await p.goto(mas,{waitUntil:'domcontentloaded'})
  await p.waitForTimeout(2000)
  console.log('MAS_RENDERED',await p.title(),await p.locator('a.program-item').count(),await p.locator('.card__title').count(),await p.locator('a').evaluateAll(links=>links.filter(l=>l.innerText.length>75).slice(0,2).map(l=>l.outerHTML.slice(0,380).replace(/\s+/g,' '))))
 }catch(e){console.warn('MAS_SOURCE',e.message.slice(0,140))}
 const rows=await (await p.request.get(site+'/api/prayers')).json()
 assert.equal(rows.length,58)
 await p.goto(site)
 for(let i=0;i<8;i++) {
  const next=p.getByRole('button',{name:/^(Next|Done)$/})
  await next.first().waitFor()
  if((await next.first().innerText()).trim()==='Done'){await next.first().click();break}
  await next.first().click()
 }
 await p.getByLabel('ZIP code').waitFor()
 console.log('GUIDE_AND_NEARBY_OK')
 console.log('SHOT',(await p.screenshot({type:'jpeg',quality:60})).toString('base64'))
 await p.getByRole('button',{name:'Keep my current masjids'}).click()
 const panel=p.locator('summary').filter({hasText:/Jumu/})
 await panel.click()
 const list=await p.locator('details[open] li').allInnerTexts()
 assert.equal(list.length,58)
 for(const row of rows) {
  const l=list.find(l=>l.split('\n')[0]===row.name)
  assert.ok(l,'Missing '+row.name)
  const t=row.prayer_times
  for(const tm of [t.jummah1,t.jummah2,t.jummah3].filter(Boolean))assert.ok(l.includes(tm),row.name+' '+tm)
 }
 console.log('FRIDAY_LIST_OK',list.length)
 await panel.click()
 for(const k of ['Fajr','Asr','Maghrib','Isha',"Jumu'ah"]) {
  await p.getByRole('button',{name:k,exact:true}).last().click()
  await p.waitForTimeout(1400)
  const rendered=await p.locator('a[aria-label^="Get directions to "]').evaluateAll(links=>links.map(a=>[a.getAttribute('aria-label').slice(18),a.parentElement.innerText]))
  const key=k==="Jumu'ah"?'jummah1':k.toLowerCase()
  const mismatch=rows.filter(r=>!rendered.some(([name,line])=>name===r.name&&line.includes(r.prayer_times[key]||'Check website')))
  console.log('RENDERED',key,rendered.length,'MISMATCH',mismatch.length,mismatch.slice(0,2).map(r=>r.name))
  if(mismatch.length)process.exitCode=1
 }
 const q=await b.newPage({viewport:{width:390,height:844},timezoneId:'America/Chicago'})
 await q.clock.setFixedTime(new Date('2026-12-24T16:35:00Z'))
 await q.addInitScript(()=>localStorage.setItem('iqamatime:first-visit-guide-complete','true'))
 await q.goto(site)
 await q.getByRole('button',{name:'Dhuhr',exact:true}).last().waitFor({timeout:8000})
 await q.locator('summary').filter({hasText:/Jumu/}).click()
 assert.equal(await q.locator('details[open] li').count(),58)
 await q.locator('summary').filter({hasText:/Jumu/}).click()
 await q.getByRole('button',{name:'Dhuhr',exact:true}).last().click()
 await q.waitForTimeout(1300)
 const items=await q.locator('a[aria-label^="Get directions to "]').evaluateAll(links=>links.map(a=>[a.getAttribute('aria-label').slice(18),a.parentElement.innerText]))
 const diff=rows.filter(r=>!items.some(([name,line])=>name===r.name&&line.includes(r.prayer_times.dhuhr||'Check website')))
 console.log('THURSDAY_SIMULATED',items.length,'MISMATCH',diff.length)
 assert.equal(diff.length,0)
}finally{await b.close()}
