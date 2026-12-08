import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { useNavigate } from 'react-router'
import mammoth from 'mammoth'
import api from '@/lib/api'
import { pollUntil } from '@/lib/poll'
import {
  Dialog, DialogContent, DialogDescription,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'

const schema = z.object({
  title: z.string().optional(),
  subject: z.string().min(1, 'Subject required'),
  classId: z.string().min(1, 'Class required'),
  duration: z.coerce.number().int().min(5).max(240),
  dueDate: z.string().min(1, 'Due date required'),
  creationMethod: z.enum(['ai', 'manual', 'import']),
})

const aiSchema = schema.extend({
  topic: z.string().min(2, 'Topic required'),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']),
  count: z.coerce.number().int().min(1).max(50),
  qType: z.enum(['MCQ', 'SHORT_ANSWER']),
})

export default function GenerateExamDialog({ open, onOpenChange, onGenerated }) {
  const navigate = useNavigate()
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState('')
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  
  // Word import state
  const [docQuestions, setDocQuestions] = useState([])
  const [docFileName, setDocFileName] = useState('')

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      title: '', subject: '', classId: '', duration: 60,
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      creationMethod: 'ai',
      topic: '', difficulty: 'Medium', count: 10, qType: 'MCQ',
    },
  })

  const method = form.watch('creationMethod')

  useEffect(() => {
    if (!open) return
    ;(async () => {
      try {
        const [c, s] = await Promise.all([
          api.get('/classes', { params: { limit: 500 } }),
          api.get('/subjects', { params: { limit: 500 } }),
        ])
        setClasses(c.data.classes || [])
        setSubjects(s.data.subjects || [])
      } catch { toast.error('Failed to load classes or subjects') }
    })()
  }, [open])

  // Reset on open
  useEffect(() => {
    if (open) {
      setStatus('')
      setDocQuestions([])
      setDocFileName('')
      form.reset(form.formState.defaultValues)
    }
  }, [open])

  // --- ACTIONS ---
  const handleAction = async (values) => {
    if (method === 'manual') {
      return onManualCreate(values)
    }
    if (method === 'import') {
      return onImportSubmit(values)
    }
    return onGenerateAI(values)
  }

  const onGenerateAI = async (values) => {
    setSubmitting(true)
    setStatus('Sending request to AI…')
    try {
      const payload = {
        title: values.title || undefined,
        subject: values.subject,
        class: values.classId,
        duration: Number(values.duration),
        dueDate: new Date(values.dueDate).toISOString(),
        topic: values.topic,
        difficulty: values.difficulty,
        count: Number(values.count),
        qType: values.qType
      }
      const { data } = await api.post('/exams/generate', payload)
      
      setStatus('Waiting for Inngest to generate questions…')
      await pollUntil(
        async () => (await api.get(`/exams/${data.examId}`)).data,
        (exam) => (exam.questions?.length || 0) > 0,
        { intervalMs: 2500, timeoutMs: 120000 }
      )
      toast.success('Exam generated')
      onGenerated?.()
      onOpenChange(false)
      navigate(`/exams/${data.examId}`)
    } catch (err) {
      const msg = err?.response?.data?.message || err?.message || 'Generation failed'
      toast.error(msg)
      setStatus(`Error: ${msg}`)
    } finally { setSubmitting(false) }
  }

  const onManualCreate = async (values) => {
    setSubmitting(true)
    try {
      const { data } = await api.post('/exams/create-manual', {
        title: values.title || 'Untitled Exam',
        subject: values.subject,
        class: values.classId,
        duration: Number(values.duration),
        dueDate: new Date(values.dueDate).toISOString(),
      })
      toast.success('Blank exam created')
      onGenerated?.()
      onOpenChange(false)
      navigate(`/exams/${data._id}/edit`)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to create')
    } finally { setSubmitting(false) }
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setDocFileName(file.name)
    
    try {
      const arrayBuffer = await file.arrayBuffer()
      const result = await mammoth.extractRawText({ arrayBuffer })
      const text = result.value
      
      const parsedQuestions = parseTextToQuestions(text)
      
      if (parsedQuestions.length === 0) {
        toast.error('Could not parse questions. Check formatting.')
        setDocQuestions([])
      } else {
        setDocQuestions(parsedQuestions)
        toast.success(`Parsed ${parsedQuestions.length} questions`)
      }
    } catch (err) {
      toast.error('Failed to read Word document')
    }
  }

  const parseTextToQuestions = (text) => {
    const questions = []
    const blocks = text.split(/\n(?=\d+\.\s)/)
    
    blocks.forEach(block => {
      if (!block.trim()) return;
      const lines = block.split('\n').map(l => l.trim()).filter(l => l)
      if (lines.length < 2) return
      
      const questionText = lines[0].replace(/^\d+\.\s*/, '')
      const options = []
      let correctAnswerLetter = ''
      
      lines.slice(1).forEach(line => {
        if (/^[A-D]\.\s/.test(line)) {
          options.push(line.replace(/^[A-D]\.\s*/, ''))
        } else if (line.toLowerCase().startsWith('answer:')) {
          correctAnswerLetter = line.replace(/answer:\s*/i, '').trim().toUpperCase()
        }
      })
      
      let correctAnswer = ''
      if (options.length > 0 && correctAnswerLetter) {
        const charCode = correctAnswerLetter.charCodeAt(0) - 65
        if (charCode >= 0 && charCode < options.length) {
          correctAnswer = options[charCode]
        }
      }

      questions.push({
        questionText,
        type: options.length > 0 ? 'MCQ' : 'SHORT_ANSWER',
        options,
        correctAnswer,
        points: 1
      })
    })
    return questions
  }

  const onImportSubmit = async (values) => {
    if (docQuestions.length === 0) {
      toast.error('Please upload a valid document first')
      return
    }
    setSubmitting(true)
    try {
      const { data: exam } = await api.post('/exams/create-manual', {
        title: values.title || `Imported: ${docFileName}`,
        subject: values.subject,
        class: values.classId,
        duration: Number(values.duration),
        dueDate: new Date(values.dueDate).toISOString(),
      })
      
      await api.patch(`/exams/${exam._id}/questions`, { questions: docQuestions })
      
      toast.success('Exam imported successfully')
      onGenerated?.()
      onOpenChange(false)
      navigate(`/exams/${exam._id}/edit`)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Import failed')
    } finally { setSubmitting(false) }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create an exam</DialogTitle>
          <DialogDescription>Choose how you want to start.</DialogDescription>
        </DialogHeader>

        <form onSubmit={form.handleSubmit(handleAction)} className="space-y-5 pt-2">
          
          {/* Common Metadata */}
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Title (optional)</Label>
              <Input placeholder="e.g. Mid-term Exam" {...form.register('title')} />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Subject</Label>
                <Select value={form.watch('subject')} onValueChange={(v) => form.setValue('subject', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select">
                      {(value) => subjects.find((s) => s._id === value)?.name ?? 'Select'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {subjects.map((s) => <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {form.formState.errors.subject && <p className="text-xs text-destructive">{form.formState.errors.subject.message}</p>}
              </div>
              <div className="space-y-2">
                <Label>Class</Label>
                <Select value={form.watch('classId')} onValueChange={(v) => form.setValue('classId', v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select">
                      {(value) => classes.find((c) => c._id === value)?.name ?? 'Select'}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map((c) => <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>)}
                  </SelectContent>
                </Select>
                {form.formState.errors.classId && <p className="text-xs text-destructive">{form.formState.errors.classId.message}</p>}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Duration (min)</Label>
                <Input type="number" min="5" {...form.register('duration')} />
              </div>
              <div className="space-y-2">
                <Label>Due date</Label>
                <Input type="date" {...form.register('dueDate')} />
              </div>
            </div>
          </div>

          <hr className="border-border" />

          {/* Method Selection */}
          <div className="space-y-2">
            <Label>How do you want to add questions?</Label>
            <Select value={method} onValueChange={(v) => form.setValue('creationMethod', v)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="ai">Generate with AI</SelectItem>
                <SelectItem value="manual">Start Blank (Manual)</SelectItem>
                <SelectItem value="import">Import from Word</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Conditional Fields for AI */}
          {method === 'ai' && (
            <div className="space-y-4 p-4 bg-muted/30 rounded-lg border border-border">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Question Type</Label>
                  <Select value={form.watch('qType')} onValueChange={(v) => form.setValue('qType', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="MCQ">Multiple Choice</SelectItem>
                      <SelectItem value="SHORT_ANSWER">Typed Answer</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Difficulty</Label>
                  <Select value={form.watch('difficulty')} onValueChange={(v) => form.setValue('difficulty', v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Easy">Easy</SelectItem>
                      <SelectItem value="Medium">Medium</SelectItem>
                      <SelectItem value="Hard">Hard</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label>Topic</Label>
                <Input placeholder="e.g. Algebra" {...form.register('topic')} />
              </div>
              <div className="space-y-2">
                <Label>Number of questions</Label>
                <Input type="number" min="1" max="50" {...form.register('count')} />
              </div>
            </div>
          )}

          {/* Conditional Fields for Word Import */}
          {method === 'import' && (
            <div className="space-y-4 p-4 bg-muted/30 rounded-lg border border-border">
              <div className="space-y-2">
                <Label>Upload Word Document (.docx)</Label>
                <Input type="file" accept=".docx" onChange={handleFileUpload} />
                <p className="text-xs text-muted-foreground">
                  Format: Start questions with "1.", options with "A.", and end with "Answer: A"
                </p>
              </div>
              {docQuestions.length > 0 && (
                <div className="bg-background p-2 rounded text-sm border border-border">
                  <p className="font-medium text-emerald-600 dark:text-emerald-400">
                    Ready to import {docQuestions.length} questions.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Status */}
          {status && (
            <p className="text-sm text-center text-muted-foreground">{status}</p>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)} disabled={submitting}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting || (method === 'import' && docQuestions.length === 0)}>
              {submitting ? 'Processing…' : 
               method === 'manual' ? 'Create Blank Draft' : 
               method === 'import' ? 'Import & Save' : 
               'Generate Questions'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}