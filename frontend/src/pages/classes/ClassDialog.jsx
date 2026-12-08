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
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit class' : 'New class'}</DialogTitle>
          <DialogDescription>
            Assign a class to an academic year and pick the subjects it covers.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="cls-name">Class name</Label>
            <Input id="cls-name" placeholder="e.g. Grade 1" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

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

          <div className="space-y-2">
            <Label htmlFor="cls-capacity">Capacity</Label>
            <Input id="cls-capacity" type="number" min="1" {...form.register('capacity')} />
            {form.formState.errors.capacity && (
              <p className="text-sm text-destructive">{form.formState.errors.capacity.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label>Subjects taught in this class</Label>
            <div className="max-h-56 overflow-y-auto rounded-md border p-2 space-y-1">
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
            <p className="text-xs text-muted-foreground">
              Selected: {selectedSubjects.length}. Pick at least 2 subjects for AI timetable generation.
            </p>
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