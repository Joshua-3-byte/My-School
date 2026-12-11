import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import PageHeader from '@/components/shared/PageHeader'
import SubjectDialog from './SubjectDialog'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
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

export default function SubjectDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [subject, setSubject] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editOpen, setEditOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const fetchSubject = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get(`/subjects/${id}`)
      setSubject(data)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load subject')
      setSubject(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => { fetchSubject() }, [fetchSubject])

  const handleDelete = async () => {
    setDeleting(true)
    try {
      await api.delete(`/subjects/delete/${subject._id}`)
      toast.success('Subject deleted')
      navigate('/subjects')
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

  if (!subject) {
    return (
      <div>
        <PageHeader title="Subject not found" description="This subject may have been removed." />
        <Button variant="outline" onClick={() => navigate('/subjects')}>
          <ArrowLeft className="h-4 w-4 mr-2" /> Back to subjects
        </Button>
      </div>
    )
  }

  const teachers = subject.teacher || []

  return (
    <div>
      <PageHeader
        title={subject.name}
        description={subject.code ? `Code: ${subject.code}` : undefined}
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/subjects')}>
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
          <h2 className="text-sm font-medium mb-2">Subject details</h2>
          <DetailRow label="Subject name">{subject.name}</DetailRow>
          <DetailRow label="Code"><span className="font-mono">{subject.code}</span></DetailRow>
          <DetailRow label="Status">
            <Badge variant={subject.isActive ? "outline" : "secondary"} className="font-normal">
              {subject.isActive ? "Active" : "Inactive"}
            </Badge>
          </DetailRow>
        </div>

        <div className="lg:col-span-2">
          <div className="rounded-lg border bg-card">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <h2 className="text-sm font-medium">Assigned Teachers</h2>
              <span className="text-xs text-muted-foreground">{teachers.length}</span>
            </div>
            {teachers.length === 0 ? (
              <p className="text-sm text-muted-foreground p-4">No teachers assigned to this subject.</p>
            ) : (
              <ul className="divide-y">
                {teachers.map((t) => (
                  <li key={t._id} className="flex items-center justify-between px-4 py-3">
                    <span className="text-sm font-medium">{t.name}</span>
                    <span className="text-xs text-muted-foreground">{t.email}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <SubjectDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        subject={subject}
        onSaved={fetchSubject}
      />

      <AlertDialog open={deleteOpen} onOpenChange={(o) => !deleting && setDeleteOpen(o)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete subject?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{subject.name}</strong> and remove it from all associated classes.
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