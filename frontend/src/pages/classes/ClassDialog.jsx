import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Check, Search, BookOpen, User, Calendar, Users } from 'lucide-react'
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

const schema = z.object({
  name: z.string().min(1, 'Class name is required'),
  academicYear: z.string().min(1, 'Academic year is required'),
  classTeacher: z.string().optional(),
  capacity: z.coerce.number().int().min(1).max(200),
})

export default function ClassDialog({ open, onOpenChange, cls, onSaved }) {
  const isEdit = Boolean(cls)
  const [submitting, setSubmitting] = useState(false)
  const [academicYears, setAcademicYears] = useState([])
  const [teachers, setTeachers] = useState([])
  const [subjects, setSubjects] = useState([])
  const [selectedSubjects, setSelectedSubjects] = useState([])
  const [searchSubject, setSearchSubject] = useState('')

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: '', academicYear: '', classTeacher: '', capacity: 40 },
  })

  useEffect(() => {
    if (!open) return
    ;(async () => {
      try {
        const [yearsRes, teachersRes, subjectsRes] = await Promise.all([
          api.get('/academic-year', { params: { limit: 100 } }),
          api.get('/auth', { params: { role: 'teacher', limit: 100 } }),
          api.get('/subjects', { params: { limit: 100 } }),
        ])
        setAcademicYears(yearsRes.data.years || [])
        setTeachers(teachersRes.data.users || [])
        setSubjects(subjectsRes.data.subjects || [])
      } catch {
        toast.error('Failed to load form options')
      }
    })()
  }, [open])

  useEffect(() => {
    if (!open) return
    form.reset({
      name: cls?.name || '',
      academicYear:
        typeof cls?.academicYear === 'object'
          ? cls.academicYear._id
          : cls?.academicYear || '',
      classTeacher:
        typeof cls?.classTeacher === 'object'
          ? cls.classTeacher?._id || ''
          : cls?.classTeacher || '',
      capacity: cls?.capacity || 40,
    })
    setSelectedSubjects(
      Array.isArray(cls?.subjects)
        ? cls.subjects.map((s) => (typeof s === 'object' ? s._id : s))
        : []
    )
    setSearchSubject('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cls?._id])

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
        academicYear: values.academicYear,
        classTeacher: values.classTeacher || null,
        capacity: Number(values.capacity),
        subjects: selectedSubjects,
      }
      if (isEdit) {
        await api.patch(`/classes/update/${cls._id}`, payload)
        toast.success('Class updated')
      } else {
        await api.post('/classes/create', payload)
        toast.success('Class created')
      }
      onSaved?.()
      onOpenChange(false)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Save failed')
    } finally {
      setSubmitting(false)
    }
  }

  const currentYearId = form.watch('academicYear')
  const currentTeacherId = form.watch('classTeacher')
  const selectedYear = academicYears.find((y) => y._id === currentYearId)
  const selectedTeacher = teachers.find((t) => t._id === currentTeacherId)

  const filteredSubjects = subjects.filter(
    (s) =>
      s.name.toLowerCase().includes(searchSubject.toLowerCase()) ||
      (s.code && s.code.toLowerCase().includes(searchSubject.toLowerCase()))
  )

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-4 border-b">
          <DialogTitle>{isEdit ? 'Edit class' : 'New class'}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? 'Update the class details and subjects below.'
              : 'Set up a new class, assign a teacher, and pick its subjects.'}
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex-1 overflow-y-auto px-6 py-4 space-y-6"
        >
          {/* Class Information Section */}
          <div className="space-y-4">
            <h3 className="text-sm font-semibold tracking-tight">Class Information</h3>
            
            <div className="space-y-2">
              <Label htmlFor="cls-name">Class name</Label>
              <Input
                id="cls-name"
                placeholder="e.g. Grade 1"
                {...form.register('name')}
                autoFocus
              />
              {form.formState.errors.name && (
                <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Academic year</Label>
                <Select
                  value={currentYearId || ''}
                  onValueChange={(v) => form.setValue('academicYear', v, { shouldValidate: true })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select academic year">
                      {selectedYear ? selectedYear.name : null}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {academicYears.map((y) => (
                      <SelectItem key={y._id} value={y._id}>{y.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {form.formState.errors.academicYear && (
                  <p className="text-sm text-destructive">
                    {form.formState.errors.academicYear.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="cls-capacity">Capacity</Label>
                <Input id="cls-capacity" type="number" min="1" {...form.register('capacity')} />
                {form.formState.errors.capacity && (
                  <p className="text-sm text-destructive">{form.formState.errors.capacity.message}</p>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Class teacher (optional)</Label>
              <Select
                value={currentTeacherId || '__none__'}
                onValueChange={(v) =>
                  form.setValue('classTeacher', v === '__none__' ? '' : v)
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="No teacher assigned">
                    {currentTeacherId === '__none__' || !currentTeacherId
                      ? '— None —'
                      : selectedTeacher
                        ? selectedTeacher.name
                        : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">— None —</SelectItem>
                  {teachers.map((t) => (
                    <SelectItem key={t._id} value={t._id}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="h-px bg-border w-full" />

          {/* Subjects Section */}
          <div className="space-y-4 flex flex-col">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold tracking-tight">Subjects</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Select the subjects taught in this class.
                </p>
              </div>
              <span className="text-xs font-medium bg-secondary px-2 py-1 rounded-md">
                {selectedSubjects.length} selected
              </span>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search subjects by name or code..."
                value={searchSubject}
                onChange={(e) => setSearchSubject(e.target.value)}
                className="pl-9 bg-background"
              />
            </div>

            <div className="max-h-[240px] overflow-y-auto rounded-md border bg-muted/30 p-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filteredSubjects.length === 0 ? (
                <p className="text-sm text-muted-foreground p-4 col-span-full text-center">
                  No subjects found.
                </p>
              ) : (
                filteredSubjects.map((s) => {
                  const isSelected = selectedSubjects.includes(s._id)
                  return (
                    <button
                      key={s._id}
                      type="button"
                      onClick={() => toggleSubject(s._id)}
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-md border text-left transition-all",
                        isSelected
                          ? "border-primary bg-primary/5 shadow-sm ring-1 ring-primary/20"
                          : "bg-background border-transparent hover:border-border hover:bg-accent"
                      )}
                    >
                      <div className="flex flex-col">
                        <span className="text-sm font-medium">{s.name}</span>
                        {s.code && <span className="text-xs text-muted-foreground">{s.code}</span>}
                      </div>
                      <div
                        className={cn(
                          "h-5 w-5 rounded border flex items-center justify-center transition-colors",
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
        </form>

        <DialogFooter className="px-6 py-4 border-t bg-muted/20">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" onClick={form.handleSubmit(onSubmit)} disabled={submitting}>
            {submitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create class'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}