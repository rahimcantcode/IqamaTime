import {chromium} from 'playwright'
import {load} from 'cheerio'
import sharp from 'sharp'
const browser=await chromium.launch()
const urls=["https://www.bic-dfw.com/prayer-schedule","https://www.maktabfoundation.org/","https://rockwallmasjid.org/","https://sufaraacenter.org/","https://www.masjidesajideen.org/","https://dallasmasjid.org/prayer"]
await Promise.all(urls.map(async (url,i)=>{
const page=await browser.newPage({timezoneId:'America/Chicago',viewport:{width:1600,height:1000}})
try{
const resp=await page.goto(url,{waitUntil:'commit',timeout:27000})
console.log('GOT',i,resp.status())
if(false){
const $=load(await resp.text())
$('script,svg,style,noscript').remove()
const str=$('body').find('*').contents().filter((_,n)=>n.type==='text').map((_,n)=>$(n).text()).get().join(' ').replace(/\s+/g,' ')
console.log('RAW',i,str.slice(0,1050),str.match(/.{0,50}(?:jum|khut).{0,110}/ig),$('select').map((_,el)=>$(el).find('option[selected]').text()).get())
}
await page.waitForTimeout(7000)
for(const frame of page.frames()){
const t=(await frame.locator('body').innerText({timeout:2000}).catch(()=>'')).replace(/\s+/g,' ')
console.log('READ',i,frame.url().split('?')[0].slice(0,88),t.slice(Math.max(0,t.search(/fajr|iqama|timings/i)-110),Math.max(0,t.search(/fajr|iqama|timings/i)-110)+940))
}
await page.getByText(/fajr|iqama/i).first().scrollIntoViewIfNeeded({timeout:1200}).catch(()=>{})
const pic=await sharp(await page.screenshot({timeout:4200})).resize(800).jpeg({quality:76}).toBuffer()
console.log('INSPECT',i,pic.toString('base64'))
}catch(e){console.warn('FAILED',i,e.message.slice(0,160))}finally{await page.close()}
}))
await browser.close()