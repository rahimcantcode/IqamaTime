import { scrapeICR    } from './icr'
import { scrapeEPIC   } from './epic'
import { scrapeAIA    } from './aia'
import { scrapeSMS    } from './sms'
import { scrapeVRIC   } from './vric'
import { scrapeQalam  } from './qalam'
import { scrapeIACC   } from './iacc'
import { scrapeYaseen } from './yaseen'
import { scrapeIANT   } from './iant'
import { scrapeICI    } from './ici'
import { scrapeMAS    } from './mas'
import { scrapeAllen  } from './allen'
import { scrapeMIA    } from './mia'
import { scrapeFrisco } from './frisco'

export interface ScraperDef {
  name: string
  fn: () => Promise<void>
}

export const SCRAPERS: ScraperDef[] = [
  { name: 'ICR',    fn: scrapeICR    },
  { name: 'EPIC',   fn: scrapeEPIC   },
  { name: 'AIA',    fn: scrapeAIA    },
  { name: 'SMS',    fn: scrapeSMS    },
  { name: 'VRIC',   fn: scrapeVRIC   },
  { name: 'Qalam',  fn: scrapeQalam  },
  { name: 'IACC',   fn: scrapeIACC   },
  { name: 'Yaseen', fn: scrapeYaseen },
  { name: 'IANT',   fn: scrapeIANT   },
  { name: 'ICI',    fn: scrapeICI    },
  { name: 'MAS',    fn: scrapeMAS    },
  { name: 'Allen',  fn: scrapeAllen  },
  { name: 'MIA',    fn: scrapeMIA    },
  { name: 'Frisco', fn: scrapeFrisco },
]
