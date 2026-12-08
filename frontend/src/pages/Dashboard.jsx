import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import api from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Users, GraduationCap, ClipboardList, BookOpen, CalendarClock,
  Activity, UserPlus, FileSpreadsheet, School, ArrowRight, Award,
} from 'lucide-react'

function StatCard({ icon: Icon, label, value, hint }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{label}</CardTitle>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold">{value ?? '—'}</div>
        {hint && <p className="text-xs text-muted-foreground mt-1">{hint}</p>}
      </CardContent>
    </Card>
  )
}

export default function Dashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let mounted = true
    ;(async () => {
      try {
        const { data } = await api.get('/dashboard/stats')
        if (mounted) setStats(data)
      } catch (err) {
        if (mounted) setError(err?.response?.data?.message || 'Failed to load stats')
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    return () => { mounted = false }
  }, [])

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (error) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-destructive">{error}</CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Welcome, {user?.name?.split(' ')[0] || 'User'}
        </h1>
        <p className="text-sm text-muted-foreground capitalize">{user?.role}</p>
      </div>

      {user?.role === 'admin' && <AdminDashboard stats={stats} />}
      {user?.role === 'teacher' && <TeacherDashboard stats={stats} />}
      {user?.role === 'student' && <StudentDashboard stats={stats} />}
      {user?.role === 'parent' && <ParentDashboard stats={stats} />}
    </div>
  )
}

/* -------------------- ADMIN -------------------- */
function AdminDashboard({ stats }) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Users} label="Students" value={stats.totalStudents} />
        <StatCard icon={GraduationCap} label="Teachers" value={stats.totalTeachers} />
        <StatCard icon={School} label="Classes" value={stats.totalClasses} />
        <StatCard icon={ClipboardList} label="Active Exams" value={stats.activeExams} />
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Results Uploaded</CardTitle>
            <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.resultsUploaded ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">across all classes & terms</p>
            <Link to="/broadsheet" className="text-xs text-primary hover:underline mt-2 inline-flex items-center gap-1">
              View broadsheet <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Ungraded Submissions</CardTitle>
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.ungradedSubs ?? 0}</div>
            <p className="text-xs text-muted-foreground mt-1">across all online exams</p>
            <Link to="/results" className="text-xs text-primary hover:underline mt-2 inline-flex items-center gap-1">
              Open results <ArrowRight className="h-3 w-3" />
            </Link>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium">Recently Added</CardTitle>
            <UserPlus className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {stats.recentUsers?.length ? (
              <ul className="space-y-1.5 text-sm">
                {stats.recentUsers.map((u) => (
                  <li key={u._id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{u.name}</span>
                    <Badge variant="outline" className="capitalize shrink-0">{u.role}</Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No recent users.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-4 w-4" /> Recent Activity
          </CardTitle>
        </CardHeader>
        <CardContent>
          {stats.recentActivity?.length ? (
            <ul className="space-y-2 text-sm">
              {stats.recentActivity.map((line, i) => (
                <li key={i} className="text-muted-foreground">{line}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No recent activity.</p>
          )}
        </CardContent>
      </Card>
    </>
  )
}

/* -------------------- TEACHER -------------------- */
function TeacherDashboard({ stats }) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={BookOpen} label="My Classes" value={stats.myClassesCount} />
        <StatCard icon={ClipboardList} label="My Exams" value={stats.myExamsCount} />
        <StatCard icon={ClipboardList} label="Pending Grading" value={stats.pendingGrading} />
        <StatCard icon={CalendarClock} label="Upcoming Exams" value={stats.upcomingExams?.length || 0} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">My Subjects</CardTitle></CardHeader>
          <CardContent>
            {stats.mySubjects?.length ? (
              <div className="flex flex-wrap gap-2">
                {stats.mySubjects.map((s) => (
                  <Badge key={s._id} variant="outline">{s.name}</Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">No subjects assigned yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">My Upcoming Exams</CardTitle></CardHeader>
          <CardContent>
            {stats.upcomingExams?.length ? (
              <ul className="space-y-2 text-sm">
                {stats.upcomingExams.map((e) => (
                  <li key={e._id} className="flex items-center justify-between gap-2">
                    <Link to={`/exams/${e._id}/responses`} className="hover:underline truncate">
                      {e.title} <span className="text-muted-foreground">· {e.class}</span>
                    </Link>
                    <span className="text-xs text-muted-foreground shrink-0">{e.dueDate}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No upcoming exams.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}

/* -------------------- STUDENT -------------------- */
function StudentDashboard({ stats }) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <StatCard icon={School} label="My Class" value={stats.className} />
        <StatCard icon={ClipboardList} label="Pending Assignments" value={stats.pendingAssignments} />
        <StatCard icon={CalendarClock} label="Next Exam" value={stats.nextExam} hint={stats.nextExamDate} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Award className="h-4 w-4" /> Latest Results
          </CardTitle>
        </CardHeader>
        <CardContent>
          {stats.latestResults?.length ? (
            <ul className="space-y-2 text-sm">
              {stats.latestResults.map((r) => (
                <li key={r._id} className="flex items-center justify-between gap-2">
                  <span>{r.subject} <span className="text-muted-foreground">· {r.term}</span></span>
                  <span className="font-medium">
                    {r.score}/{r.totalPoints}
                    {r.subBand && <Badge variant="outline" className="ml-2">{r.subBand}</Badge>}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No results yet.</p>
          )}
          <div className="flex gap-3 mt-4">
            <Button variant="outline" size="sm" asChild>
              <Link to="/results">My Results</Link>
            </Button>
            <Button variant="outline" size="sm" asChild>
              <Link to="/report-card">Report Card</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </>
  )
}

/* -------------------- PARENT -------------------- */
function ParentDashboard({ stats }) {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <StatCard icon={Users} label="My Children" value={stats.childrenCount} />
        <StatCard icon={ClipboardList} label="Upcoming Exams" value={stats.upcomingExams?.length || 0} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-sm">My Children</CardTitle></CardHeader>
          <CardContent>
            {stats.children?.length ? (
              <ul className="space-y-2 text-sm">
                {stats.children.map((c) => (
                  <li key={c._id}>
                    <div className="font-medium">{c.name}</div>
                    <div className="text-xs text-muted-foreground">{c.class} · {c.email}</div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No children linked.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-sm">Upcoming Exams</CardTitle></CardHeader>
          <CardContent>
            {stats.upcomingExams?.length ? (
              <ul className="space-y-2 text-sm">
                {stats.upcomingExams.map((e) => (
                  <li key={e._id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{e.title} <span className="text-muted-foreground">· {e.class}</span></span>
                    <span className="text-xs text-muted-foreground shrink-0">{e.dueDate}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No upcoming exams.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  )
}