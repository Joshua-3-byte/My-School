import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, MoreHorizontal, Pencil, Trash2, BookOpen, Users } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import PageHeader from '@/components/shared/PageHeader'
import SubjectDialog from './SubjectDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Badge } from '@/components/ui/badge'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const PAGE_SIZE = 12 // Slightly higher for grid layout

export default function SubjectsPage() {
  const [subjects, setSubjects] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteAllOpen, setDeleteAllOpen] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)

  const fetchSubjects = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/subjects', {
        params: { page, limit: PAGE_SIZE, search: search || undefined },
      })
      setSubjects(data.subjects || [])
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 })
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load subjects')
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => { fetchSubjects() }, [fetchSubjects])
  
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); fetchSubjects() }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/subjects/delete/${deleteTarget._id}`)
      toast.success('Subject deleted')
      setDeleteTarget(null)
      fetchSubjects()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
      setDeleteTarget(null)
    }
  }

  const handleDeleteAll = async () => {
    setDeletingAll(true)
    try {
      const { data } = await api.delete('/subjects/delete-all')
      toast.success(data.message || 'All subjects removed')
      setDeleteAllOpen(false)
      setPage(1)
      fetchSubjects()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
    } finally {
      setDeletingAll(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Subjects"
        description="Manage the subjects taught in the school."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setDeleteAllOpen(true)}
              disabled={pagination.total === 0}
            >
              <Trash2 className="h-4 w-4 mr-2" /> Delete all
            </Button>
            <Button onClick={() => { setEditing(null); setDialogOpen(true) }}>
              <Plus className="h-4 w-4 mr-2" /> New subject
            </Button>
          </div>
        }
      />

      <div className="mb-6 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name or code…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="rounded-xl border bg-card p-5 h-[160px] flex flex-col justify-between">
              <div>
                <Skeleton className="h-6 w-32 mb-2" />
                <Skeleton className="h-4 w-16" />
              </div>
              <Skeleton className="h-8 w-full" />
            </div>
          ))}
        </div>
      ) : subjects.length === 0 ? (
        <div className="rounded-xl border bg-card p-12 text-center">
          <BookOpen className="h-10 w-10 text-muted-foreground mx-auto mb-4 opacity-20" />
          <h3 className="text-lg font-medium">No subjects found</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {search ? 'Try adjusting your search.' : 'Get started by creating a new subject.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {subjects.map((s) => (
            <div
              key={s._id}
              className="group relative rounded-xl border bg-card p-5 transition-all hover:shadow-md hover:border-border/80 flex flex-col justify-between min-h-[170px]"
            >
              <div>
                <div className="flex items-start justify-between">
                  <div className="space-y-1 pr-6">
                    <h3 className="font-semibold text-base leading-tight truncate">{s.name}</h3>
                    <span className="inline-flex items-center rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
                      {s.code}
                    </span>
                  </div>
                  
                  {/* Actions Menu */}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => { setEditing(s); setDialogOpen(true) }}>
                        <Pencil className="h-4 w-4 mr-2" /> Edit
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={() => setDeleteTarget(s)}
                      >
                        <Trash2 className="h-4 w-4 mr-2" /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="mt-5 flex items-start gap-2 text-sm text-muted-foreground">
                  <Users className="h-4 w-4 mt-0.5 shrink-0 opacity-70" />
                  <div className="line-clamp-2 leading-relaxed">
                    {s.teacher?.length
                      ? s.teacher.map((t) => t.name).join(', ')
                      : 'No teachers assigned'}
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t flex items-center justify-between">
                <span className="text-xs text-muted-foreground">Status</span>
                {s.isActive ? (
                  <Badge variant="outline" className="text-emerald-600 border-emerald-200 bg-emerald-50">Active</Badge>
                ) : (
                  <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {!loading && subjects.length > 0 && (
        <div className="flex items-center justify-between mt-8 text-sm text-muted-foreground">
          <div>{pagination.total} total · Page {pagination.page} of {pagination.pages || 1}</div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
            <Button variant="outline" size="sm" disabled={page >= (pagination.pages || 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}

      <SubjectDialog open={dialogOpen} onOpenChange={setDialogOpen} subject={editing} onSaved={fetchSubjects} />

      {/* Delete One */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete subject?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTarget?.name}</strong>.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete All */}
      <AlertDialog open={deleteAllOpen} onOpenChange={setDeleteAllOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all subjects?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{pagination.total}</strong> subject(s)
              and cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletingAll}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteAll} disabled={deletingAll}>
              {deletingAll ? 'Deleting…' : 'Delete all'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}