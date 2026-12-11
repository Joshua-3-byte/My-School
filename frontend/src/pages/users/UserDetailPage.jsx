import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, Pencil, Trash2, Mail, Shield, BookOpen, GraduationCap, Users } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { getInitials } from '@/lib/format'
import PageHeader from '@/components/shared/PageHeader'
import UserDialog from './UserDialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

function DetailRow({ label, icon: Icon, children }) {
  return (
    <div className="flex items-start gap-3 py-3 border-b last:border-b-0">
      {Icon && <Icon className="h-4 w-4 text-muted-foreground mt-0.5" />}
      <div className="flex flex-col gap-0.5">
        <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
        <div className="text-sm font-medium">{children}</div>
      </div>
    </div>
  )
}

export default function UserDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const fetchUser = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`/auth/${id}`) 
      setUser(data)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load user')
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { fetchUser() }, [fetchUser])

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/auth/delete/${user._id}`)
      toast.success('User deleted')
      navigate('/users')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div>
        <Skeleton className="h-8 w-48 mb-6" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (!user) {
    return (
      <div>
        <PageHeader title="User not found" description="This account may have been removed." />
        <Button variant="outline" onClick={() => navigate('/users')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to users
        </Button>
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title={user.name}
        description={`${user.role.charAt(0).toUpperCase() + user.role.slice(1)} Account`}
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/users')}>
              <ArrowLeft className="h-4 w-4 mr-2" /> Back
            </Button>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4 mr-2" /> Edit
            </Button>
            <Button variant="destructive" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="h-4 w-4 mr-2" /> Delete
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1 rounded-lg border bg-card p-4 h-fit">
          <div className="flex items-center gap-4 mb-4 pb-4 border-b">
            <Avatar className="h-12 w-12">
              <AvatarFallback className="text-lg">{getInitials(user.name)}</AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-sm font-semibold tracking-tight">Account Details</h2>
              <p className="text-xs text-muted-foreground">User ID: {user._id.slice(-6)}</p>
            </div>
          </div>
          
          <DetailRow label="Email" icon={Mail}>
            {user.email}
          </DetailRow>
          
          <DetailRow label="Role" icon={Shield}>
            <Badge variant="outline" className="capitalize">{user.role}</Badge>
          </DetailRow>
          
          <DetailRow label="Status">
            <Badge variant={user.isActive ? "outline" : "secondary"}>
              {user.isActive ? "Active" : "Inactive"}
            </Badge>
          </DetailRow>

          {user.role === 'student' && (
            <DetailRow label="Class" icon={GraduationCap}>
              {user.studentClass?.name || 'No class assigned'}
            </DetailRow>
          )}
        </div>

        <div className="lg:col-span-2 space-y-4">
          {user.role === 'teacher' && (
            <div className="rounded-lg border bg-card">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <h2 className="text-sm font-semibold tracking-tight flex items-center gap-2">
                  <BookOpen className="h-4 w-4 text-muted-foreground" /> Subjects Taught
                </h2>
                <span className="text-xs text-muted-foreground">{user.teacherSubject?.length || 0}</span>
              </div>
              {user.teacherSubject?.length === 0 ? (
                <p className="text-sm text-muted-foreground p-4">No subjects assigned.</p>
              ) : (
                <ul className="divide-y">
                  {user.teacherSubject.map((s) => (
                    <li key={s._id} className="flex items-center justify-between px-4 py-3">
                      <span className="text-sm font-medium">{s.name}</span>
                      <span className="text-xs text-muted-foreground font-mono">{s.code}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {user.role === 'student' && (
            <div className="rounded-lg border bg-card">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <h2 className="text-sm font-semibold tracking-tight flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" /> Linked Parent
                </h2>
              </div>
              {user.parent ? (
                <div className="p-4 flex items-center justify-between">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{user.parent.name}</span>
                    <span className="text-xs text-muted-foreground">{user.parent.email}</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground p-4">No parent linked to this student.</p>
              )}
            </div>
          )}

          {user.role === 'parent' && (
            <div className="rounded-lg border bg-card">
              <div className="flex items-center justify-between px-4 py-3 border-b">
                <h2 className="text-sm font-semibold tracking-tight flex items-center gap-2">
                  <Users className="h-4 w-4 text-muted-foreground" /> Linked Children
                </h2>
                <span className="text-xs text-muted-foreground">{user.children?.length || 0}</span>
              </div>
              {user.children?.length === 0 ? (
                <p className="text-sm text-muted-foreground p-4">No children linked.</p>
              ) : (
                <ul className="divide-y">
                  {user.children.map((c) => (
                    <li key={c._id} className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/users/${c._id}`)}>
                      <span className="text-sm font-medium text-primary hover:underline">{c.name}</span>
                      <span className="text-xs text-muted-foreground">{c.email}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>

      <UserDialog open={editOpen} onOpenChange={setEditOpen} user={user} onSaved={fetchUser} />

      <AlertDialog open={deleteOpen} onOpenChange={(o) => !deleting && setDeleteOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{user.name}</strong>'s account.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}