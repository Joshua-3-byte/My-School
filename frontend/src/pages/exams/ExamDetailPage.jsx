import { useEffect, useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Clock, AlertTriangle } from 'lucide-react'
import api from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export default function ExamDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [exam, setExam] = useState(null)
  const [loading, setLoading] = useState(true)
  const [existingResult, setExistingResult] = useState(null)
  
  const [answers, setAnswers] = useState({})
  const [hasStarted, setHasStarted] = useState(false)
  const [timeLeft, setTimeLeft] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false)
  
  const answersRef = useRef(answers)

  useEffect(() => {
    answersRef.current = answers
  }, [answers])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [examRes, resultRes] = await Promise.all([
          api.get(`/exams/${id}`),
          user?.role === 'student'
            ? api.get(`/exams/${id}/result`).catch(() => null)
            : Promise.resolve(null),
        ])
        
        if (cancelled) return
        
        setExam(examRes.data)
        setExistingResult(resultRes?.data || null)
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to load exam')
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [id, user?.role])

  useEffect(() => {
    if (!hasStarted || timeLeft <= 0) return
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer)
          handleAutoSubmit()
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(timer)
  }, [hasStarted])

  useEffect(() => {
    if (!hasStarted || existingResult) return
    const handleBeforeUnload = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [hasStarted, existingResult])

  const handleStart = async () => {
    try {
      const { data } = await api.post(`/exams/${id}/start`)
      const startTime = new Date(data.startedAt).getTime()
      const durationMs = exam.duration * 60 * 1000
      const endTime = startTime + durationMs
      const now = Date.now()
      const remaining = Math.max(0, Math.floor((endTime - now) / 1000))

      if (remaining === 0) {
        toast.error('Time has already expired for this exam.')
        return
      }
      setTimeLeft(remaining)
      setHasStarted(true)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to start exam')
    }
  }

  const handleAnswer = (qid, value) => {
    setAnswers((prev) => ({ ...prev, [qid]: value }))
  }

  const handleAutoSubmit = async () => {
    if (submitting) return
    setSubmitting(true)
    try {
      const payload = {
        answers: Object.entries(answersRef.current).map(([questionId, answer]) => ({
          questionId, answer,
        })),
      }
      await api.post(`/exams/${id}/submit`, payload)
      toast.success('Time is up! Exam submitted.')
      navigate('/exams')
    } catch (err) {
      toast.error('Auto-submit failed. Please contact your teacher.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleManualSubmit = async () => {
    setSubmitting(true)
    setConfirmSubmitOpen(false)
    try {
      const payload = {
        answers: Object.entries(answers).map(([questionId, answer]) => ({
          questionId, answer,
        })),
      }
      await api.post(`/exams/${id}/submit`, payload)
      toast.success('Exam submitted successfully')
      navigate('/exams')
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Submit failed')
    } finally {
      setSubmitting(false)
    }
  }

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  if (loading) {
    return (
      <div className="space-y-4 p-6 max-w-4xl mx-auto">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40 w-full" />
      </div>
    )
  }

  if (!exam) return <div className="p-6">Exam not found.</div>

  const isStudent = user?.role === 'student'
  const questions = exam.questions || []

  // 1. TEACHER / ADMIN VIEW
  if (!isStudent) {
    return (
      <div className="space-y-6 p-6 max-w-4xl mx-auto">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{exam.title}</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {questions.length} questions · {exam.duration} min
            </p>
          </div>
          <Button variant="outline" onClick={() => navigate('/exams')}>Back</Button>
        </div>

        <div className="space-y-4">
          {questions.map((q, i) => {
            const isMCQ = q.type === 'MCQ' || (q.options && q.options.length > 0)
            return (
              <Card key={q._id || i}>
                <CardHeader>
                  <CardTitle className="text-base flex items-start gap-2">
                    <span className="text-muted-foreground">Q{i + 1}.</span>
                    <span>{q.questionText}</span>
                    <Badge variant="outline" className="ml-auto shrink-0">{q.points || 1} pt</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2">
                  {isMCQ ? (
                    (q.options || []).map((opt) => (
                      <Label key={opt} className={`flex items-center gap-2 p-2 rounded border ${q.correctAnswer === opt ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : ''}`}>
                        <input type="radio" disabled checked={q.correctAnswer === opt} />
                        <span>{opt}</span>
                        {q.correctAnswer === opt && <Badge variant="outline" className="ml-auto">Correct</Badge>}
                      </Label>
                    ))
                  ) : (
                    <div className="p-3 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md text-sm">
                      <p className="font-medium text-green-700 dark:text-green-300 mb-1">Expected Answer:</p>
                      <p>{q.correctAnswer || '—'}</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>
    )
  }

  // 2. STUDENT: ALREADY SUBMITTED
  if (existingResult) {
    const isGraded = existingResult.isGraded
    const resultMap = {}
    existingResult.answers?.forEach((ans) => {
      resultMap[ans.questionId] = ans
    })

    return (
      <div className="space-y-6 p-6 max-w-4xl mx-auto">
        <Card>
          <CardHeader>
            <CardTitle>Exam Submitted</CardTitle>
            <CardDescription>
              {isGraded 
                ? "Your teacher has graded this exam. Review your answers below." 
                : "Your submission was received and is pending review."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isGraded ? (
              <div className="mb-6">
                <p className="text-3xl font-bold text-primary">{existingResult.score} points</p>
              </div>
            ) : (
              <div className="p-4 bg-muted/50 rounded-lg border border-border inline-block mb-6">
                <p className="text-sm font-medium">Status: Pending Grading</p>
                <p className="text-xs text-muted-foreground mt-1">
                  The teacher is still reviewing written answers.
                </p>
              </div>
            )}
            
            <p className="text-sm text-muted-foreground mb-6">
              Submitted on {new Date(existingResult.submittedAt).toLocaleString()}
            </p>

            {/* Question Breakdown */}
            {isGraded && (
              <div className="space-y-4 border-t pt-6">
                <h3 className="font-semibold text-lg">Question Breakdown</h3>
                {questions.map((q, i) => {
                  const studentAns = resultMap[q._id?.toString()]
                  const isMCQ = q.type === 'MCQ' || (q.options && q.options.length > 0)
                  
                  return (
                    <Card key={q._id || i} className="bg-muted/30">
                      <CardHeader className="p-4 pb-2">
                        <CardTitle className="text-sm flex items-start gap-2">
                          <span className="text-muted-foreground">Q{i + 1}.</span>
                          <span>{q.questionText}</span>
                          <Badge variant="outline" className="ml-auto shrink-0">
                            {studentAns?.manualScore ?? 0} / {q.points || 1} pts
                          </Badge>
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="p-4 pt-0 space-y-3 text-sm">
                        <div className="space-y-1">
                          <p className="font-medium text-muted-foreground">Your Answer:</p>
                          <p className="bg-background p-2 rounded border">{studentAns?.answer || 'No answer'}</p>
                        </div>
                        {isMCQ && (
                          <div className="space-y-1">
                            <p className="font-medium text-green-600 dark:text-green-400">Correct Answer:</p>
                            <p className="bg-green-50 dark:bg-green-900/20 p-2 rounded border border-green-200 dark:border-green-800">
                              {studentAns?.correctAnswer || q.correctAnswer || '—'}
                            </p>
                          </div>
                        )}
                        {studentAns?.feedback && (
                          <div className="space-y-1">
                            <p className="font-medium text-primary">Teacher / AI Feedback:</p>
                            <p className="bg-primary/5 p-2 rounded border border-primary/20">
                              {studentAns.feedback}
                            </p>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            )}
            
            <Button className="mt-6" onClick={() => navigate('/exams')}>Back to Exams</Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // 3. STUDENT: NOT STARTED
  if (!hasStarted) {
    return (
      <div className="p-6 max-w-2xl mx-auto mt-10">
        <Card>
          <CardHeader>
            <CardTitle className="text-2xl">{exam.title}</CardTitle>
            <CardDescription>Please read the instructions carefully before beginning.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="rounded-lg border bg-muted/30 divide-y divide-border">
              <div className="flex justify-between p-3">
                <span className="text-muted-foreground">Subject</span>
                <span className="font-medium">{exam.subject?.name}</span>
              </div>
              <div className="flex justify-between p-3">
                <span className="text-muted-foreground">Questions</span>
                <span className="font-medium">{questions.length}</span>
              </div>
              <div className="flex justify-between p-3">
                <span className="text-muted-foreground">Time Limit</span>
                <span className="font-medium flex items-center gap-1">
                  <Clock className="h-4 w-4" /> {exam.duration} Minutes
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-border p-4 bg-background">
              <div className="flex items-start gap-3">
                <AlertTriangle className="h-5 w-5 text-muted-foreground shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-sm font-medium">Important Information</p>
                  <p className="text-sm text-muted-foreground">
                    Once you click "Begin Exam", the timer will start and cannot be paused. 
                    If you close the page or lose internet connection, your currently answered questions will be automatically submitted.
                  </p>
                </div>
              </div>
            </div>

            <Button size="lg" className="w-full" onClick={handleStart}>
              Begin Exam
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  // 4. STUDENT: ACTIVE EXAM
  return (
    <div className="space-y-6 p-6 max-w-4xl mx-auto pb-12">
      <div className="sticky top-0 z-10 bg-background/95 backdrop-blur border-b py-3 -mx-6 px-6 flex justify-between items-center shadow-sm">
        <div>
          <h1 className="text-lg font-semibold">{exam.title}</h1>
          <p className="text-xs text-muted-foreground">Do not refresh or close the page.</p>
        </div>
        <div className={`text-xl font-mono font-bold flex items-center gap-2 px-4 py-1 rounded-full ${timeLeft < 300 ? 'bg-destructive/10 text-destructive animate-pulse' : 'bg-primary/10 text-primary'}`}>
          <Clock className="h-5 w-5" /> {formatTime(timeLeft)}
        </div>
      </div>

      <div className="space-y-4">
        {questions.map((q, i) => {
          const isMCQ = q.type === 'MCQ' || (q.options && q.options.length > 0)
          return (
            <Card key={q._id || i}>
              <CardHeader>
                <CardTitle className="text-base flex items-start gap-2">
                  <span className="text-muted-foreground">Q{i + 1}.</span>
                  <span>{q.questionText}</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {isMCQ ? (
                  (q.options || []).map((opt) => (
                    <Label key={opt} className={`flex items-center gap-2 p-2 rounded border cursor-pointer ${answers[q._id] === opt ? 'border-primary bg-accent' : ''}`}>
                      <input
                        type="radio"
                        name={`q-${q._id || i}`}
                        value={opt}
                        checked={answers[q._id] === opt}
                        onChange={() => handleAnswer(q._id, opt)}
                      />
                      <span>{opt}</span>
                    </Label>
                  ))
                ) : (
                  <Textarea
                    placeholder="Type your answer here…"
                    value={answers[q._id] || ''}
                    onChange={(e) => handleAnswer(q._id, e.target.value)}
                  />
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Submit Button placed right after the questions */}
      <div className="flex justify-end pt-6 border-t mt-8">
        <Button onClick={() => setConfirmSubmitOpen(true)} disabled={submitting} size="lg">
          {submitting ? 'Submitting…' : 'Submit Final Answers'}
        </Button>
      </div>

      {/* Confirmation Dialog */}
      <AlertDialog open={confirmSubmitOpen} onOpenChange={setConfirmSubmitOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Exam?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to submit? You will not be able to change your answers or redo this exam.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={submitting}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleManualSubmit} disabled={submitting}>
              {submitting ? 'Submitting...' : 'Yes, Submit'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}