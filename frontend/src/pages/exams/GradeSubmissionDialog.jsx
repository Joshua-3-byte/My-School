import { useState } from 'react'
import { toast } from 'sonner'
import api from '@/lib/api'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'

export default function GradeSubmissionDialog({ open, onOpenChange, submission, exam, onSaved }) {
  const [answers, setAnswers] = useState(submission.answers || [])
  const [saving, setSaving] = useState(false)

  const handleScoreChange = (index, val) => {
    const next = [...answers]
    next[index].manualScore = val === '' ? null : Number(val)
    setAnswers(next)
  }

  const handleFeedbackChange = (index, val) => {
    const next = [...answers]
    next[index].feedback = val
    setAnswers(next)
  }

  const saveGrade = async () => {
    setSaving(true)
    try {
      await api.patch(`/exams/submissions/${submission._id}/grade`, {
        answers,
        isGraded: true,
      })
      toast.success('Submission graded')
      onSaved?.()
      onOpenChange(false)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save grade')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Grade Submission: {submission.student?.name}</DialogTitle>
          <DialogDescription>
            Review the student's answers and assign a score for each question.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {exam.questions.map((q, i) => {
            const ansIndex = answers.findIndex(a => a.questionId === q._id.toString())
            const studentAns = ansIndex !== -1 ? answers[ansIndex] : { answer: '', manualScore: null, feedback: '' }

            return (
              <div key={q._id} className="border-b pb-4 last:border-0">
                <div className="flex justify-between items-start mb-2">
                  <div className="font-medium">
                    <span className="text-muted-foreground mr-2">Q{i + 1}.</span>
                    {q.questionText}
                  </div>
                  <Badge variant="outline">{q.points} pt</Badge>
                </div>

                <div className="grid grid-cols-2 gap-4 mt-3">
                  <div className="space-y-1">
                    <Label className="text-xs text-muted-foreground">Student Answer</Label>
                    <div className="p-2 bg-muted rounded-md text-sm min-h-[40px]">
                      {studentAns.answer || <span className="italic text-muted-foreground">No answer</span>}
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs text-green-600 dark:text-green-400">Correct / Expected Answer</Label>
                    <div className="p-2 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 rounded-md text-sm min-h-[40px]">
                      {q.correctAnswer || <span className="italic opacity-50">None provided</span>}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4 mt-3">
                  <div className="space-y-1 col-span-1">
                    <Label className="text-xs">Score</Label>
                    <Input
                      type="number"
                      min="0"
                      max={q.points || 1}
                      value={studentAns.manualScore ?? ''}
                      onChange={(e) => handleScoreChange(ansIndex, e.target.value)}
                      placeholder={`Max ${q.points || 1}`}
                    />
                  </div>
                  <div className="space-y-1 col-span-2">
                    <Label className="text-xs">Feedback (optional)</Label>
                    <Input
                      value={studentAns.feedback || ''}
                      onChange={(e) => handleFeedbackChange(ansIndex, e.target.value)}
                      placeholder="e.g. Good job, but missing step 2."
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={saveGrade} disabled={saving}>
            {saving ? 'Saving…' : 'Save Grade'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}