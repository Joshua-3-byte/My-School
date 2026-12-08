import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router'
import { Plus, Trash2, Save, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import GradeSubmissionDialog from './GradeSubmissionDialog'

export default function ExamEditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [exam, setExam] = useState(null)
  const [questions, setQuestions] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [gradingSubmission, setGradingSubmission] = useState(null)

  useEffect(() => {
    ;(async () => {
      try {
        const [examRes, subRes] = await Promise.all([
          api.get(`/exams/${id}`),
          api.get(`/exams/${id}/submissions`).catch(() => ({ data: [] })),
        ])
        setExam(examRes.data)
        setQuestions(examRes.data.questions || [])
        setSubmissions(subRes.data || [])
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to load exam')
      } finally {
        setLoading(false)
      }
    })()
  }, [id])

  const fetchSubmissions = async () => {
    try {
      const { data } = await api.get(`/exams/${id}/submissions`)
      setSubmissions(data || [])
    } catch (err) {}
  }

  const updateQuestion = (index, field, value) => {
    setQuestions((prev) => {
      const next = [...prev]
      next[index] = { ...next[index], [field]: value }
      return next
    })
  }

  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      { type: 'MCQ', questionText: '', options: ['', '', '', ''], correctAnswer: '', points: 1 },
    ])
  }

  const removeQuestion = (index) => {
    setQuestions((prev) => prev.filter((_, i) => i !== index))
  }

  const handleOptionChange = (qIndex, optIndex, value) => {
    const q = questions[qIndex]
    const newOptions = [...(q.options || [])]
    newOptions[optIndex] = value
    updateQuestion(qIndex, 'options', newOptions)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await api.patch(`/exams/${id}/questions`, { questions })
      toast.success('Questions saved')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Save failed')
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteExam = async () => {
    try {
      await api.delete(`/exams/${id}`)
      toast.success('Exam deleted')
      navigate('/exams')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
      setDeleteOpen(false)
    }
  }

  if (loading) return <div className="p-8">Loading…</div>
  if (!exam) return <div className="p-8">Not found.</div>

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-12 p-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/exams')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-xl font-semibold">{exam.title}</h1>
          <p className="text-sm text-muted-foreground">
            {exam.subject?.name} · {exam.class?.name} · {exam.duration} min
          </p>
        </div>
        <div className="ml-auto flex gap-2">
          <Button variant="outline" className="text-destructive hover:text-destructive" onClick={() => setDeleteOpen(true)}>
            <Trash2 className="h-4 w-4 mr-2" /> Delete
          </Button>
          <Button variant="outline" onClick={handleSave} disabled={saving}>
            <Save className="h-4 w-4 mr-2" /> {saving ? 'Saving…' : 'Save Questions'}
          </Button>
        </div>
      </div>

      <Tabs defaultValue="questions">
        <TabsList className="grid w-full grid-cols-2 max-w-[400px]">
          <TabsTrigger value="questions">Questions</TabsTrigger>
          <TabsTrigger value="responses">
            Responses {submissions.length > 0 && `(${submissions.length})`}
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: QUESTIONS */}
        <TabsContent value="questions" className="space-y-4 mt-4">
          {questions.map((q, qIndex) => (
            <Card key={qIndex}>
              <CardContent className="p-4 space-y-4">
                <div className="flex justify-between items-start gap-2">
                  <Badge variant="outline">Q{qIndex + 1}</Badge>
                  <Button variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10" onClick={() => removeQuestion(qIndex)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label>Question Text</Label>
                  <Textarea
                    value={q.questionText}
                    onChange={(e) => updateQuestion(qIndex, 'questionText', e.target.value)}
                    placeholder="Enter the question…"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Type</Label>
                    <Select value={q.type || 'MCQ'} onValueChange={(v) => updateQuestion(qIndex, 'type', v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MCQ">Multiple Choice</SelectItem>
                        <SelectItem value="SHORT_ANSWER">Typed Answer</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>Points</Label>
                    <Input
                      type="number" min="1"
                      value={q.points || 1}
                      onChange={(e) => updateQuestion(qIndex, 'points', Number(e.target.value))}
                    />
                  </div>
                </div>

                {q.type === 'MCQ' && (
                  <div className="space-y-2">
                    <Label>Options</Label>
                    {(q.options || []).map((opt, optIndex) => (
                      <div key={optIndex} className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground w-4">{String.fromCharCode(65 + optIndex)}.</span>
                        <Input
                          value={opt}
                          onChange={(e) => handleOptionChange(qIndex, optIndex, e.target.value)}
                          placeholder={`Option ${optIndex + 1}`}
                        />
                        <div className="flex items-center gap-2 w-24 shrink-0">
                          <input
                            type="radio"
                            name={`correct-${qIndex}`}
                            checked={q.correctAnswer === opt && opt !== ''}
                            onChange={() => updateQuestion(qIndex, 'correctAnswer', opt)}
                            title="Mark as correct"
                          />
                          <span className="text-xs text-muted-foreground">Correct</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {q.type === 'SHORT_ANSWER' && (
                  <div className="space-y-2">
                    <Label>Expected / Model Answer</Label>
                    <Textarea
                      value={q.correctAnswer || ''}
                      onChange={(e) => updateQuestion(qIndex, 'correctAnswer', e.target.value)}
                      placeholder="The model answer…"
                    />
                  </div>
                )}
              </CardContent>
            </Card>
          ))}

          <div className="flex justify-center pt-4">
            <Button variant="outline" onClick={addQuestion} className="w-full max-w-sm border-dashed border-2">
              <Plus className="h-4 w-4 mr-2" /> Add Question Manually
            </Button>
          </div>
        </TabsContent>

        {/* TAB 2: RESPONSES */}
        <TabsContent value="responses" className="mt-4">
          <div className="rounded-lg border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Student</TableHead>
                  <TableHead>Submitted At</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-12"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {submissions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">
                      No submissions yet.
                    </TableCell>
                  </TableRow>
                ) : (
                  submissions.map((sub) => (
                    <TableRow key={sub._id}>
                      <TableCell className="font-medium">{sub.student?.name || 'Unknown'}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {new Date(sub.submittedAt).toLocaleString()}
                      </TableCell>
                      <TableCell className="font-bold">{sub.score}</TableCell>
                      <TableCell>
                        {sub.isGraded ? (
                          <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" /> Graded</Badge>
                        ) : (
                          <Badge variant="secondary">Needs Grading</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button variant="outline" size="sm" onClick={() => setGradingSubmission(sub)}>
                          Grade
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete exam?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{exam.title}</strong>. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteExam} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {gradingSubmission && (
        <GradeSubmissionDialog
          open={!!gradingSubmission}
          onOpenChange={(o) => !o && setGradingSubmission(null)}
          submission={gradingSubmission}
          exam={exam}
          onSaved={() => {
            fetchSubmissions()
            setGradingSubmission(null)
          }}
        />
      )}
    </div>
  )
}