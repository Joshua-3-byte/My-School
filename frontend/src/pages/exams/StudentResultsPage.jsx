import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Eye } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import PageHeader from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import GradeSubmissionDialog from './GradeSubmissionDialog'

export default function StudentResultsPage() {
  const { user } = useAuth()
  const isStudent = user?.role === 'student'
  return isStudent ? <StudentResultsView /> : <StaffResultsView />
}

function StudentResultsView() {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    ;(async () => {
      try {
        const { data } = await api.get('/exams/student/results')
        setResults(data || [])
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to load results')
      } finally { setLoading(false) }
    })()
  }, [])

  return (
    <div>
      <PageHeader title="My Results" description="View your performance on past exams." />
      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Exam</TableHead>
              <TableHead>Subject</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Score</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(3)].map((_, i) => (
                <TableRow key={i}>
                  {[...Array(6)].map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-24" /></TableCell>)}
                </TableRow>
              ))
            ) : results.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">You haven't taken any exams yet.</TableCell>
              </TableRow>
            ) : (
              results.map((res) => (
                <TableRow key={res._id}>
                  <TableCell className="font-medium">{res.exam?.title || 'Unknown Exam'}</TableCell>
                  <TableCell>{res.exam?.subject?.name || '—'}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{res.submittedAt ? new Date(res.submittedAt).toLocaleDateString() : '—'}</TableCell>
                  <TableCell className="font-bold">{res.isGraded ? `${res.score} / ${res.totalPoints}` : '—'}</TableCell>
                  <TableCell>{res.isGraded ? <Badge>Graded</Badge> : <Badge variant="secondary">Pending</Badge>}</TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/exams/${res.exam?._id}`}><Eye className="h-4 w-4 mr-2" /> View</Link>
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}

function StaffResultsView() {
  const [results, setResults] = useState([])
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 })
  const [loading, setLoading] = useState(true)
  const [exams, setExams] = useState([])
  const [classes, setClasses] = useState([])
  const [examId, setExamId] = useState(null)
  const [classId, setClassId] = useState(null)
  const [graded, setGraded] = useState(null)
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    ;(async () => {
      try {
        const [examsRes, classesRes] = await Promise.all([api.get('/exams'), api.get('/classes')])
        setExams(examsRes.data || [])
        setClasses(classesRes.data?.classes || classesRes.data || [])
      } catch {}
    })()
  }, [])

  const fetchResults = async (page = 1) => {
    setLoading(true)
    try {
      const params = { page, limit: 20 }
      if (examId) params.examId = examId
      if (classId) params.classId = classId
      if (graded) params.graded = graded
      if (from) params.from = from
      if (to) params.to = to
      const { data } = await api.get('/exams/results', { params })
      setResults(data.results || [])
      setPagination(data.pagination || { total: 0, page: 1, pages: 1 })
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load results')
    } finally { setLoading(false) }
  }

  useEffect(() => { fetchResults(1) /* eslint-disable-next-line */ }, [examId, classId, graded, from, to])

  const openDetail = async (submission) => {
    try {
      const { data } = await api.get(`/exams/${submission.exam._id}`)
      setSelected({ submission, exam: data })
    } catch (err) { toast.error(err?.response?.data?.message || 'Failed to load exam') }
  }

  const selectedExam = exams.find(e => e._id === examId)
  const selectedClass = classes.find(c => c._id === classId)

  return (
    <div>
      <PageHeader title="Assignments Results" description="All graded online submissions across exams." />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        <Select value={examId || ''} onValueChange={setExamId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All exams">{selectedExam ? selectedExam.title : null}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={null}>All exams</SelectItem>
            {exams.map((e) => <SelectItem key={e._id} value={e._id}>{e.title}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={classId || ''} onValueChange={setClassId}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All classes">
              {selectedClass ? `${selectedClass.name}${selectedClass.section ? ` · ${selectedClass.section}` : ''}` : null}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={null}>All classes</SelectItem>
            {classes.map((c) => <SelectItem key={c._id} value={c._id}>{c.name}{c.section ? ` · ${c.section}` : ''}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={graded || ''} onValueChange={setGraded}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="All statuses">
              {graded === 'graded' ? 'Graded' : graded === 'ungraded' ? 'Needs grading' : null}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={null}>All statuses</SelectItem>
            <SelectItem value="graded">Graded</SelectItem>
            <SelectItem value="ungraded">Needs grading</SelectItem>
          </SelectContent>
        </Select>
        <div className="space-y-1"><Label htmlFor="results-from" className="text-xs text-muted-foreground">From</Label><Input id="results-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div className="space-y-1"><Label htmlFor="results-to" className="text-xs text-muted-foreground">To</Label><Input id="results-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
      </div>

      <div className="rounded-lg border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Exam</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead>Score</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              [...Array(5)].map((_, i) => (
                <TableRow key={i}>{[...Array(7)].map((_, j) => <TableCell key={j}><Skeleton className="h-4 w-24" /></TableCell>)}</TableRow>
              ))
            ) : results.length === 0 ? (
              <TableRow><TableCell colSpan={7} className="text-center py-8 text-muted-foreground">No results match these filters.</TableCell></TableRow>
            ) : (
              results.map((r) => (
                <TableRow key={r._id}>
                  <TableCell className="font-medium">{r.student?.name || 'Unknown'}</TableCell>
                  <TableCell>{r.exam?.title || '—'}</TableCell>
                  <TableCell>{r.exam?.class?.name || '—'}{r.exam?.class?.section ? ` · ${r.exam.class.section}` : ''}</TableCell>
                  <TableCell className="text-muted-foreground text-sm">{r.submittedAt ? new Date(r.submittedAt).toLocaleDateString() : '—'}</TableCell>
                  <TableCell className="font-bold">{r.isGraded ? `${r.score} / ${r.totalPoints}` : '—'}</TableCell>
                  <TableCell>{r.isGraded ? <Badge>Graded</Badge> : <Badge variant="secondary">Needs grading</Badge>}</TableCell>
                  <TableCell>
                    <Button variant="outline" size="sm" onClick={() => openDetail(r)}><Eye className="h-4 w-4 mr-2" /> View</Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      {pagination.pages > 1 && (
        <div className="flex items-center justify-between mt-4 text-sm text-muted-foreground">
          <span>Page {pagination.page} of {pagination.pages} · {pagination.total} results</span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={pagination.page <= 1 || loading} onClick={() => fetchResults(pagination.page - 1)}>Previous</Button>
            <Button variant="outline" size="sm" disabled={pagination.page >= pagination.pages || loading} onClick={() => fetchResults(pagination.page + 1)}>Next</Button>
          </div>
        </div>
      )}

      {selected && (
        <GradeSubmissionDialog open={!!selected} onOpenChange={(o) => !o && setSelected(null)} submission={selected.submission} exam={selected.exam} onSaved={() => { fetchResults(pagination.page); setSelected(null); }} />
      )}
    </div>
  )
}