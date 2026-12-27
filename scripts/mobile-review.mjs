import { chromium, webkit, devices } from 'playwright'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { setTimeout as delay } from 'node:timers/promises'
const fixture=process.argv.includes('--fixture')
const site=fixture?'http://127.0.0.1:3210':'https://iqamatime-v2.vercel.app'
const server=fixture ? spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3210'],{stdio:'inherit'}) : null
try {
if(fixture){
  for(let n=0;n<30;n++){
    try{if((await fetch(site+'/progress')).ok)break}catch{/* starting */}
    await delay(350)
  }
}
for(const [engine,device] of [[chromium,'Pixel 7'],[webkit,'iPhone 13']]){
  const browser=await engine.launch()
  try {
    const page=await browser.newPage({...devices[device],timezoneId:'America/Chicago',serviceWorkers:'block'})
    page.setDefaultTimeout(15000)
    const errors=[]
    const broken=new Set()
    page.on('pageerror',e=>{
      const react=e.message.match(/Minified React error #\d+/)?.[0]
      const type=react || (/service\s*worker/i.test(e.message)?'service worker':/failed to fetch|network error/i.test(e.message)?'network':e.name)
      const route=new URL(page.url()).pathname.replace(/[^a-zA-Z0-9/-]/g,'')
      errors.push(device+' '+route+' '+type+' '+(e.stack?.match(/chunks\/[a-zA-Z0-9_.-]+\.js:\d+:\d+/)?.[0]||''))
    })
    await page.addInitScript(()=>localStorage.setItem('iqamatime:first-visit-guide-complete','true'))
    // No contacts with real accounts. Stub only the RPCs in this disposable context.
    const writes=[]
    await page.route('**/rest/v1/rpc/**',async route=>{
      const call=new URL(route.request().url()).pathname.split('/').at(-1)
      const headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS',
        'access-control-allow-headers':route.request().headers()['access-control-request-headers'] || 'authorization, apikey, x-client-info, content-type, content-profile, prefer'}
      if(route.request().method()==='OPTIONS')return route.fulfill({headers,status:204})
      let result=[]
      if(call==='login_app_user')result=[{user_id:'demo',username:'fixture_user',session_token:'isolated'}]
      if(call==='get_private_user_settings')result=[{selected_masjid_ids:[]}]
      if(call==='save_private_prayer_checkin_v2')writes.push(call)
      await route.fulfill({headers,json:result})
    })
    async function visit(path) {
      const r=await page.goto(site+path,{waitUntil:'domcontentloaded'})
      assert.ok(r.ok(),path+' '+r.status())
      await page.locator('main').first().waitFor()
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),device+' overflow at '+path)
    }
    if(!fixture){
      await visit('/')
      await page.locator('summary').filter({hasText:/Jumu/}).first().waitFor()
    }
    const firstCounter=page.locator('article[data-dhikr-card] .dhikr-count-button').first()
    if(fixture){
      // Hold the JS chunks until we have inspected the server-rendered controls.
      let release
      const gate=new Promise(resolve=>{release=resolve})
      const hold=async route=>{await gate;await route.continue()}
      await page.route('**/_next/static/**/*.js*',hold)
      try {
        await page.goto(site+'/dhikr/post-salah',{waitUntil:'commit'})
        assert.ok(await firstCounter.isDisabled())
        assert.ok(await page.locator('[data-dhikr-card="tasbih-group"] .dhikr-count-button').isDisabled())
      } finally {
        release()
        await page.unroute('**/_next/static/**/*.js*',hold)
      }
    } else {
      await visit('/dhikr/post-salah')
    }
    await page.locator('[dir=rtl]').first().waitFor()
    assert.match(await page.locator('[dir=rtl]').first().innerText(),/[\u0600-\u06ff]/)
    assert.match(await firstCounter.getAttribute('aria-label'),/counter, 0 of /)
    await firstCounter.tap({position:{x:32,y:32}})
    await page.locator('article[data-dhikr-card] .dhikr-count-button[aria-label*="counter, 1 of "]').first().waitFor()
    assert.match(await firstCounter.getAttribute('aria-label'),/counter, 1 of /)
    console.log('COUNTER_OK',device,'one tap counted once')
    if(!fixture){
      page.on('response',r=>{
        if(r.request().resourceType()==='image' && r.status()>=400)broken.add(new URL(r.url()).hostname+' '+r.status())
      })
      await visit('/updates')
      const cards=page.locator('article')
      await cards.first().waitFor()
      assert.equal(await page.getByRole('alert').filter({hasText:/could not be loaded/}).count(),0)
      const listings=await cards.evaluateAll(nodes=>nodes.map(node=>[
        node.closest('section')?.getAttribute('aria-label'),node.textContent
      ].join('|')))
      if(new Set(listings).size!==listings.length)console.warn('::warning::Review duplicate event cards')
      for(const image of (await page.locator('article img').all()).slice(0,8)){
        await image.scrollIntoViewIfNeeded({timeout:1500}).catch(()=>{})
        const outcome=await image.evaluate(async el=>{try{await el.decode();return ''}catch{return new URL(el.src).hostname+' decode'}}).catch(()=>'')
        if(outcome)broken.add(outcome)
      }
      if(broken.size)console.warn('::warning::Check Updates flyer downloads on '+device+' ('+[...broken].join(', ')+')')
      console.log('PUBLIC_PAGES_OK',device,listings.length,'cards, Arabic, counter')
    }
    await visit('/progress')
    await page.getByRole('button',{name:'Log in or create a profile'}).click()
    await page.getByRole('button',{name:'Close',exact:true}).waitFor({state:'visible'})
    await page.getByLabel('Username',{exact:true}).fill('fixture_user')
    await page.getByLabel('Private PIN',{exact:true}).fill('1234')
    await page.locator('form button[type=submit]').click()
    await page.getByText('@fixture_user',{exact:true}).first().waitFor()
    const streak=page.getByText('Streak',{exact:true}).locator('..')
    if(fixture)await streak.getByText('0',{exact:true}).waitFor()
    await page.getByText('Loading your private progress...',{exact:true}).waitFor({state:'hidden'})
    await page.getByRole('button',{name:/Edit today/}).click()
    await page.getByRole('button',{name:/Fajr/}).first().click()
    await page.getByText('1/5',{exact:true}).first().waitFor()
    await page.waitForLoadState('networkidle',{timeout:4000}).catch(()=>{})
    assert.ok(writes.length>0)
    if(fixture)await streak.getByText('1',{exact:true}).waitFor()
    if(errors.length){console.error('Browser exceptions:',errors);process.exitCode=1;continue}
    console.log(fixture?'PROGRESS_BUILD_OK':'MOBILE_OK',device,'login and progress UI')
  } finally { await browser.close() }
}
} finally { server?.kill() }
