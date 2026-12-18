import { useState } from "react"
import { useLocation } from "react-router-dom"
import { PageContainer, Tabs } from "../ui"
import { useT } from "../../i18n/LanguageProvider"
import MasterDataAdmin from "./MasterDataAdmin"
import AdminUsers from "./AdminUsers"
import AdminEvents from "./AdminEvents"
import AdminMatches from "./AdminMatches"
import AdminReports from "./AdminReports"
import AdminContact from "./AdminContact"
import AdminFaq from "./AdminFaq"
import AdminInsights from "./AdminInsights"
import AdminStories from "./AdminStories"

// Beheerpaneel (punt 11, met Contact en FAQ uit punt 12). Alleen bereikbaar voor beheerders (zie Dashboard);
// de echte beveiliging zit in de database (is_admin() in de toegangsregels en beheerfuncties).
const TABS = ["users", "events", "stories", "matches", "reports", "contact", "faq", "insights", "masterdata"]

export default function AdminPage({ session }) {
  const { t } = useT()
  const location = useLocation()
  // Terug uit de verhaal-editor: meteen de tab Verhalen
  const [tab, setTab] = useState(TABS.includes(location.state?.tab) ? location.state.tab : "users")

  return (
    <PageContainer className="space-y-6">
      <h1 className="text-3xl font-extrabold tracking-tight">{t("admin.title")}</h1>

      <div className="overflow-x-auto">
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={TABS.map((id) => ({ id, label: t(`admin.tabs.${id}`) }))}
        />
      </div>

      {tab === "users" && <AdminUsers session={session} />}
      {tab === "events" && <AdminEvents />}
      {tab === "stories" && <AdminStories />}
      {tab === "matches" && <AdminMatches session={session} />}
      {tab === "reports" && <AdminReports session={session} />}
      {tab === "contact" && <AdminContact />}
      {tab === "faq" && <AdminFaq />}
      {tab === "insights" && <AdminInsights />}
      {tab === "masterdata" && <MasterDataAdmin />}
    </PageContainer>
  )
}
