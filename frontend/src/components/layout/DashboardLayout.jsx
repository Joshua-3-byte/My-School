import { Outlet } from 'react-router'
import AppSidebar from './AppSidebar'
import Topbar from './Topbar'

export default function DashboardLayout() {
  return (
    // h-screen and overflow-hidden lock the whole page to the viewport size
    <div className="h-screen w-full overflow-hidden bg-background flex flex-col md:flex-row">
      
      {/* The sidebar sits here, fixed height, no scrolling on the parent */}
      <AppSidebar />

      {/* The main content area handles its own vertical scrolling */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />
        
        {/* overflow-y-auto allows only this section to scroll */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <Outlet />
        </main>
      </div>

    </div>
  )
}