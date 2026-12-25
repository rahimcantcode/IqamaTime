import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import sharp from 'sharp'
const browser=await chromium.launch()
const jobs=[[15,"https://www.ziaulquranmasjid.com/"],[19,"https://www.almuminmosque.org/prayertimes"],[31,"https://timing.athanplus.com/masjid/widgets/embed?theme=4&masjid_id=DAgkYeA0"],[57,"https://portal.masjidapps.com/public/readOnlySalahTimes?id=MjM1&code=NmI3ZGZlMTYtN2RlNC00NzFjLThiMGItNzI4MWZhZTUyOWQ50"],[1,'https://www.southlakemasjid.com/prayer-times']]
async function read(){
while(jobs.length){
const [id,url]=jobs.shift()
const page=await browser.newPage({timezoneId:'America/Chicago',viewport:{width:1600,height:1000}})
try{
await page.goto(url,{waitUntil:'domcontentloaded',timeout:30000});await page.waitForTimeout(4300)
if([19,15].includes(id)){
for (const img of await page.locator('img').all()){
  const box=await img.boundingBox()
  if(!box || box.width<480 || box.height<310 || box.width>780)continue
  const buf=await img.screenshot({type:'png',timeout:5000})
  const out=await sharp(buf).resize(530).jpeg({quality:80}).toBuffer()
  console.log('VERIFIED',id,createHash('sha256').update(buf).digest('hex'),out.toString('base64'))
}
}else{
const txt=(await page.locator('body').innerText()).replace(/\s+/g,' ')
console.log('TIMES',id,txt.slice(Math.max(0,txt.search(/fajr/i)-110),txt.search(/fajr/i)+580))
await page.getByText(/Jumu|Jumma/).last().evaluate(e=>e.scrollIntoView({block:'center'}),undefined,{timeout:2600}).catch(()=>{})
const buf=await page.screenshot()
console.log('VIEW',id,(await sharp(buf).resize(700).jpeg({quality:78}).toBuffer()).toString('base64'))
}
}catch(e){console.log('Problem',id,e.message.slice(0,80))}
finally{await page.close()}
}}
await Promise.all([read(),read(),read()]);await browser.close()