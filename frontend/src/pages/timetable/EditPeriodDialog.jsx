import { useEffect, useState } from 'react'
import { toast } from 'sonner'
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

export default function EditPeriodDialog({
  open, onOpenChange, classId, day, periodIndex, period, subjects, teachers, onSaved,
}) {
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({
    subject: '',
    teacher: '',
    startTime: '08:00',
    endTime: '08:40',
  })

  useEffect(() => {
    if (!open) return
    setForm({
      subject: period?.subject?._id || period?.subject || '',
      teacher: period?.teacher?._id || period?.teacher || '',
      startTime: period?.startTime || '08:00',
      endTime: period?.endTime || '08:40',
    })
  }, [open, period])

  // Filter teachers to those qualified for the chosen subject
  const qualifiedTeachers = teachers.filter((t) =>
    !form.subject ? true : (t.teacherSubject || []).some(
      (s) => (typeof s === 'object' ? s._id : s) === form.subject
    )
  )

  const onSubmit = async () => {
    if (!form.subject || !form.teacher || !form.startTime || !form.endTime) {
      toast.error('Fill in subject, teacher, and times')
      return
    }
    setSubmitting(true)
    try {
      await api.patch(`/timetables/${classId}/period`, {
        day,
        periodIndex,
        period: {
          type: 'class',
          subject: form.subject,
          teacher: form.teacher,
          startTime: form.startTime,
          endTime: form.endTime,
        },
      })
      toast.success('Period updated')
      onSaved?.()
      onOpenChange(false)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Update failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit period</DialogTitle>
          <DialogDescription>
            {day} — Period {periodIndex + 1}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Subject</Label>
            <Select value={form.subject} onValueChange={(v) => setForm((f) => ({ ...f, subject: v, teacher: '' }))}>
              <SelectTrigger><SelectValue placeholder="Select subject" /></SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Teacher</Label>
            <Select value={form.teacher} onValueChange={(v) => setForm((f) => ({ ...f, teacher: v }))}>
              <SelectTrigger><SelectValue placeholder="Select teacher" /></SelectTrigger>
              <SelectContent>
                {qualifiedTeachers.length === 0 ? (
                  <SelectItem value="__none__" disabled>No qualified teachers</SelectItem>
                ) : (
                  qualifiedTeachers.map((t) => (
                    <SelectItem key={t._id} value={t._id}>{t.name}</SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label>Start</Label>
              <Input type="time" value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} />
            </div>
            <div className="space-y-2">
              <Label>End</Label>
              <Input type="time" value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSubmit} disabled={submitting}>
            {submitting ? 'Saving…' : 'Save'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}