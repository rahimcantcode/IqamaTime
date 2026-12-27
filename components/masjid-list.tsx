'use client'

import { ArrowUpRight, Navigation } from 'lucide-react'
import { MasjidIqamaTime } from '@/types'
import { compareTimesAsc } from '@/scrapers/normalizeTime'
import { dallasMinutes } from '@/lib/dallas-date'

const MASJID_LABELS: Record<string, { short: string; full: string }> = {
  'EPIC Masjid':                          { short: 'EPIC',   full: 'East Plano Islamic Center' },
  'IANT':                                 { short: 'IANT',   full: 'Islamic Association of North Texas' },
  'Islamic Center of Rowlett':            { short: 'ICR',    full: 'Islamic Center of Rowlett' },
  'SMS Masjid of Sachse':                 { short: 'SMS',    full: 'Sachse Masjid of Sachse' },
  'Valley Ranch Islamic Center':          { short: 'VRIC',   full: 'Valley Ranch Islamic Center' },
  'Qalam Masjid':                          { short: 'Qalam', full: 'Qalam Masjid' },
  'Qalam Institute':                      { short: 'Qalam',  full: 'Qalam Institute' },
  'Islamic Association of Collin County': { short: 'IACC',   full: 'Islamic Association of Collin County' },
  'Masjid Yaseen':                        { short: 'Yaseen', full: 'Masjid Yaseen' },
  'American Imams Academy':               { short: 'AIA',    full: 'American Imams Academy' },
  'Islamic Center of Irving':             { short: 'ICI',    full: 'Islamic Center of Irving' },
  'Islamic Association of Allen':         { short: 'IAA',    full: 'Islamic Association of Allen' },
  'McKinney Islamic Association':         { short: 'MIA',    full: 'McKinney Islamic Association' },
  'Islamic Center of Frisco':             { short: 'ICF',    full: 'Islamic Center of Frisco' },
  'MAS Dallas':                           { short: 'MAS',    full: 'Muslim American Society Dallas' },
}

interface Props {
  iqamaTimes: MasjidIqamaTime[]
  isJummah?: boolean
  accentColor: string
}

function past(time: string) {
  const match = time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i)
  if (!match) return false
  return ((Number(match[1]) % 12) + (match[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 +
    Number(match[2]) < dallasMinutes(new Date())
}

export default function MasjidList({iqamaTimes, isJummah = false, accentColor}: Props) {
  const sorted = [...iqamaTimes].sort((a,b) =>
    Number(!!a.stale) - Number(!!b.stale) || compareTimesAsc(a.iqama,b.iqama))
  if (!sorted.length) return null
  return <ul className="schedule">
    {sorted.map(({masjid,iqama,iqama2,iqama3,isPast,stale,sourceUrl}) => {
      const label = MASJID_LABELS[masjid.name]
      const times = (isJummah ? [iqama,iqama2,iqama3] : [iqama]).filter(Boolean)
      const destination = isJummah && masjid.friday_venue || masjid.name + ', ' + masjid.city + ', TX'
      return <li key={masjid.id}>
        <a className="flex min-h-11 min-w-0 flex-1 flex-col justify-center" href={sourceUrl || masjid.website_url}
          target="_blank" rel="noopener noreferrer">
          <strong>{label?.full ?? masjid.name}</strong>
          <span>
            {label ? label.short + ' · ' : ''}{masjid.city} ·{' '}
            <span className="whitespace-nowrap">
              Source<ArrowUpRight aria-hidden="true" size={12} className="ml-0.5 inline-block align-[-1px]" />
            </span>
          </span>
          {isJummah && <span>{[masjid.friday_kind,masjid.friday_venue,masjid.friday_note].filter(Boolean).join(' · ')}</span>}
          {stale && <small>Previous day · Verify with masjid</small>}
        </a>
        <div className="flex flex-col items-end gap-1 text-right" style={{color:accentColor}}>
          {times.length ? times.map((time,i) => time &&
            <div key={i}>{(isJummah ? past(time) : isPast) && !stale && <span className="block">Past</span>}
              <b className={stale ? 'text-amber-900' : ''}>{time}</b></div>) :
            <span>Not listed</span>}
        </div>
        <a aria-label={'Directions to '+masjid.name} className="round-btn" target="_blank" rel="noopener noreferrer"
          href={'https://maps.apple.com/?daddr='+encodeURIComponent(destination)}><Navigation size={17}/></a>
      </li>
    })}
  </ul>
}
