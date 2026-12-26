import { createServer } from 'node:http'
import { dallasDate } from '../lib/dallas-date'
import { inspectSchedules, expirations } from './health'
import type { MasjidWithPrayers } from '../types'

const origin='https://iqamatime-v2.vercel.app'
const host='127.0.0.1:3263'
const escapeHtml=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
async function schedules(suffix:string) {
  const res=await fetch(origin+'/api/prayers'+suffix,{redirect:'error',signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error('Unavailable')
  return await res.json() as MasjidWithPrayers[]
}
export function render(daily:MasjidWithPrayers[],extra:MasjidWithPrayers[],date:string){
  const report=inspectSchedules(daily,extra,date)
  const roster=report.status.sort((a,b)=>b.issues.length-a.issues.length||b.review.length-a.review.length||a.name.localeCompare(b.name))
  const ready=roster.filter(s=>!s.issues.length).length
  const reviews=roster.filter(s=>s.review.length>0).length
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>IqamaTime | Schedule review</title>
<style>
:root{color:#1e362a;background:#f4f4ef;font:16px/1.55 system-ui,sans-serif}body{max-width:900px;margin:4vh auto;padding:16px}
h1{letter-spacing:-.04em;line-height:1.2}header,footer{display:flex;justify-content:space-between;flex-wrap:wrap;gap:12px}
a{color:#176347}small{font-weight:600;letter-spacing:.05em}table{border-collapse:collapse;background:white;width:100%;border-radius:12px}
td,th{text-align:left;border-bottom:1px solid #dde3dc;padding:12px;font-size:14px;overflow-wrap:anywhere}
th{color:#50665b}td:first-child{font-weight:600}td:last-child{width:45%}footer{margin-top:25px}
strong{color:#a32823}.review{color:#885413}p{margin:12px 0}main{margin-top:24px}
</style><header><small>IQAMATIME / OPERATIONS</small><a href="/">Refresh data</a></header>
<h1>Schedule review</h1><p>Dallas · ${date} · Checked ${new Date().toLocaleTimeString('en-US',{timeZone:'America/Chicago'})}</p>
<p><b>${ready} of ${roster.length} schedules current</b> · ${reviews} to review</p>
${expirations(date).map(item=>'<p class="review">'+escapeHtml(item)+'</p>').join('')}
<main><table><thead><tr><th>Masjid</th><th>Coverage</th><th>Check</th></tr></thead><tbody>
${roster.map(s=>'<tr><td>'+escapeHtml(s.name)+'</td><td>'+(s.only?'Friday':'Daily')+'</td><td>'+
 (s.issues.length?'<strong>'+escapeHtml(s.issues.join(' · '))+'</strong> ':'')+
 (s.review.length?'<span class="review">'+escapeHtml(s.review.join(' · '))+'</span>':s.issues.length?'':'Current')+'</td></tr>').join('')}
</tbody></table></main><footer><a href="https://github.com/rahimcantcode/IqamaTime/actions">Public checks</a>
<a href="${origin}">Production</a></footer></html>`
}
if(process.argv[1]?.endsWith('/dashboard.ts')){
  createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
    if(req.headers.host!==host || req.method!=='GET' || req.url!=='/'){res.writeHead(404).end();return}
    try {
      const [daily,extra]=await Promise.all([schedules(''),schedules('?schedule=friday-only')])
      const body=render(daily,extra,dallasDate())
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'}).end(body)
    } catch {res.writeHead(503).end('Production could not be verified. Check GitHub Actions.')}
  }).listen(3263,'127.0.0.1',()=>console.log('Local dashboard http://'+host))
}
