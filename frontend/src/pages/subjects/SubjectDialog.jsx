import { useEffect, useState } from 'react'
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
import { cn } from '@/lib/utils'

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
  const [searchTeacher, setSearchTeacher] = useState('')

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
      setSearchTeacher('')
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

  const filteredTeachers = teachers.filter(t => 
    t.name.toLowerCase().includes(searchTeacher.toLowerCase()) || 
    t.email.toLowerCase().includes(searchTeacher.toLowerCase())
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit subject' : 'New subject'}</DialogTitle>
          <DialogDescription>
            Define the subject details and assign faculty members.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 pt-2">
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sub-name" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Name</Label>
              <Input id="sub-name" placeholder="Mathematics" {...form.register('name')} autoFocus />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sub-code" className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Code</Label>
              <Input id="sub-code" placeholder="MATH101" {...form.register('code')} className="font-mono text-sm" />
              {form.formState.errors.code && (
                <p className="text-xs text-destructive">{form.formState.errors.code.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Assign Teachers</Label>
              <span className="text-xs text-muted-foreground">{selectedTeachers.length} selected</span>
            </div>

            <div className="rounded-md border shadow-sm">
              <div className="relative border-b">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  placeholder="Filter teachers..."
                  value={searchTeacher}
                  onChange={(e) => setSearchTeacher(e.target.value)}
                  className="w-full bg-transparent px-9 py-2 text-sm outline-none placeholder:text-muted-foreground"
                />
              </div>
              <div className="max-h-[160px] overflow-y-auto p-1">
                {filteredTeachers.length === 0 ? (
                  <p className="text-xs text-muted-foreground p-3 text-center">No teachers found.</p>
                ) : (
                  filteredTeachers.map((t) => {
                    const isSelected = selectedTeachers.includes(t._id)
                    return (
                      <button
                        key={t._id}
                        type="button"
                        onClick={() => toggleTeacher(t._id)}
                        className={cn(
                          "w-full flex items-center justify-between px-2 py-1.5 text-sm rounded-sm transition-colors",
                          isSelected ? "bg-accent text-accent-foreground" : "hover:bg-muted/50"
                        )}
                      >
                        <span className="truncate">{t.name}</span>
                        {isSelected && <Check className="h-3.5 w-3.5 text-primary shrink-0 ml-2" />}
                      </button>
                    )
                  })
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t mt-4">
            <div className="space-y-0.5">
              <Label htmlFor="sub-active" className="text-sm font-medium">Active Status</Label>
              <p className="text-[13px] text-muted-foreground">Allow this subject to be selected in classes.</p>
            </div>
            <button
              type="button"
              id="sub-active"
              onClick={() => form.setValue('isActive', !form.watch('isActive'))}
              className={cn(
                "relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
                form.watch('isActive') ? "bg-primary" : "bg-input"
              )}
            >
              <span
                className={cn(
                  "pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform",
                  form.watch('isActive') ? "translate-x-4" : "translate-x-0"
                )}
              />
            </button>
          </div>
        </form>

        <DialogFooter className="mt-6">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" onClick={form.handleSubmit(onSubmit)} disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}