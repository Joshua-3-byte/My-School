import { useCallback, useEffect, useState } from 'react'
import { Plus, Search, MoreHorizontal, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { formatYearRange } from '@/lib/format'
import PageHeader from '@/components/shared/PageHeader'
import AcademicYearDialog from './AcademicYearDialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent,
  DropdownMenuItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

const PAGE_SIZE = 10

export default function AcademicYearsPage() {
  const [years, setYears] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingYear, setEditingYear] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)

  const fetchYears = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/academic-year', {
        params: { page, limit: PAGE_SIZE, search: search || undefined },
      })
      setYears(data.years || [])
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 })
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load academic years')
    } finally {
      setLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    fetchYears()
  }, [fetchYears])

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1)
      fetchYears()
    }, 400)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search])

  const openCreate = () => {
    setEditingYear(null)
    setDialogOpen(true)
  }

  const openEdit = (year) => {
    setEditingYear(year)
    setDialogOpen(true)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/academic-year/delete/${deleteTarget._id}`)
      toast.success('Academic year deleted')
      setDeleteTarget(null)
      fetchYears()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
      setDeleteTarget(null)
    }
  }

  return (
    <div>
      <PageHeader
        title="Academic Years"
        description="Manage the academic years used across the school."
        action={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4 mr-2" /> New academic year
          </Button>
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
              <TableHead>Range</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell></TableCell>
                </TableRow>
              ))
            ) : years.length === 0 ? (
              <TableRow>
                <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                  No academic years yet. Create the first one.
                </TableCell>
              </TableRow>
            ) : (
              years.map((y) => (
                <TableRow key={y._id}>
                  <TableCell className="font-medium">{y.name}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatYearRange(y.fromYear, y.toYear)}
                  </TableCell>
                  <TableCell>
                    {y.isCurrent ? (
                      <Badge>Current</Badge>
                    ) : (
                      <Badge variant="secondary">Archived</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => openEdit(y)}>
                          <Pencil className="h-4 w-4 mr-2" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          disabled={y.isCurrent}
                          onClick={() => setDeleteTarget(y)}
                        >
                          <Trash2 className="h-4 w-4 mr-2" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
        <div>
          {pagination.total} total · Page {pagination.page} of {pagination.pages || 1}
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline" size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <Button
            variant="outline" size="sm"
            disabled={page >= (pagination.pages || 1)}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      </div>

      <AcademicYearDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        year={editingYear}
        onSaved={fetchYears}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete academic year?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTarget?.name}</strong>. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}