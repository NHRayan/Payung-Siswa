// Author: Nahid Hasan Rayan (NHR)
// Admin overview: KPI cards, error list, recent job runs. Kept deliberately Linear-plain.
// Served by the existing API routes; without a database it shows the loading state honestly.
import { AdminShell } from './AdminShell'
import { OverviewScreen } from './OverviewScreen'

export default function AdminPage() {
  return (
    <AdminShell>
      <OverviewScreen />
    </AdminShell>
  )
}
