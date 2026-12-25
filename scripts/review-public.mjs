import { chromium } from 'playwright'
import catalog from '../data/dfw.json' with {type:'json'}
const ids=[100,4,13,16,20,23,24,29,30,32,33,34,36,37,39,40,43,45,46,48,51,52,54,56,61,73,76,80]
const sites=ids.map(id=>[id,catalog.find(x=>x.id===id).url])
for(const id of [4,13,30,43,46,51]) for(const [i,url] of catalog.find(x=>x.id===id).also.entries())sites.push([id+'a'+i,url])
const browser=await chromium.launch()
async function visit(id,url) {
 const page=await browser.newPage({viewport:{width:1110,height:835},timezoneId:'America/Chicago'})
 const clean=x=>{try{let u=new URL(x);return u.origin+u.pathname+(/athanplus|masjidal|myrawdah|mohid|themasjidapp/i.test(u.hostname)?u.search.replace(/(token|key|signature|auth)=[^&]*/ig,'$1=redacted'):'')}catch{return ''}}
 try{
   const r=await page.goto(url,{timeout:22000,waitUntil:'domcontentloaded'})
   console.log('STATUS',id,r?.status(),clean(page.url()))
   if(!r?.ok())return
   await page.waitForTimeout(4500)
   const references=await page.evaluate(()=>[...document.querySelectorAll('a[href],iframe[src],img[src]')].filter(x=>x.tagName==='IFRAME'||/athanplus|prayer|masjidapp|salah|timings|namaz|iqam|calendar|mohid|masjidal|monthly|khutba|\.pdf|jumu|prayersconnect|madinaapp|joinit|mawaqit/i.test((x.innerText||'')+' '+(x.href||x.src||'')+' '+(x.alt||''))).map(x=>x.href||x.src))
   console.log('LINKS',id,JSON.stringify([...new Set(references.filter(x=>/^https?:/.test(x)).map(clean))].slice(0,12)))
   for(const [i,f] of page.frames().slice(0,14).entries()){
     if(i && /youtube|google|facebook|stripe|analytics|recaptcha|paypal|cloudflare|doubleclick|vimeo/.test(f.url()))continue
     const body=(await f.locator('body').innerText({timeout:1400}).catch(()=>'')).replace(/\s+/g,' ')
     let k=body.search(/fajr|fajar|isha\b|dhuhr|jum[u'‘’ma]+[ah]|khutb[a]|iqama/i)
     if(k<0&&i)continue
     const s=body.slice(Math.max(0,k-115),Math.max(0,k)+1190)
     console.log('BODY',id,i,clean(f.url()).slice(0,118),s)
     if(k>=0&&/fajr|fajar|dhuhr|khutba/i.test(s)&&/\d:\d\d/.test(s)) {
       const lab=f.getByText(/fajr|fajar|khutba/i).first()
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
const remaining=sites.filter((s,i)=>i%3===Number(process.env.PART))
while(remaining.length)await Promise.all(remaining.splice(0,2).map(s=>visit(...s)))
await browser.close()
