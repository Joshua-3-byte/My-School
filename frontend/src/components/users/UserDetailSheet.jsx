import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import {
  User as UserIcon, Mail, Shield, ChevronLeft, Users, BookOpen,
  CheckCircle2, XCircle, ExternalLink,
} from 'lucide-react'
import api from '@/lib/api'
import { getInitials } from '@/lib/format'
import {
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'

// Renders one user's full details. `initialUser` is the row we clicked.
// Internally keeps a history stack so "Open parent" / "Open student"
// navigates the sheet to that user's view, with a Back button.
export default function UserDetailSheet({ open, onOpenChange, initialUser }) {
  const [history, setHistory] = useState([]) // [{ user, loading }]
  const [current, setCurrent] = useState(null)
  const [loading, setLoading] = useState(false)

  // Seed the drawer with the row we clicked
  useEffect(() => {
    if (open && initialUser) {
      setHistory([])
      setCurrent(initialUser)
      setLoading(false)
    }
    if (!open) {
      setHistory([])
      setCurrent(null)
      setLoading(false)
    }
  }, [open, initialUser])

  const navigateTo = async (userIdOrUser) => {
    // If we got a full object already, just push
    if (typeof userIdOrUser === 'object' && userIdOrUser._id) {
      setHistory((h) => [...h, current])
      setCurrent(userIdOrUser)
      return
    }

    // Otherwise fetch by ID
    setLoading(true)
    try {
      // Re-use the list endpoint with a search by id is not available.
      // We'll ask the list endpoint for the role scope and find by id.
      // Simplest: use search by email — but we only have id here.
      // Fallback: hit the list endpoint without filter and find by id.
      // For our scale this is fine; if you grow, add GET /api/auth/:id.
      const { data } = await api.get('/auth', { params: { limit: 500 } })
      const found = (data.users || []).find((u) => u._id === userIdOrUser)
      if (found) {
        setHistory((h) => [...h, current])
        setCurrent(found)
      }
    } catch {
      // silent — the badge just won't update
    } finally {
      setLoading(false)
    }
  }

  const goBack = () => {
    setHistory((h) => {
      if (h.length === 0) return h
      const prev = h[h.length - 1]
      setCurrent(prev)
      return h.slice(0, -1)
    })
  }

  const user = current
  const isStudent = user?.role === 'student'
  const isParent = user?.role === 'parent'
  const isTeacher = user?.role === 'teacher'

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <div className="flex items-center gap-2">
            {history.length > 0 && (
              <Button variant="ghost" size="icon" onClick={goBack} className="-ml-2">
                <ChevronLeft className="h-4 w-4" />
              </Button>
            )}
            <SheetTitle>User details</SheetTitle>
          </div>
          <SheetDescription>
            {history.length > 0 ? 'Navigated from a linked user' : 'Full profile information'}
          </SheetDescription>
        </SheetHeader>

        {!user ? (
          <div className="space-y-3 py-6">
            <Skeleton className="h-16 w-16 rounded-full" />
            <Skeleton className="h-6 w-40" />
            <Skeleton className="h-4 w-64" />
          </div>
        ) : (
          <div className="space-y-6 py-4">
            {/* Header */}
            <div className="flex items-center gap-4">
              <Avatar className="h-16 w-16">
                <AvatarFallback className="text-lg">
                  {getInitials(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="font-semibold text-lg truncate">{user.name}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline" className="capitalize">{user.role}</Badge>
                  {user.isActive ? (
                    <Badge className="gap-1">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </Badge>
                  ) : (
                    <Badge variant="secondary" className="gap-1">
                      <XCircle className="h-3 w-3" /> Inactive
                    </Badge>
                  )}
                </div>
              </div>
            </div>

            <Separator />

{/* Basic fields */}
<div className="space-y-3">
  <FieldRow icon={Mail} label="Email" value={user.email} />
  <FieldRow icon={Shield} label="Role" value={user.role} capitalize />
  <FieldRow
    icon={CheckCircle2}
    label="Status"
    value={user.isActive ? 'Active' : 'Inactive'}
  />
  {user.role === 'student' && (
    <FieldRow
      icon={Users}
      label="Class"
      value={
        typeof user.studentClass === 'object'
          ? user.studentClass.name
          : 'Not assigned'
      }
    />
  )}
</div>

            {/* Role-specific sections */}
            {isStudent && (
              <>
                <Separator />
                <section>
                  <h4 className="text-sm font-semibold mb-3">Parent / Guardian</h4>
                  {user.parent && typeof user.parent === 'object' ? (
                    <div className="rounded-lg border p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium truncate">{user.parent.name}</p>
                          <p className="text-sm text-muted-foreground truncate">
                            {user.parent.email}
                          </p>
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigateTo(user.parent)}
                        >
                          Open <ExternalLink className="h-3 w-3 ml-1" />
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">
                      No parent linked. Edit this student to link one.
                    </p>
                  )}
                </section>
              </>
            )}

            {isParent && (
              <>
                <Separator />
                <section>
                  <h4 className="text-sm font-semibold mb-3">
                    Children {Array.isArray(user.children) && `(${user.children.length})`}
                  </h4>
                  {Array.isArray(user.children) && user.children.length > 0 ? (
                    <div className="space-y-2">
                      {user.children.map((child) => (
                        <div key={child._id} className="rounded-lg border p-3">
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-medium truncate">{child.name}</p>
                              <p className="text-sm text-muted-foreground truncate">
                                {child.email}
                              </p>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => navigateTo(child)}
                            >
                              Open <ExternalLink className="h-3 w-3 ml-1" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">
                      No children linked yet. Link them from a student's profile.
                    </p>
                  )}
                </section>
              </>
            )}

            {isTeacher && (
              <>
                <Separator />
                <section>
                  <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                    <BookOpen className="h-4 w-4" /> Subjects taught
                  </h4>
                  {Array.isArray(user.teacherSubject) && user.teacherSubject.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {user.teacherSubject.map((s) => (
                        <Badge key={s._id || s} variant="secondary">
                          {typeof s === 'object' ? `${s.name} (${s.code})` : String(s)}
                        </Badge>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground italic">
                      No subjects assigned.
                    </p>
                  )}
                </section>
              </>
            )}

            <Separator />
            <div className="text-xs text-muted-foreground space-y-1">
              {user.createdAt && (
                <p>Created: {new Date(user.createdAt).toLocaleString()}</p>
              )}
              {user.updatedAt && (
                <p>Updated: {new Date(user.updatedAt).toLocaleString()}</p>
              )}
              <p>ID: {user._id}</p>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function FieldRow({ icon: Icon, label, value, capitalize }) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className={`text-sm break-all ${capitalize ? 'capitalize' : ''}`}>
          {value ?? '—'}
        </p>
      </div>
    </div>
  )
}