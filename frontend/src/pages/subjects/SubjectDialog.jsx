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
import { Checkbox } from '@/components/ui/checkbox'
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
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>{isEdit ? 'Edit subject' : 'New subject'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update subject details and teacher assignments.' : 'Create a new subject and assign it to teachers.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto px-6 py-4 space-y-6">
          
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="sub-name">Subject name</Label>
              <Input id="sub-name" placeholder="e.g. Mathematics" {...form.register('name')} autoFocus />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="sub-code">Subject code</Label>
              <Input id="sub-code" placeholder="e.g. MATH101" {...form.register('code')} />
              {form.formState.errors.code && (
                <p className="text-sm text-destructive">{form.formState.errors.code.message}</p>
              )}
            </div>
          </div>

          <div className="h-px bg-border w-full" />

          <div className="space-y-4 flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <Label>Assigned Teachers</Label>
                <p className="text-xs text-muted-foreground mt-0.5">Select who can teach this subject.</p>
              </div>
              <span className="text-xs font-medium bg-secondary px-2 py-1 rounded-md">
                {selectedTeachers.length} selected
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search teachers..."
                value={searchTeacher}
                onChange={(e) => setSearchTeacher(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>

            <div className="max-h-[200px] overflow-y-auto rounded-md border bg-muted/30 p-2 space-y-1">
              {filteredTeachers.length === 0 ? (
                <p className="text-sm text-muted-foreground p-4 text-center">No teachers found.</p>
              ) : (
                filteredTeachers.map((t) => {
                  const isSelected = selectedTeachers.includes(t._id)
                  return (
                    <button
                      key={t._id}
                      type="button"
                      onClick={() => toggleTeacher(t._id)}
                      className={cn(
                        "w-full flex items-center justify-between p-2.5 rounded-md border text-left transition-all",
                        isSelected
                          ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                          : "bg-background border-transparent hover:border-border hover:bg-accent"
                      )}
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{t.name}</span>
                        <span className="text-xs text-muted-foreground">{t.email}</span>
                      </div>
                      <div
                        className={cn(
                          "h-5 w-5 rounded border flex items-center justify-center transition-colors shrink-0",
                          isSelected
                            ? "bg-primary border-primary text-primary-foreground"
                            : "border-input bg-background"
                        )}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </div>
                    </button>
                  )
                })
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2">
            <Checkbox
              id="sub-active"
              checked={form.watch('isActive')}
              onCheckedChange={(v) => form.setValue('isActive', Boolean(v))}
            />
            <Label htmlFor="sub-active" className="text-sm font-normal">
              Subject is active and available for selection
            </Label>
          </div>
        </form>

        <DialogFooter className="px-6 py-4 border-t bg-muted/20">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" onClick={form.handleSubmit(onSubmit)} disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create subject'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}