import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Plus, MoreHorizontal, Eye, Power, Send, Pencil, Trash2, BarChart } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { formatDate } from '@/lib/format'
import { useAuth } from '@/context/AuthContext'
import PageHeader from '@/components/shared/PageHeader'
import GenerateExamDialog from './GenerateExamDialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export default function ExamsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const canGenerate = user?.role === 'admin' || user?.role === 'teacher'
  const isStudent = user?.role === 'student'

  const [exams, setExams] = useState([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [selectedExam, setSelectedExam] = useState(null)

  const fetchExams = useCallback(async () => {
    setLoading(true)
    try {
      const { data } = await api.get('/exams')
      setExams(Array.isArray(data) ? data : [])
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load exams')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchExams() }, [fetchExams])

  const toggleActive = async (exam) => {
    try {
      const { data } = await api.patch(`/exams/${exam._id}/status`)
      toast.success(data.message || 'Status updated')
      setSelectedExam(null)
      fetchExams()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to update status')
    }
  }

  const handleDelete = async () => {
    if (!deleteTarget) return
    try {
      await api.delete(`/exams/${deleteTarget._id}`)
      toast.success('Exam deleted')
      setDeleteTarget(null)
      setSelectedExam(null)
      fetchExams()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
      setDeleteTarget(null)
    }
  }

  const handleRowClick = (exam) => {
    if (isStudent) {
      navigate(`/exams/${exam._id}`)
    } else {
      setSelectedExam(exam)
    }
  }

  // Helper to determine the display status for Admin/Teacher
  const getTeacherStatus = (exam) => {
    if (!exam.isActive) {
      if (new Date(exam.dueDate) < new Date()) {
        return <Badge variant="outline" className="text-orange-600 border-orange-600">Closed</Badge>
      }
      return <Badge variant="secondary">Draft</Badge>
    }
    
    const isPastDue = new Date(exam.dueDate) < new Date()
    if (isPastDue) {
      return <Badge variant="outline" className="text-orange-600 border-orange-600">Closed</Badge>
    }
    
    return <Badge>Active</Badge>
  }

  return (
    <div>
      <PageHeader
        title="Exams"
        description="Create exams, generate with AI, and review submissions."
        action={
          canGenerate && (
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="h-4 w-4 mr-2" /> Create Exam
            </Button>
          )
        }
      />

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>Questions</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(4)].map((_, i) => (
                <TableRow key={i}>
                  {[...Array(6)].map((_, j) => (
                    <TableCell key={j}><Skeleton className="h-4 w-24" /></TableCell>
                  ))}
                </TableRow>
              ))
            ) : exams.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                  No exams yet.
                </TableCell>
              </TableRow>
            ) : (
              exams.map((ex) => (
                <TableRow 
                  key={ex._id}
                  onClick={() => handleRowClick(ex)}
                  className="cursor-pointer hover:bg-accent/50 transition-colors"
                >
                  <TableCell className="font-medium">{ex.title}</TableCell>
                  <TableCell>{ex.subject?.name || '—'}</TableCell>
                  <TableCell>{ex.class?.name || '—'}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{formatDate(ex.dueDate)}</TableCell>
                  <TableCell>{ex.questions?.length || 0}</TableCell>
                  <TableCell>
                    {isStudent ? (
                      ex.studentSubmission ? (
                        ex.studentSubmission.submittedAt ? (
                          <Badge variant="secondary">Completed</Badge>
                        ) : (
                          <Badge variant="outline" className="text-orange-600 border-orange-600">Pending</Badge>
                        )
                      ) : (
                        <Badge>Available</Badge>
                      )
                    ) : (
                      getTeacherStatus(ex)
                    )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <GenerateExamDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onGenerated={fetchExams}
      />

      {/* --- ACTION MENU MODAL (For Admin/Teacher) --- */}
      <Dialog open={!!selectedExam} onOpenChange={(o) => !o && setSelectedExam(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{selectedExam?.title}</DialogTitle>
            <DialogDescription>
              {selectedExam?.subject?.name} · {selectedExam?.class?.name}
            </DialogDescription>
          </DialogHeader>
          
          <div className="flex flex-col gap-2 mt-4">
            <Button 
              variant="outline" 
              className="justify-start h-12" 
              onClick={() => navigate(`/exams/${selectedExam?._id}`)}
            >
              <Eye className="h-4 w-4 mr-3" /> View Exam Details
            </Button>
            
            <Button 
              variant="outline" 
              className="justify-start h-12" 
              onClick={() => navigate(`/exams/${selectedExam?._id}/responses`)}
            >
              <BarChart className="h-4 w-4 mr-3" /> View Responses & Grades
            </Button>

            {!selectedExam?.isActive && (
              <Button 
                variant="outline" 
                className="justify-start h-12" 
                onClick={() => navigate(`/exams/${selectedExam?._id}/edit`)}
              >
                <Pencil className="h-4 w-4 mr-3" /> Edit Questions
              </Button>
            )}

            <Button 
              variant="outline" 
              className="justify-start h-12" 
              onClick={() => toggleActive(selectedExam)}
            >
              <Power className="h-4 w-4 mr-3" /> 
              {selectedExam?.isActive ? 'Deactivate Exam' : 'Activate Exam'}
            </Button>

            <Button 
              variant="outline" 
              className="justify-start h-12 text-destructive hover:text-destructive hover:bg-destructive/10" 
              onClick={() => {
                setDeleteTarget(selectedExam)
                setSelectedExam(null)
              }}
            >
              <Trash2 className="h-4 w-4 mr-3" /> Delete Exam
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* --- DELETE CONFIRMATION --- */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete exam?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete <strong>{deleteTarget?.title}</strong>. 
              If students have already submitted answers, you will not be able to delete it.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}