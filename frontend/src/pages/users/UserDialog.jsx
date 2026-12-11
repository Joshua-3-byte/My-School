import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Check, Search } from 'lucide-react'
import api from '@/lib/api'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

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
  const [searchSubject, setSearchSubject] = useState('')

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

  useEffect(() => {
    if (!open) return
    formRef.current.reset({
      name: user?.name || '',
      email: user?.email || '',
      password: '',
      role: user?.role || 'student',
      studentClass: typeof user?.studentClass === 'object' ? user.studentClass?._id || '' : user?.studentClass || '',
      parent: typeof user?.parent === 'object' ? user.parent?._id || '' : user?.parent || '',
      isActive: user?.isActive ?? true,
    })
    setSelectedSubjects(
      Array.isArray(user?.teacherSubject)
        ? user.teacherSubject.map((s) => (typeof s === 'object' ? s._id : s))
        : []
    )
    setSearchSubject('')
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
        studentClass: values.role === 'student' ? values.studentClass || null : null,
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

  const selectedClass = classes.find((c) => c._id === studentClass)
  const selectedParent = parents.find((p) => p._id === parentId)

  const filteredSubjects = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(searchSubject.toLowerCase()) ||
      (s.code && s.code.toLowerCase().includes(searchSubject.toLowerCase()))
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>{isEdit ? 'Edit user' : 'New user'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update account details and system permissions.' : 'Create a new user account and assign system roles.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          
          {/* Account Info */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold tracking-tight">Account Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="u-name">Full Name</Label>
                <Input id="u-name" placeholder="John Doe" {...form.register('name')} autoFocus />
                {form.formState.errors.name && <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="u-email">Email Address</Label>
                <Input id="u-email" type="email" placeholder="john@example.com" {...form.register('email')} />
                {form.formState.errors.email && <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>}
              </div>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="u-pass">
                Password {isEdit && <span className="text-muted-foreground font-normal">(leave blank to keep current)</span>}
              </Label>
              <Input id="u-pass" type="password" placeholder="••••••••" {...form.register('password')} />
              {form.formState.errors.password && <p className="text-xs text-destructive">{form.formState.errors.password.message}</p>}
            </div>
          </div>

          <div className="h-px bg-border w-full" />

          {/* Role & Assignments */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold tracking-tight">Role & Assignments</h3>
            
            <div className="space-y-2">
              <Label>System Role</Label>
              <Select value={role} onValueChange={(v) => form.setValue('role', v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select role">{role ? ROLE_LABELS[role] : null}</SelectValue>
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Class</Label>
                  <Select value={studentClass || '__none__'} onValueChange={(v) => form.setValue('studentClass', v === '__none__' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select class">
                        {studentClass === '__none__' || !studentClass ? '— None —' : selectedClass ? `${selectedClass.name}` : null}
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
                  <Select value={parentId || '__none__'} onValueChange={(v) => form.setValue('parent', v === '__none__' ? '' : v)}>
                    <SelectTrigger>
                      <SelectValue placeholder="Link a parent account">
                        {parentId === '__none__' || !parentId ? '— None —' : selectedParent ? `${selectedParent.name}` : null}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">— None —</SelectItem>
                      {parents.map((p) => (
                        <SelectItem key={p._id} value={p._id}>{p.name} ({p.email})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}

            {role === 'teacher' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Subjects Taught</Label>
                  <span className="text-xs font-medium bg-secondary px-2 py-1 rounded-md">{selectedSubjects.length} selected</span>
                </div>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input placeholder="Search subjects..." value={searchSubject} onChange={(e) => setSearchSubject(e.target.value)} className="pl-9 bg-background" />
                </div>
                <div className="max-h-[160px] overflow-y-auto rounded-md border bg-muted/20 p-1">
                  {filteredSubjects.length === 0 ? (
                    <p className="text-sm text-muted-foreground p-4 text-center">No subjects found.</p>
                  ) : (
                    <div className="space-y-0.5">
                      {filteredSubjects.map((s) => {
                        const isSelected = selectedSubjects.includes(s._id)
                        return (
                          <button
                            key={s._id}
                            type="button"
                            onClick={() => toggleSubject(s._id)}
                            className={cn(
                              "w-full flex items-center justify-between p-2 rounded-sm text-left transition-colors",
                              isSelected ? "bg-primary/5 text-primary-foreground" : "hover:bg-muted/80 text-foreground"
                            )}
                          >
                            <div className="flex flex-col min-w-0">
                              <span className={cn("text-sm font-medium truncate", isSelected && "text-primary")}>{s.name}</span>
                              <span className="text-xs text-muted-foreground truncate">{s.code}</span>
                            </div>
                            <div className={cn("h-4 w-4 rounded border flex items-center justify-center shrink-0 ml-3 transition-colors", isSelected ? "bg-primary border-primary text-primary-foreground" : "border-input bg-background")}>
                              {isSelected && <Check className="h-3 w-3" />}
                            </div>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
            
            {role === 'parent' && isEdit && (
              <div className="space-y-2">
                <Label>Linked Children</Label>
                {Array.isArray(user?.children) && user.children.length > 0 ? (
                  <div className="space-y-1 rounded-md border p-2 bg-muted/20">
                    {user.children.map((c) => (
                      <div key={c._id} className="flex items-center gap-2 text-sm p-1.5">
                        <span className="font-medium">{c.name}</span>
                        <span className="text-muted-foreground text-xs ml-auto">{c.email}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No children linked. Link parents from each student's profile instead.</p>
                )}
              </div>
            )}
          </div>
        </form>

        <DialogFooter className="px-6 py-4 border-t bg-muted/20 flex-row items-center justify-between sm:justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={form.watch('isActive')}
              onClick={() => form.setValue('isActive', !form.watch('isActive'))}
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                form.watch('isActive') ? "bg-primary" : "bg-input"
              )}
            >
              <span className={cn("pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform", form.watch('isActive') ? "translate-x-4" : "translate-x-0")} />
            </button>
            <Label className="text-sm font-medium cursor-pointer" onClick={() => form.setValue('isActive', !form.watch('isActive'))}>
              Account Active
            </Label>
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button type="submit" onClick={form.handleSubmit(onSubmit)} disabled={submitting} className="flex-1 sm:flex-none">
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create user'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}