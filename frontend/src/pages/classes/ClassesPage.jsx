import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import PageHeader from '@/components/shared/PageHeader'
import ClassDialog from './ClassDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const PAGE_SIZE = 10

export default function ClassesPage() {
  const navigate = useNavigate()
  const [classes, setClasses] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteAllOpen, setDeleteAllOpen] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)

  const fetchClasses = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/classes', {
        params: { page, limit: PAGE_SIZE, search: search || undefined },
      })
      setClasses(data.classes || [])
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 })
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load classes')
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => { fetchClasses() }, [fetchClasses])

  useEffect(() => {
    const t = setTimeout(() => { setPage(1); fetchClasses() }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const handleDeleteAll = async () => {
    setDeletingAll(true)
    try {
      const { data } = await api.delete('/classes/delete-all')
      toast.success(data.message || 'All classes removed')
      setDeleteAllOpen(false)
      setPage(1)
      fetchClasses()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
    } finally {
      setDeletingAll(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Classes"
        description="Manage classes for each academic year."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setDeleteAllOpen(true)}
              disabled={pagination.total === 0}
            >
              <Trash2 className="h-4 w-4 mr-2" /> Delete all
            </Button>
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" /> New class
            </Button>
          </div>
        }
      />

      <div className="mb-4 relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by name…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-9"
        />
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Academic Year</TableHead>
              <TableHead>Class Teacher</TableHead>
              <TableHead>Capacity</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-10" /></TableCell>
                </TableRow>
              ))
            ) : classes.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                  No classes yet.
                </TableCell>
              </TableRow>
            ) : (
              classes.map((c) => (
                <TableRow
                  key={c._id}
                  className="cursor-pointer"
                  onClick={() => navigate(`/classes/${c._id}`)}
                >
                  <TableCell className="font-medium">{c.name}</TableCell>
                  <TableCell>{c.academicYear?.name || '—'}</TableCell>
                  <TableCell>{c.classTeacher?.name || '—'}</TableCell>
                  <TableCell>{c.capacity}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
        <div>{pagination.total} total · Page {pagination.page} of {pagination.pages || 1}</div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
          <Button variant="outline" size="sm" disabled={page >= (pagination.pages || 1)} onClick={() => setPage((p) => p + 1)}>Next</Button>
        </div>
      </div>

      <ClassDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        cls={null}
        onSaved={fetchClasses}
      />

      <AlertDialog open={deleteAllOpen} onOpenChange={setDeleteAllOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete all classes?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{pagination.total}</strong> class(es)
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