import { useEffect, useState } from 'react'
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

const schema = z.object({
  name: z.string().min(1, 'Subject name is required'),
  code: z.string().min(2, 'Code is required').max(20),
  isActive: z.boolean(),
})

export default function SubjectDialog({ open, onOpenChange, subject, onSaved }) {
  const isEdit = Boolean(subject)
  const [submitting, setSubmitting] = useState(false)
  const [teachers, setTeachers] = useState([])
  const [selectedTeachers, setSelectedTeachers] = useState([])

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', code: '', isActive: true },
  })

  useEffect(() => {
    if (!open) return
    ;(async () => {
      try {
        const { data } = await api.get('/auth', { params: { role: 'teacher', limit: 100 } })
        setTeachers(data.users || [])
      } catch {
        toast.error('Failed to load teachers')
      }
    })()
  }, [open])

  useEffect(() => {
    if (open) {
      form.reset({
        name: subject?.name || '',
        code: subject?.code || '',
        isActive: subject?.isActive ?? true,
      })
      setSelectedTeachers(
        Array.isArray(subject?.teacher)
          ? subject.teacher.map((t) => (typeof t === 'object' ? t._id : t))
          : []
      )
    }
  }, [open, subject, form])

  const toggleTeacher = (id) => {
    setSelectedTeachers((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const payload = {
        name: values.name,
        code: values.code,
        isActive: values.isActive,
        teacher: selectedTeachers,
      }
      if (isEdit) {
        await api.patch(`/subjects/update/${subject._id}`, payload)
        toast.success('Subject updated')
      } else {
        await api.post('/subjects/create', payload)
        toast.success('Subject created')
      }
      onSaved?.()
      onOpenChange(false)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Save failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit subject' : 'New subject'}</DialogTitle>
          <DialogDescription>Assign subject code and optional teachers.</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sub-name">Name</Label>
              <Input id="sub-name" placeholder="Mathematics" {...form.register('name')} />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sub-code">Code</Label>
              <Input id="sub-code" placeholder="MATH101" {...form.register('code')} />
              {form.formState.errors.code && (
                <p className="text-sm text-destructive">{form.formState.errors.code.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label>Teachers</Label>
            <div className="max-h-40 overflow-y-auto rounded-md border p-2 space-y-1">
              {teachers.length === 0 ? (
                <p className="text-sm text-muted-foreground p-2">No teachers found</p>
              ) : (
                teachers.map((t) => (
                  <label
                    key={t._id}
                    className="flex items-center gap-2 text-sm p-1.5 rounded hover:bg-accent cursor-pointer"
                  >
                    <Checkbox
                      checked={selectedTeachers.includes(t._id)}
                      onCheckedChange={() => toggleTeacher(t._id)}
                    />
                    <span>{t.name}</span>
                    <span className="text-xs text-muted-foreground ml-auto">{t.email}</span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="sub-active"
              checked={form.watch('isActive')}
              onCheckedChange={(v) => form.setValue('isActive', Boolean(v))}
            />
            <Label htmlFor="sub-active" className="text-sm font-normal">Active</Label>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}