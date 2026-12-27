import { dashboardData } from '@/lib/public-data'
import Dashboard from '@/components/dashboard'

export const dynamic = 'force-dynamic'

export default async function HomePage() {
  return <Dashboard {...await dashboardData()} />
}
