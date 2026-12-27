'use client'

import { ArrowUpRight, Navigation } from 'lucide-react'
import { MasjidIqamaTime } from '@/types'
import { compareTimesAsc } from '@/scrapers/normalizeTime'
import { dallasMinutes } from '@/lib/dallas-date'
import { parseTime } from '@/lib/prayer-utils'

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

export default function MasjidList({iqamaTimes, isJummah = false, accentColor}: Props) {
  const minute = isJummah ? dallasMinutes(new Date()) : 0
  const sorted = [...iqamaTimes].sort((a,b) =>
    Number(!!a.stale) - Number(!!b.stale) || compareTimesAsc(a.iqama,b.iqama))
  if (!sorted.length) return null
  return <ul className="schedule">
    {sorted.map(({masjid,iqama,iqama2,iqama3,isPast,stale,sourceUrl}) => {
      const label = MASJID_LABELS[masjid.name]
      const times = (isJummah ? [iqama, iqama2, iqama3] : [iqama])
        .filter((time): time is string => !!time)
        .map(time => {
          const parts = isJummah && parseTime(time.replace(/^~/, ''))
          const passed = isJummah ? !!parts && parts[0] * 60 + parts[1] < minute : isPast
          return { time, past: !stale && passed }
        })
      const allPast = times.length > 0 && times.every(t => t.past)
      const destination = isJummah && masjid.friday_venue || masjid.name + ', ' + masjid.city + ', TX'
      return <li key={masjid.id} data-past={allPast || undefined}>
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
          {times.length ? times.map(({time, past}, i) =>
            <div key={i} data-past={past || undefined}>
              <b className={stale ? 'text-amber-900' : ''}>{time}</b>
              {past && <span className="past-label">Past</span>}
            </div>
          ) : <span>Not listed</span>}
        </div>
        <a aria-label={'Directions to '+masjid.name} className="round-btn" target="_blank" rel="noopener noreferrer"
          href={'https://maps.apple.com/?daddr='+encodeURIComponent(destination)}><Navigation size={17}/></a>
      </li>
    })}
  </ul>
}
