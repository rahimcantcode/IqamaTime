import sharp from 'sharp'
import { readdirSync } from 'node:fs'
const names = readdirSync('audit').filter(x=>x.endsWith('.jpg')).sort((a,b)=>parseInt(a)-parseInt(b))
for (let i=0;i<names.length;i+=6){
const group=names.slice(i,i+6)
const photos=await Promise.all(group.map(async (name,j)=>({input:await sharp('audit/'+name).resize(430,305,{fit:'contain'}).toBuffer(),left:(j%2)*430,top:Math.floor(j/2)*305})))
const out=await sharp({create:{width:860,height:Math.ceil(group.length/2)*305,channels:3,background:'white'}}).composite(photos).webp({quality:64}).toBuffer()
console.log('SHEET',group.join(','),out.toString('base64'))
}