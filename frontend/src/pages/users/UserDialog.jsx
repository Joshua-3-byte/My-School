import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import api from '@/lib/api'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'

const baseSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  email: z.string().email('Valid email required'),
  password: z.string().optional(),
  role: z.enum(['admin', 'teacher', 'student', 'parent']),
  studentClass: z.string().optional(),
  parent: z.string().optional(),
  isActive: z.boolean(),
})

const createSchema = baseSchema.refine(
  (d) => (d.password || '').length >= 6,
  { message: 'Password must be at least 6 characters', path: ['password'] }
)

const editSchema = baseSchema

const ROLE_LABELS = {
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
  parent: 'Parent',
}

export default function UserDialog({ open, onOpenChange, user, onSaved }) {
  const isEdit = Boolean(user)
  const [submitting, setSubmitting] = useState(false)
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [parents, setParents] = useState([])
  const [selectedSubjects, setSelectedSubjects] = useState([])

  const schema = isEdit ? editSchema : createSchema

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '', email: '', password: '', role: 'student',
      studentClass: '', parent: '', isActive: true,
    },
  })

  const formRef = useRef(form)
  formRef.current = form
  const role = form.watch('role')
  const studentClass = form.watch('studentClass')
  const parentId = form.watch('parent')

  // Load options
  useEffect(() => {
    if (!open) return
    let cancelled = false
    ;(async () => {
      try {
        const [classesRes, subjectsRes, parentsRes] = await Promise.all([
          api.get('/classes', { params: { limit: 100 } }).catch(() => null),
          api.get('/subjects', { params: { limit: 100 } }).catch(() => null),
          api.get('/auth', { params: { role: 'parent', limit: 200 } }).catch(() => null),
        ])
        if (cancelled) return
        setClasses(classesRes?.data?.classes || [])
        setSubjects(subjectsRes?.data?.subjects || [])
        setParents(parentsRes?.data?.users || [])
      } catch { /* ignore */ }
    })()
    return () => { cancelled = true }
  }, [open])

  // Reset form on open
  useEffect(() => {
    if (!open) return
    formRef.current.reset({
      name: user?.name || '',
      email: user?.email || '',
      password: '',
      role: user?.role || 'student',
      studentClass:
        typeof user?.studentClass === 'object'
          ? user.studentClass?._id || ''
          : user?.studentClass || '',
      parent:
        typeof user?.parent === 'object'
          ? user.parent?._id || ''
          : user?.parent || '',
      isActive: user?.isActive ?? true,
    })
    setSelectedSubjects(
      Array.isArray(user?.teacherSubject)
        ? user.teacherSubject.map((s) => (typeof s === 'object' ? s._id : s))
        : []
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?._id])

  const toggleSubject = (id) => {
    setSelectedSubjects((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const payload = {
        name: values.name,
        email: values.email,
        role: values.role,
        isActive: values.isActive,
        studentClass:
          values.role === 'student' ? values.studentClass || null : null,
        teacherSubject: values.role === 'teacher' ? selectedSubjects : [],
        parent: values.role === 'student' ? (values.parent || null) : null,
      }
      if (values.password) payload.password = values.password

      if (isEdit) {
        await api.patch(`/auth/update/${user._id}`, payload)
        toast.success('User updated')
      } else {
        await api.post('/auth/register', payload)
        toast.success('User created')
      }
      onSaved?.()
      onOpenChange(false)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Save failed')
    } finally {
      setSubmitting(false)
    }
  }

  // Resolve labels for display
  const selectedClass = classes.find((c) => c._id === studentClass)
  const selectedParent = parents.find((p) => p._id === parentId)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit user' : 'New user'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update user details.' : 'Create a new user account.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="u-name">Name</Label>
              <Input id="u-name" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-email">Email</Label>
              <Input id="u-email" type="email" {...form.register('email')} />
              {form.formState.errors.email && (
                <p className="text-sm text-destructive">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="u-pass">
              Password{' '}
              {isEdit && (
                <span className="text-muted-foreground">(leave blank to keep)</span>
              )}
            </Label>
            <Input id="u-pass" type="password" {...form.register('password')} />
            {form.formState.errors.password && (
              <p className="text-sm text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Role</Label>
            <Select value={role} onValueChange={(v) => form.setValue('role', v)}>
              <SelectTrigger>
                <SelectValue placeholder="Select role">
                  {role ? ROLE_LABELS[role] : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="teacher">Teacher</SelectItem>
                <SelectItem value="student">Student</SelectItem>
                <SelectItem value="parent">Parent</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {role === 'student' && (
            <>
              <div className="space-y-2">
                <Label>Class</Label>
                <Select
                  value={studentClass || '__none__'}
                  onValueChange={(v) =>
                    form.setValue('studentClass', v === '__none__' ? '' : v)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select class">
                      {studentClass === '__none__' || !studentClass
                        ? '— None —'
                        : selectedClass
                          ? `${selectedClass.name}${selectedClass.section ? ` · ${selectedClass.section}` : ''}`
                          : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— None —</SelectItem>
                    {classes.map((c) => (
                      <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Parent (optional)</Label>
                <Select
                  value={parentId || '__none__'}
                  onValueChange={(v) =>
                    form.setValue('parent', v === '__none__' ? '' : v)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Link a parent account">
                      {parentId === '__none__' || !parentId
                        ? '— None —'
                        : selectedParent
                          ? `${selectedParent.name} (${selectedParent.email})`
                          : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none__">— None —</SelectItem>
                    {parents.map((p) => (
                      <SelectItem key={p._id} value={p._id}>
                        {p.name} ({p.email})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Create the parent account first (role = Parent), then link it here.
                </p>
              </div>
            </>
          )}

          {role === 'parent' && (
            <div className="space-y-2">
              <Label>Linked children</Label>
              {isEdit && Array.isArray(user?.children) && user.children.length > 0 ? (
                <div className="space-y-1 rounded-md border p-2">
                  {user.children.map((c) => (
                    <div key={c._id} className="flex items-center gap-2 text-sm">
                      <span className="font-medium">{c.name}</span>
                      <span className="text-muted-foreground text-xs">{c.email}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No children linked. Link parents from each student's profile instead.
                </p>
              )}
            </div>
          )}

          {role === 'teacher' && (
            <div className="space-y-2">
              <Label>Subjects taught</Label>
              <div className="max-h-40 overflow-y-auto rounded-md border p-2 space-y-1">
                {subjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground p-2">No subjects found</p>
                ) : (
                  subjects.map((s) => (
                    <label
                      key={s._id}
                      className="flex items-center gap-2 text-sm p-1.5 rounded hover:bg-accent cursor-pointer"
                    >
                      <Checkbox
                        checked={selectedSubjects.includes(s._id)}
                        onCheckedChange={() => toggleSubject(s._id)}
                      />
                      <span>{s.name}</span>
                      <span className="text-xs text-muted-foreground ml-auto">{s.code}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <Checkbox
              id="u-active"
              checked={form.watch('isActive')}
              onCheckedChange={(v) => form.setValue('isActive', Boolean(v))}
            />
            <Label htmlFor="u-active" className="text-sm font-normal">
              Account active
            </Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}