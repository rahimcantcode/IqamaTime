import { chromium } from 'playwright'
import catalog from '../data/dfw.json' with {type:'json'}
const sites=[[61,"https://masjidrassullcenter.com/prayer-times.html"],[44,"https://islamicsocietyofmesquite.org/prayer-times"],[50,"https://us.mohid.co/tx/dallas/didfw"],[40,"https://sufaraacenter.org/daily-prayer/"],[30,"https://iatcus.org/"],[46,"https://www.islamicassociationofmesquite.com/prayer"],[20,"https://islamicunitycenter.com/prayer-times"],[29,"https://www.dentonmasjid.com/"]]
const browser=await chromium.launch()
async function visit(id,url) {
 const page=await browser.newPage({viewport:{width:1110,height:835},timezoneId:'America/Chicago'})
 const clean=x=>{try{let u=new URL(x);return u.origin+u.pathname+(/athanplus|masjidal|myrawdah|mohid|themasjidapp/i.test(u.hostname)?u.search.replace(/(token|key|signature|auth)=[^&]*/ig,'$1=redacted'):'')}catch{return ''}}
 try{
   const r=await page.goto(url,{timeout:22000,waitUntil:'domcontentloaded'})
   console.log('STATUS',id,r?.status(),clean(page.url()))
   if(!r?.ok())return
   await page.waitForTimeout(4500)
   if(id===50) {console.log('BODY',id,3,'Friday',(await page.locator('#jummah').textContent({timeout:2000})).replace(/\s+/g,' '));await page.locator('a[href="#jummah"]').first().click({timeout:1600}).catch(()=>{})}
   if(id===40)console.log('BODY',id,4,'Frame',JSON.stringify(await page.evaluate(()=>Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,iframe')).map(e=>e.tagName==='IFRAME'?e.src.split('?')[0]:e.innerText).slice(0,15))))
   const references=await page.evaluate(()=>[...document.querySelectorAll('a[href],iframe[src],img[src]')].filter(x=>x.tagName==='IFRAME'||/athanplus|prayer|masjidapp|salah|timings|namaz|iqam|calendar|mohid|masjidal|monthly|khutba|\.pdf|jumu|prayersconnect|madinaapp|joinit|mawaqit/i.test((x.innerText||'')+' '+(x.href||x.src||'')+' '+(x.alt||''))).map(x=>x.href||x.src))
   console.log('LINKS',id,JSON.stringify([...new Set(references.filter(x=>/^https?:/.test(x)).map(clean))].slice(0,12)))
   for(const [i,f] of page.frames().slice(0,14).entries()){
     if(i && /youtube|google|facebook|stripe|analytics|recaptcha|paypal|cloudflare|doubleclick|vimeo/.test(f.url()))continue
     const body=(await f.locator('body').innerText({timeout:1400}).catch(()=>'')).replace(/\s+/g,' ')
     let k=body.search(/fajr|fajar|isha\b|dhuhr|jum[u'‘’ma]+[ah]|khutb[a]|iqama/i)
     if(k<0&&i)continue
     const s=body.slice(Math.max(0,k-115),Math.max(0,k)+2600)
     console.log('BODY',id,i,clean(f.url()).slice(0,118),s)
     if(k>=0&&/fajr|fajar|dhuhr|khutba|jum/i.test(s)&&/\d:\d\d/.test(s)) {
       const lab=f.getByText(id===50?/Jummah\/Other/i:/fajr|fajar|khutba|jumu|jumma/i).first()
       await lab.scrollIntoViewIfNeeded({timeout:1900}).catch(()=>{})
       const rect=await lab.boundingBox({timeout:1300}).catch(()=>null)
       if(rect){
         const x=Math.max(0,Math.min(rect.x-100,410)), y=Math.max(0,Math.min(rect.y-105,280))
         const image=await page.screenshot({type:'jpeg',quality:51,clip:{x,y,width:700,height:550},timeout:3500})
         console.log('TABLE',id,i,image.toString('base64'))
       }
     }
   }
 }catch(e){console.log('ISSUE',id,e.message.split('\n')[0].slice(0,130))}finally{await page.close().catch(()=>{})}
}
const remaining=sites.filter((s,i)=>i%2===Number(process.env.PART))
while(remaining.length)await Promise.all(remaining.splice(0,2).map(s=>visit(...s)))
await browser.close()
