import { NavLink, useLocation } from 'react-router'
import { useState, useEffect } from 'react'
import {
  LayoutDashboard, CalendarRange, Users, BookOpen, GraduationCap,
  ClipboardList, CalendarDays, History, Menu, BarChart, Upload, FileSpreadsheet, ChevronDown, FileText
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet'

export default function AppSidebar() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <aside className="hidden md:flex md:w-64 md:flex-col border-r bg-sidebar text-sidebar-foreground h-full overflow-y-auto shrink-0">
        <Brand />
        <NavList />
      </aside>

      <div className="md:hidden">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <Button variant="ghost" size="icon" className="fixed top-3 left-3 z-40" aria-label="Open menu">
                <Menu className="h-5 w-5" />
              </Button>
            }
          />
          <SheetContent side="left" className="p-0 w-64">
            <Brand />
            <NavList onNavigate={() => setOpen(false)} />
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}

function NavList({ onNavigate }) {
  const { user } = useAuth()
  const location = useLocation()
  
  const isResultsPath = ['/results', '/offline-results', '/broadsheet', '/report-card'].some(p => location.pathname.startsWith(p))
  const [resultsOpen, setResultsOpen] = useState(isResultsPath)

  const navItems = [
    { to: '/dashboard',      label: 'Dashboard',      icon: LayoutDashboard, roles: ['admin', 'teacher', 'student', 'parent'] },
    { to: '/academic-years', label: 'Academic Years', icon: CalendarRange,   roles: ['admin'] },
    { to: '/classes',        label: 'Classes',        icon: GraduationCap,   roles: ['admin'] },
    { to: '/subjects',       label: 'Subjects',       icon: BookOpen,        roles: ['admin', 'teacher'] },
    { to: '/users',          label: 'Users',          icon: Users,           roles: ['admin'] },
    { to: '/exams',          label: 'Exams',          icon: ClipboardList,   roles: ['admin', 'teacher', 'student'] },
  ]

  const resultsItems = [
    { to: '/results',         label: 'Assignments', icon: BarChart, roles: ['admin', 'teacher', 'student'] },
    { to: '/offline-results', label: 'Exams (Upload)', icon: Upload,   roles: ['admin', 'teacher'] },
    { to: '/broadsheet',      label: 'Broadsheet',  icon: FileSpreadsheet, roles: ['admin', 'teacher'] },
    { to: '/report-card',     label: 'Report Card', icon: FileText, roles: ['admin', 'teacher', 'student'] },
  ]

  const bottomItems = [
    { to: '/timetable',  label: 'Timetable',    icon: CalendarDays, roles: ['admin', 'teacher', 'student'] },
    { to: '/activities', label: 'Activity Log', icon: History,      roles: ['admin', 'teacher'] },
  ]

  const canSeeResults = resultsItems.some(i => i.roles.includes(user?.role))
  const linkClass = ({ isActive }) => cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground', isActive && 'bg-accent text-accent-foreground font-medium')

  return (
    <nav className="flex flex-col gap-1 p-3">
      {navItems.filter(n => n.roles.includes(user?.role)).map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
          <Icon className="h-4 w-4" />
          <span>{label}</span>
        </NavLink>
      ))}

      {canSeeResults && (
        <div className="flex flex-col">
          <button
            onClick={() => setResultsOpen(!resultsOpen)}
            className={cn('flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors hover:bg-accent hover:text-accent-foreground', resultsOpen && 'bg-accent/50')}
          >
            <div className="flex items-center gap-3"><BarChart className="h-4 w-4" /><span>Results</span></div>
            <ChevronDown className={cn('h-4 w-4 transition-transform', resultsOpen && 'rotate-180')} />
          </button>
          
          {resultsOpen && (
            <div className="flex flex-col gap-1 pl-6 mt-1 border-l ml-5">
              {resultsItems.filter(n => n.roles.includes(user?.role)).map(({ to, label, icon: Icon }) => (
                <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
                  <Icon className="h-4 w-4" />
                  <span>{label}</span>
                </NavLink>
              ))}
            </div>
          )}
        </div>
      )}

      {bottomItems.filter(n => n.roles.includes(user?.role)).map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} onClick={onNavigate} className={linkClass}>
          <Icon className="h-4 w-4" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}

function Brand() {
  return (
    <div className="px-4 py-4 border-b">
      <div className="font-semibold tracking-tight">School MS</div>
      <div className="text-xs text-muted-foreground">Management System</div>
    </div>
  )
}