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

const schema = z
  .object({
    name: z.string().min(2, 'Name is required'),
    fromYear: z.string().min(1, 'Start date required'),
    toYear: z.string().min(1, 'End date required'),
    isCurrent: z.boolean(),
  })
  .refine((d) => new Date(d.toYear) > new Date(d.fromYear), {
    message: 'End date must be after start date',
    path: ['toYear'],
  })

function toDateInput(value) {
  if (!value) return ''
  return new Date(value).toISOString().slice(0, 10)
}

export default function AcademicYearDialog({ open, onOpenChange, year, onSaved }) {
  const isEdit = Boolean(year)
  const [submitting, setSubmitting] = useState(false)

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      fromYear: '',
      toYear: '',
      isCurrent: false,
    },
  })

  useEffect(() => {
    if (open) {
      form.reset({
        name: year?.name || '',
        fromYear: toDateInput(year?.fromYear),
        toYear: toDateInput(year?.toYear),
        isCurrent: Boolean(year?.isCurrent),
      })
    }
  }, [open, year, form])

  const onSubmit = async (values) => {
    setSubmitting(true)
    try {
      const payload = {
        name: values.name,
        fromYear: new Date(values.fromYear).toISOString(),
        toYear: new Date(values.toYear).toISOString(),
        isCurrent: values.isCurrent,
      }
      if (isEdit) {
        await api.patch(`/academic-year/update/${year._id}`, payload)
        toast.success('Academic year updated')
      } else {
        await api.post('/academic-year/create', payload)
        toast.success('Academic year created')
      }
      onSaved?.()
      onOpenChange(false)
    } catch (err) {
      const msg = err?.response?.data?.message || 'Save failed'
      toast.error(msg)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isEdit ? 'Edit academic year' : 'New academic year'}</DialogTitle>
          <DialogDescription>
            {isEdit ? 'Update the details below.' : 'Create a new academic year for the school.'}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" placeholder="e.g. 2026 Academic Year" {...form.register('name')} />
            {form.formState.errors.name && (
              <p className="text-sm text-destructive">{form.formState.errors.name.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="fromYear">From</Label>
              <Input id="fromYear" type="date" {...form.register('fromYear')} />
              {form.formState.errors.fromYear && (
                <p className="text-sm text-destructive">{form.formState.errors.fromYear.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="toYear">To</Label>
              <Input id="toYear" type="date" {...form.register('toYear')} />
              {form.formState.errors.toYear && (
                <p className="text-sm text-destructive">{form.formState.errors.toYear.message}</p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="isCurrent"
              checked={form.watch('isCurrent')}
              onCheckedChange={(v) => form.setValue('isCurrent', Boolean(v))}
            />
            <Label htmlFor="isCurrent" className="text-sm font-normal">
              Mark as current academic year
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