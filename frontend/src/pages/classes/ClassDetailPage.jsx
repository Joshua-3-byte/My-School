import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import PageHeader from '@/components/shared/PageHeader'
import ClassDialog from './ClassDialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

function DetailRow({ label, children }) {
  return (
    <div className="flex flex-col gap-1 py-3 border-b last:border-b-0">
      <span className="text-xs uppercase tracking-wide text-muted-foreground">{label}</span>
      <div className="text-sm">{children}</div>
    </div>
  )
}

export default function ClassDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [cls, setCls] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const fetchClass = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`/classes/${id}`)
      setCls(data)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load class')
      setCls(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { fetchClass() }, [fetchClass])

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/classes/delete/${cls._id}`)
      toast.success('Class deleted')
      navigate('/classes')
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

  if (!cls) {
    return (
      <div>
        <PageHeader title="Class not found" description="This class may have been removed." />
        <Button variant="outline" onClick={() => navigate('/classes')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to classes
        </Button>
      </div>
    )
  }

  const students = cls.students || []
  const subjects = cls.subjects || []

  return (
    <div>
      <PageHeader
        title={cls.name}
        description={cls.academicYear?.name ? `Academic year ${cls.academicYear.name}` : undefined}
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/classes')}>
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
        <div className="lg:col-span-1 rounded-lg border bg-card p-4">
          <h2 className="text-sm font-medium mb-2">Class details</h2>
          <DetailRow label="Class name">{cls.name}</DetailRow>
          <DetailRow label="Academic year">{cls.academicYear?.name || '—'}</DetailRow>
          <DetailRow label="Capacity">{cls.capacity ?? '—'}</DetailRow>
          <DetailRow label="Class teacher">
            {cls.classTeacher ? (
              <div className="flex flex-col">
                <span className="font-medium">{cls.classTeacher.name}</span>
                <span className="text-xs text-muted-foreground">{cls.classTeacher.email}</span>
              </div>
            ) : (
              <span className="text-muted-foreground">No teacher assigned</span>
            )}
          </DetailRow>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-medium">Subjects</h2>
              <span className="text-xs text-muted-foreground">{subjects.length} subject(s)</span>
            </div>
            {subjects.length === 0 ? (
              <p className="text-sm text-muted-foreground">No subjects assigned.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {subjects.map((s) => (
                  <span
                    key={s._id}
                    className="inline-flex items-center rounded-md border px-2.5 py-1 text-xs"
                  >
                    {s.name}
                    {s.code ? <span className="ml-1.5 text-muted-foreground">{s.code}</span> : null}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-medium">Students</h2>
              <span className="text-xs text-muted-foreground">{students.length} student(s)</span>
            </div>
            {students.length === 0 ? (
              <p className="text-sm text-muted-foreground">No students in this class.</p>
            ) : (
              <ul className="divide-y">
                {students.map((s) => (
                  <li key={s._id} className="flex items-center justify-between py-2 text-sm">
                    <span className="font-medium">{s.name}</span>
                    <span className="text-xs text-muted-foreground">{s.email}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <ClassDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        cls={cls}
        onSaved={fetchClass}
      />

      <AlertDialog open={deleteOpen} onOpenChange={(o) => !deleting && setDeleteOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete class?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{cls.name}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}