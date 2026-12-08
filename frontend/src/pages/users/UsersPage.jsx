import { useCallback, useEffect, useState } from 'react'
import {
  Plus, Search, MoreHorizontal, Pencil, Trash2, Upload, Users as UsersIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { getInitials } from '@/lib/format'
import { useAuth } from '@/context/AuthContext'
import PageHeader from '@/components/shared/PageHeader'
import UserDialog from './UserDialog'
import ImportUsersDialog from './ImportUsersDialog'
import UserDetailSheet from '@/components/users/UserDetailSheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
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

export default function UsersPage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'

  const [users, setUsers] = useState([])
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [classFilter, setClassFilter] = useState('all')
  const [classes, setClasses] = useState([])
  const [page, setPage] = useState(1)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [detailOpen, setDetailOpen] = useState(false)
  const [detailUser, setDetailUser] = useState(null)

  // Load class list once (only needed when viewing students)
  useEffect(() => {
    ;(async () => {
      try {
        const { data } = await api.get('/classes', { params: { limit: 100 } })
        setClasses(data.classes || [])
      } catch {
        // teacher without permission — ignore
      }
    })()
  }, [])

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/auth', {
        params: {
          page,
          limit: PAGE_SIZE,
          search: debouncedSearch || undefined,
          role: roleFilter === 'all' ? undefined : roleFilter,
          studentClass: classFilter === 'all' ? undefined : classFilter,
        },
      })
      setUsers(data.users || [])
      setPagination(data.pagination || { page: 1, pages: 1, total: 0 })
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [page, debouncedSearch, roleFilter, classFilter, reloadKey])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 400)
    return () => clearTimeout(t)
  }, [search])

  const handleRoleChange = (v) => {
    setRoleFilter(v)
    setClassFilter('all')
    setPage(1)
  }

  const handleClassChange = (v) => {
    setClassFilter(v)
    setPage(1)
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/auth/delete/${deleteTarget._id}`)
      toast.success('User deleted')
      setDeleteTarget(null)
      setReloadKey((k) => k + 1)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
      setDeleteTarget(null)
    }
  }

  const openDetail = (u) => {
    setDetailUser(u)
    setDetailOpen(true)
  }

  const isStudent = roleFilter === 'student'

  return (
    <div>
      <PageHeader
        title="Users"
        description="Manage admins, teachers, students, and parents."
        action={
          isAdmin && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setImportOpen(true)}>
                <Upload className="h-4 w-4 mr-2" /> Import Excel
              </Button>
              <Button onClick={() => { setEditing(null); setDialogOpen(true) }}>
                <Plus className="h-4 w-4 mr-2" /> New user
              </Button>
            </div>
          )
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <Select value={roleFilter} onValueChange={handleRoleChange}>
          <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All roles</SelectItem>
            <SelectItem value="admin">Admin</SelectItem>
            <SelectItem value="teacher">Teacher</SelectItem>
            <SelectItem value="student">Student</SelectItem>
            <SelectItem value="parent">Parent</SelectItem>
          </SelectContent>
        </Select>

        {isStudent && (
          <Select value={classFilter} onValueChange={handleClassChange}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Filter by class">
                {(value) =>
                  value === 'all'
                    ? 'All classes'
                    : classes.find((c) => c._id === value)?.name ?? 'Filter by class'
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All classes</SelectItem>
              {classes.map((c) => (
                <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Linked</TableHead>
              <TableHead>Status</TableHead>
              {isAdmin && <TableHead className="w-12"></TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-8 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  {isAdmin && <TableCell></TableCell>}
                </TableRow>
              ))
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isAdmin ? 7 : 6} className="text-center py-8 text-muted-foreground">
                  No users found.
                </TableCell>
              </TableRow>
            ) : (
              users.map((u) => {
                const className =
                  typeof u.studentClass === 'object'
                    ? u.studentClass?.name
                    : null
                return (
                  <TableRow
                    key={u._id}
                    onClick={() => openDetail(u)}
                    className="cursor-pointer hover:bg-accent/50"
                  >
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-8 w-8">
                          <AvatarFallback>{getInitials(u.name)}</AvatarFallback>
                        </Avatar>
                        <span className="font-medium">{u.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-muted-foreground">{u.email}</TableCell>
                    <TableCell><Badge variant="outline" className="capitalize">{u.role}</Badge></TableCell>
                    <TableCell>
                      {u.role === 'student' && className ? (
                        <Badge variant="secondary">{className}</Badge>
                      ) : (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-sm">
                      {u.role === 'student' && u.parent?.name && (
                        <span className="text-muted-foreground">
                          Parent: <span className="text-foreground">{u.parent.name}</span>
                        </span>
                      )}
                      {u.role === 'parent' && Array.isArray(u.children) && u.children.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-muted-foreground">
                          <UsersIcon className="h-3 w-3" />
                          {u.children.length} child{u.children.length !== 1 ? 'ren' : ''}
                        </span>
                      )}
                      {u.role === 'parent' && (!u.children || u.children.length === 0) && (
                        <span className="text-muted-foreground text-xs">No children</span>
                      )}
                      {u.role === 'student' && !u.parent?.name && (
                        <span className="text-muted-foreground text-xs">—</span>
                      )}
                      {u.role !== 'student' && u.role !== 'parent' && (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {u.isActive ? <Badge>Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                    </TableCell>
                    {isAdmin && (
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger
                            render={
                              <Button variant="ghost" size="icon" className="h-8 w-8">
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            }
                          />
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => { setEditing(u); setDialogOpen(true) }}>
                              <Pencil className="h-4 w-4 mr-2" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-destructive focus:text-destructive"
                              onClick={() => setDeleteTarget(u)}
                            >
                              <Trash2 className="h-4 w-4 mr-2" /> Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    )}
                  </TableRow>
                )
              })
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

      {isAdmin && (
        <UserDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          user={editing}
          onSaved={() => setReloadKey((k) => k + 1)}
        />
      )}

      {isAdmin && (
        <ImportUsersDialog
          open={importOpen}
          onOpenChange={setImportOpen}
          onImported={() => setReloadKey((k) => k + 1)}
        />
      )}

      <UserDetailSheet
        open={detailOpen}
        onOpenChange={setDetailOpen}
        initialUser={detailUser}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete user?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTarget?.name}</strong>'s account.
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