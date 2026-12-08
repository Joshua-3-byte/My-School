import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router'
import { ArrowLeft, CheckCircle2, Wand2, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import GradeSubmissionDialog from './GradeSubmissionDialog'

export default function ExamResponsesPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [exam, setExam] = useState(null)
  const [submissions, setSubmissions] = useState([])
  const [loading, setLoading] = useState(true)
  const [gradingSubmission, setGradingSubmission] = useState(null)
  const [autoGrading, setAutoGrading] = useState(false)
  const [confirmAutoGrade, setConfirmAutoGrade] = useState(false)

  useEffect(() => {
    ;(async () => {
      try {
        const [examRes, subRes] = await Promise.all([
          api.get(`/exams/${id}`),
          api.get(`/exams/${id}/submissions`),
        ])
        setExam(examRes.data)
        setSubmissions(subRes.data || [])
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to load data')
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

  const runAutoGradeMCQ = async () => {
    setAutoGrading(true)
    try {
      const { data } = await api.post(`/exams/${id}/auto-grade-mcq`)
      const parts = []
      parts.push(`${data.graded} submission${data.graded === 1 ? '' : 's'} graded`)
      if (data.skippedAlreadyGraded) parts.push(`${data.skippedAlreadyGraded} already graded`)
      if (data.skippedNoMCQ) parts.push(`${data.skippedNoMCQ} with no MCQs`)
      toast.success(parts.join(' · '))
      await fetchSubmissions()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Auto-grading failed')
    } finally {
      setAutoGrading(false)
      setConfirmAutoGrade(false)
    }
  }

  if (loading) return <div className="p-8"><Skeleton className="h-64 w-full" /></div>
  if (!exam) return <div className="p-8">Exam not found.</div>

  return (
    <div className="space-y-6 p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate('/exams')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-xl font-semibold">Responses: {exam.title}</h1>
          <p className="text-sm text-muted-foreground">
            {exam.subject?.name} · {exam.class?.name}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setConfirmAutoGrade(true)}
          disabled={autoGrading || submissions.length === 0}
        >
          {autoGrading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" /> Grading…
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4 mr-2" /> Auto-grade MCQs
            </>
          )}
        </Button>
      </div>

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
                  No students have submitted this exam yet.
                </TableCell>
              </TableRow>
            ) : (
              submissions.map((sub) => (
                <TableRow key={sub._id}>
                  <TableCell className="font-medium">{sub.student?.name || 'Unknown'}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">
                    {sub.submittedAt ? new Date(sub.submittedAt).toLocaleString() : '—'}
                  </TableCell>
                  <TableCell className="font-bold">{sub.score || 0}</TableCell>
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

      <AlertDialog open={confirmAutoGrade} onOpenChange={setConfirmAutoGrade}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Auto-grade MCQs?</AlertDialogTitle>
            <AlertDialogDescription>
              Only multiple-choice questions will be scored for every ungraded submission.
              Short-answer questions stay untouched.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={autoGrading}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={runAutoGradeMCQ} disabled={autoGrading}>
              {autoGrading ? 'Grading…' : 'Auto-grade'}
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