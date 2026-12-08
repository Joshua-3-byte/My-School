import { useEffect, useState } from 'react'
import { Printer } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import PageHeader from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

export default function ReportCardPage() {
  const { user } = useAuth()
  const isStudent = user?.role === 'student'

  const [classes, setClasses] = useState([])
  const [terms, setTerms] = useState([])
  const [classId, setClassId] = useState(null)
  const [term, setTerm] = useState(null)
  const [students, setStudents] = useState([])
  const [studentId, setStudentId] = useState(isStudent ? user?._id : null)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    ;(async () => {
      try {
        const [c, t] = await Promise.all([
          api.get('/classes'),
          api.get('/offline-results/terms'),
        ])
        setClasses(c.data?.classes || c.data || [])
        setTerms(t.data || [])
      } catch {}
    })()
  }, [])

  useEffect(() => {
    if (!classId || isStudent) return
    ;(async () => {
      try {
        // FIXED: /auth is the correct endpoint
        const { data } = await api.get(`/auth?role=student&studentClass=${classId}&limit=200`)
        setStudents(data.users || [])
      } catch { setStudents([]) }
    })()
  }, [classId, isStudent])

  useEffect(() => {
    if (!studentId || !term) { setData(null); return }
    ;(async () => {
      setLoading(true)
      try {
        const { data } = await api.get(`/offline-results/transcript/${studentId}?term=${encodeURIComponent(term)}`)
        setData(data)
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to load transcript')
      } finally { setLoading(false) }
    })()
  }, [studentId, term])

  const selectedClass = classes.find(c => c._id === classId)
  const selectedStudent = students.find(s => s._id === studentId)

  return (
    <div className="space-y-4">
      <PageHeader title="Report Card" description="Official transcript of offline exam results." />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 print:hidden">
        {!isStudent && (
          <div className="space-y-1">
            <Label className="text-xs">Class</Label>
            <Select value={classId || ''} onValueChange={setClassId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select class">
                  {selectedClass ? `${selectedClass.name}${selectedClass.section ? ` · ${selectedClass.section}` : ''}` : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {classes.map((c) => (
                  <SelectItem key={c._id} value={c._id}>{c.name}{c.section ? ` · ${c.section}` : ''}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {!isStudent && (
          <div className="space-y-1">
            <Label className="text-xs">Student</Label>
            <Select value={studentId || ''} onValueChange={setStudentId} disabled={!classId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select student">
                  {selectedStudent ? selectedStudent.name : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <div className="space-y-1">
          <Label className="text-xs">Term</Label>
          <Select value={term || ''} onValueChange={setTerm}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select term">
                {term || null}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {terms.map((t) => (
                <SelectItem key={t} value={t}>{t}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading ? (
        <div className="p-8 text-center text-muted-foreground">Loading transcript...</div>
      ) : data ? (
        <>
          <div className="border bg-white text-black p-8 shadow-sm max-w-4xl mx-auto print:shadow-none print:border-0 print:p-0">
            <div className="text-center space-y-2 mb-8 border-b pb-6">
              <h1 className="text-2xl font-bold tracking-widest uppercase">JOOMO KENYATTA UNIVERSITY OF AGRICULTURE AND TECHNOLOGY</h1>
              <p className="text-sm font-semibold">P.O. BOX 62000-00200, NAIROBI, KENYA</p>
              <p className="text-xs text-muted-foreground">Telephone: +254-20-9271210/1/2, Email: info@jkuat.ac.ke</p>
              <div className="mt-4"><h2 className="text-lg font-bold">OFFICIAL TRANSCRIPT</h2></div>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
              <div>
                <p><span className="font-semibold">STUDENT NAME:</span> {data.student.name}</p>
                <p><span className="font-semibold">PROGRAMME:</span> BSc. INDUSTRIAL CHEMISTRY</p>
                <p><span className="font-semibold">DEPARTMENT:</span> CHEMISTRY</p>
                <p><span className="font-semibold">FACULTY:</span> SCIENCE</p>
              </div>
              <div className="text-right">
                <p><span className="font-semibold">REG. NO:</span> {data.student._id.slice(-8).toUpperCase()}</p>
                <p><span className="font-semibold">DATE:</span> {new Date().toLocaleDateString()}</p>
                <p><span className="font-semibold">TERM:</span> {data.term}</p>
              </div>
            </div>

            <Table className="border-t border-b border-black text-sm">
              <TableHeader>
                <TableRow className="border-b border-black hover:bg-transparent">
                  <TableHead className="text-black font-bold">SUBJECT</TableHead>
                  <TableHead className="text-black font-bold w-24">SCORE</TableHead>
                  <TableHead className="text-black font-bold w-24">BAND</TableHead>
                  <TableHead className="text-black font-bold w-24">POINTS</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.results.map((r) => (
                  <TableRow key={r.subject._id} className="border-b border-gray-300 hover:bg-transparent">
                    <TableCell className="py-2">{r.subject.name}</TableCell>
                    <TableCell className="py-2">{r.score} / {r.totalPoints}</TableCell>
                    <TableCell className="py-2">{r.subBand}</TableCell>
                    <TableCell className="py-2">{r.points}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            <div className="mt-6 flex justify-between text-sm font-semibold">
              <p>Total Subjects: {data.summary.subjectCount}</p>
              <p>Total Points: {data.summary.totalPoints}</p>
              <p>Average Points: {data.summary.averagePoints}</p>
            </div>

            <div className="mt-12 text-xs text-muted-foreground border-t pt-4">
              <h4 className="font-bold mb-2">KEY TO GRADING SYSTEM</h4>
              <div className="grid grid-cols-2 gap-4">
                <div><p>EE1 - 8 Points</p><p>EE2 - 7 Points</p><p>ME1 - 6 Points</p><p>ME2 - 5 Points</p></div>
                <div><p>AE2 - 4 Points</p><p>AE1 - 3 Points</p><p>BE2 - 2 Points</p><p>BE1 - 1 Point</p></div>
              </div>
              <p className="mt-4 text-center italic">This document is not valid without the official signature and seal of the University.</p>
            </div>
          </div>

          <div className="flex justify-center print:hidden">
            <Button variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4 mr-2" /> Print / Save as PDF
            </Button>
          </div>
        </>
      ) : (
        <div className="p-8 text-center text-muted-foreground border rounded-lg bg-card">
          Select a term {!isStudent && '(and a class and student)'} to generate the transcript.
        </div>
      )}
    </div>
  )
}