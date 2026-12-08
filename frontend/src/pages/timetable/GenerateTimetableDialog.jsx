import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Plus, Trash2, Save, RotateCcw } from 'lucide-react'
import api from '@/lib/api'
import { pollUntil } from '@/lib/poll'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'

const ALL_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const PRESET_KEY = 'sms-timetable-preset'

const defaultSettings = {
  startTime: '08:00',
  endTime: '15:00',
  periods: 8,
  periodMinutes: 40,
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  breakRules: [
    { afterPeriod: 2, durationMinutes: 10, label: 'Morning Break' },
    { afterPeriod: 5, durationMinutes: 30, label: 'Lunch' },
  ],
  subjectRules: [], // populated from class subjects on open
  instructions: '',
}

export default function GenerateTimetableDialog({
  open, onOpenChange, classId, className, subjects, onGenerated,
}) {
  const [settings, setSettings] = useState(defaultSettings)
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState('')

  // On open: hydrate subjectRules from the class's subjects + load preset
  useEffect(() => {
    if (!open) return

    let preset = null
    try {
      preset = JSON.parse(localStorage.getItem(PRESET_KEY) || 'null')
    } catch { /* ignore */ }

    const base = preset || defaultSettings

    const subjectRules = (subjects || []).map((s) => {
      const existing = (base.subjectRules || []).find((r) => r.subject === s._id)
      return existing || {
        subject: s._id,
        name: s.name,
        periodsPerWeek: 4,
        maxPerDay: 1,
        avoidConsecutive: true,
      }
    })

    setSettings({
      ...defaultSettings,
      ...base,
      subjectRules,
    })
    setStatus('')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, classId])

  const update = (patch) => setSettings((s) => ({ ...s, ...patch }))

  // Days
  const toggleDay = (day) => {
    setSettings((s) => ({
      ...s,
      days: s.days.includes(day)
        ? s.days.filter((d) => d !== day)
        : [...s.days, day],
    }))
  }

  // Break rules
  const addBreak = () => {
    setSettings((s) => ({
      ...s,
      breakRules: [
        ...s.breakRules,
        { afterPeriod: 1, durationMinutes: 10, label: 'Break' },
      ],
    }))
  }

  const updateBreak = (idx, patch) => {
    setSettings((s) => {
      const next = [...s.breakRules]
      next[idx] = { ...next[idx], ...patch }
      return { ...s, breakRules: next }
    })
  }

  const removeBreak = (idx) => {
    setSettings((s) => ({
      ...s,
      breakRules: s.breakRules.filter((_, i) => i !== idx),
    }))
  }

  // Subject rules
  const updateSubjectRule = (idx, patch) => {
    setSettings((s) => {
      const next = [...s.subjectRules]
      next[idx] = { ...next[idx], ...patch }
      return { ...s, subjectRules: next }
    })
  }

  // Preset
  const savePreset = () => {
    localStorage.setItem(PRESET_KEY, JSON.stringify(settings))
    toast.success('Settings saved as preset')
  }

  const clearPreset = () => {
    localStorage.removeItem(PRESET_KEY)
    toast.success('Preset cleared')
  }

  // Submit
  const handleSubmit = async () => {
    if (!classId) {
      toast.error('Pick a class first')
      return
    }
    if (settings.days.length === 0) {
      toast.error('Pick at least one day')
      return
    }

    setSubmitting(true)
    setStatus('Requesting generation…')

    try {
      const { data: current } = await api.get('/academic-year/current')

      await api.post('/timetables/generate', {
        classId,
        academicYearId: current._id,
        settings,
      })

      setStatus('Waiting for Inngest + AI…')
      toast.success('Generation started — watch Inngest at localhost:8288')

      const result = await pollUntil(
        async () => {
          try {
            const res = await api.get(`/timetables/${classId}`)
            return res.data
          } catch (err) {
            if (err?.response?.status === 404) return null
            throw err
          }
        },
        (d) => d && d.schedule?.length > 0,
        { intervalMs: 3000, timeoutMs: 240000 }
      )

      toast.success('Timetable generated')
      onGenerated?.(result)
      onOpenChange(false)
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.error?.message ||
        err.message ||
        'Generation failed'
      toast.error(msg)
      setStatus(`Error: ${msg}`)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Timetable settings</DialogTitle>
          <DialogDescription>
            Full control over schedule, breaks, and subject rules for {className || 'this class'}.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6">

          {/* ─── Time window ─── */}
          <section>
            <h4 className="text-sm font-semibold mb-3">Time window</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Field label="Start time">
                <Input
                  type="time"
                  value={settings.startTime}
                  onChange={(e) => update({ startTime: e.target.value })}
                />
              </Field>
              <Field label="End time">
                <Input
                  type="time"
                  value={settings.endTime}
                  onChange={(e) => update({ endTime: e.target.value })}
                />
              </Field>
              <Field label="Periods / day">
                <Input
                  type="number" min="1" max="20"
                  value={settings.periods}
                  onChange={(e) => update({ periods: Number(e.target.value) })}
                />
              </Field>
              <Field label="Minutes / period">
                <Input
                  type="number" min="20" max="120"
                  value={settings.periodMinutes}
                  onChange={(e) => update({ periodMinutes: Number(e.target.value) })}
                />
              </Field>
            </div>
          </section>

          <Separator />

          {/* ─── Days ─── */}
          <section>
            <h4 className="text-sm font-semibold mb-3">Days</h4>
            <div className="flex flex-wrap gap-3">
              {ALL_DAYS.map((d) => (
                <label key={d} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={settings.days.includes(d)}
                    onCheckedChange={() => toggleDay(d)}
                  />
                  {d}
                </label>
              ))}
            </div>
          </section>

          <Separator />

          {/* ─── Breaks ─── */}
          <section>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold">Breaks</h4>
              <Button type="button" variant="outline" size="sm" onClick={addBreak}>
                <Plus className="h-3 w-3 mr-1" /> Add break
              </Button>
            </div>
            {settings.breakRules.length === 0 ? (
              <p className="text-sm text-muted-foreground">No breaks configured.</p>
            ) : (
              <div className="space-y-2">
                {settings.breakRules.map((b, i) => (
                  <div key={i} className="flex flex-wrap items-end gap-2 rounded-md border p-2">
                    <Field label="After period" className="w-28">
                      <Input
                        type="number" min="1" max={settings.periods}
                        value={b.afterPeriod}
                        onChange={(e) => updateBreak(i, { afterPeriod: Number(e.target.value) })}
                      />
                    </Field>
                    <Field label="Duration (min)" className="w-32">
                      <Input
                        type="number" min="1" max="120"
                        value={b.durationMinutes}
                        onChange={(e) => updateBreak(i, { durationMinutes: Number(e.target.value) })}
                      />
                    </Field>
                    <Field label="Label" className="flex-1 min-w-[140px]">
                      <Input
                        value={b.label}
                        onChange={(e) => updateBreak(i, { label: e.target.value })}
                        placeholder="Morning Break"
                      />
                    </Field>
                    <Button
                      type="button" variant="ghost" size="icon"
                      onClick={() => removeBreak(i)}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <Separator />

          {/* ─── Subject rules ─── */}
          <section>
            <h4 className="text-sm font-semibold mb-1">Subject rules</h4>
            <p className="text-xs text-muted-foreground mb-3">
              How often each subject should appear per week, and per-day limits.
            </p>
            {settings.subjectRules.length === 0 ? (
              <p className="text-sm text-muted-foreground">No subjects in this class.</p>
            ) : (
              <div className="rounded-md border divide-y">
                {settings.subjectRules.map((r, i) => (
                  <div key={r.subject} className="flex flex-wrap items-center gap-3 p-2">
                    <div className="flex-1 min-w-[140px]">
                      <span className="text-sm font-medium">{r.name}</span>
                    </div>
                    <Field label="Per week" className="w-24">
                      <Input
                        type="number" min="0" max="20"
                        value={r.periodsPerWeek}
                        onChange={(e) =>
                          updateSubjectRule(i, { periodsPerWeek: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <Field label="Max / day" className="w-24">
                      <Input
                        type="number" min="1" max="10"
                        value={r.maxPerDay}
                        onChange={(e) =>
                          updateSubjectRule(i, { maxPerDay: Number(e.target.value) })
                        }
                      />
                    </Field>
                    <label className="flex items-center gap-2 text-sm">
                      <Checkbox
                        checked={r.avoidConsecutive}
                        onCheckedChange={(v) =>
                          updateSubjectRule(i, { avoidConsecutive: Boolean(v) })
                        }
                      />
                      Avoid consecutive
                    </label>
                  </div>
                ))}
              </div>
            )}
          </section>

          <Separator />

          {/* ─── Free-text instructions ─── */}
          <section>
            <h4 className="text-sm font-semibold mb-1">Additional instructions for the AI</h4>
            <p className="text-xs text-muted-foreground mb-2">
              Anything else. Examples: "No Maths on Monday mornings",
              "Science must come before lunch", "Friday afternoons are for practicals".
            </p>
            <Textarea
              rows={4}
              value={settings.instructions}
              onChange={(e) => update({ instructions: e.target.value })}
              placeholder="Add any scheduling preferences here…"
            />
          </section>

          {/* ─── Status ─── */}
          {status && (
            <div className="rounded-md bg-muted p-3 text-sm">
              <p className="font-medium">{status}</p>
              <p className="text-muted-foreground text-xs mt-1">
                Watch progress at <code>http://localhost:8288</code>
              </p>
            </div>
          )}
        </div>

        <DialogFooter className="flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={savePreset}>
            <Save className="h-3 w-3 mr-1" /> Save as preset
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={clearPreset}>
            <RotateCcw className="h-3 w-3 mr-1" /> Clear preset
          </Button>
          <div className="flex-1" />
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
            Cancel
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={submitting}>
            {submitting ? 'Generating…' : 'Generate timetable'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Field({ label, className, children }) {
  return (
    <div className={`space-y-1 ${className || ''}`}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  )
}