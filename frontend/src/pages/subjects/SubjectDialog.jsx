import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Check, Search, UserPlus } from 'lucide-react'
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
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden flex flex-col max-h-[90vh]">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>{isEdit ? 'Edit subject' : 'New subject'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update subject details and faculty assignments.' : 'Create a new subject and assign teachers.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          
          {/* Top Section: Subject Details */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold tracking-tight">Subject Information</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="sub-name">Subject name</Label>
                <Input 
                  id="sub-name" 
                  placeholder="e.g. Mathematics" 
                  {...form.register('name')} 
                  autoFocus
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="sub-code">Code</Label>
                <Input 
                  id="sub-code" 
                  placeholder="e.g. MATH101" 
                  {...form.register('code')} 
                  className="font-mono uppercase"
                />
                {form.formState.errors.code && (
                  <p className="text-xs text-destructive">{form.formState.errors.code.message}</p>
                )}
              </div>
            </div>
          </div>

          <div className="h-px bg-border w-full" />

          {/* Bottom Section: Teachers */}
          <div className="space-y-4 flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold tracking-tight">Faculty Assignment</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Select the teachers who instruct this subject.</p>
              </div>
              <span className="text-xs font-medium bg-secondary px-2 py-1 rounded-md">
                {selectedTeachers.length} selected
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or email..."
                value={searchTeacher}
                onChange={(e) => setSearchTeacher(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>

            <div className="max-h-[220px] overflow-y-auto rounded-md border bg-muted/20 p-1">
              {filteredTeachers.length === 0 ? (
                <div className="text-center py-6">
                  <UserPlus className="h-6 w-6 text-muted-foreground mx-auto mb-2 opacity-50" />
                  <p className="text-sm text-muted-foreground">No teachers found.</p>
                </div>
              ) : (
                <div className="space-y-0.5">
                  {filteredTeachers.map((t) => {
                    const isSelected = selectedTeachers.includes(t._id)
                    return (
                      <button
                        key={t._id}
                        type="button"
                        onClick={() => toggleTeacher(t._id)}
                        className={cn(
                          "w-full flex items-center justify-between p-2.5 rounded-sm text-left transition-colors",
                          isSelected 
                            ? "bg-primary/5 text-primary-foreground" 
                            : "hover:bg-muted/80 text-foreground"
                        )}
                      >
                        <div className="flex flex-col min-w-0">
                          <span className={cn("text-sm font-medium truncate", isSelected && "text-primary")}>
                            {t.name}
                          </span>
                          <span className="text-xs text-muted-foreground truncate">{t.email}</span>
                        </div>
                        <div
                          className={cn(
                            "h-4 w-4 rounded border flex items-center justify-center shrink-0 ml-3 transition-colors",
                            isSelected
                              ? "bg-primary border-primary text-primary-foreground"
                              : "border-input bg-background"
                          )}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </form>

        <DialogFooter className="px-6 py-4 border-t bg-muted/20 flex-row items-center justify-between sm:justify-between">
          
          {/* Custom Active Toggle */}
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
              <span
                className={cn(
                  "pointer-events-none block h-4 w-4 rounded-full bg-background shadow-lg ring-0 transition-transform",
                  form.watch('isActive') ? "translate-x-4" : "translate-x-0"
                )}
              />
            </button>
            <Label className="text-sm font-medium cursor-pointer" onClick={() => form.setValue('isActive', !form.watch('isActive'))}>
              Active
            </Label>
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} className="flex-1 sm:flex-none">
              Cancel
            </Button>
            <Button type="submit" onClick={form.handleSubmit(onSubmit)} disabled={submitting} className="flex-1 sm:flex-none">
              {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create subject'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}