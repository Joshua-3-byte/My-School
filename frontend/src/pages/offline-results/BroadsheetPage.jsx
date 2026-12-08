import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import api from '@/lib/api'
import PageHeader from '@/components/shared/PageHeader'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

export default function BroadsheetPage() {
  const [classes, setClasses] = useState([])
  const [terms, setTerms] = useState([])
  const [classId, setClassId] = useState(null)
  const [term, setTerm] = useState(null)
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
    if (!classId || !term) return
    ;(async () => {
      setLoading(true)
      try {
        const { data } = await api.get('/offline-results/broadsheet', {
          params: { classId, term },
        })
        setData(data)
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to load broadsheet')
      } finally { setLoading(false) }
    })()
  }, [classId, term])

  const selectedClass = classes.find(c => c._id === classId)

  return (
    <div>
      <PageHeader title="Broadsheet" description="All subjects, all students, one grid." />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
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
                <SelectItem key={c._id} value={c._id}>
                  {c.name}{c.section ? ` · ${c.section}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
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
        <Skeleton className="h-64 w-full" />
      ) : !data ? (
        <div className="rounded-lg border bg-card p-8 text-center text-muted-foreground">
          Pick a class and term to see the broadsheet.
        </div>
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="sticky left-0 bg-card">Student</TableHead>
                {data.subjects.map((s) => (
                  <TableHead key={s._id}>{s.name}</TableHead>
                ))}
                <TableHead>Total Pts</TableHead>
                <TableHead>Avg Pts</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.rows.map((r) => (
                <TableRow key={r.student._id}>
                  <TableCell className="font-medium sticky left-0 bg-card">{r.student.name}</TableCell>
                  {data.subjects.map((s) => {
                    const cell = r.scores[s._id.toString()]
                    return (
                      <TableCell key={s._id}>
                        {cell ? (
                          <div className="flex flex-col">
                            <span className="font-medium">{cell.score} / {cell.totalPoints}</span>
                            <span className="text-xs text-muted-foreground">
                              {cell.subBand || '—'} · {cell.points} pt{cell.points === 1 ? '' : 's'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    )
                  })}
                  <TableCell className="font-bold">{r.totalPoints}</TableCell>
                  <TableCell>{r.averagePoints}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}