import { useEffect, useState, useRef } from 'react'
import { FileSpreadsheet, CheckCircle2, AlertCircle, UploadCloud, X } from 'lucide-react'
import { toast } from 'sonner'
import * as XLSX from 'xlsx'
import api from '@/lib/api'
import PageHeader from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

const BANDS = [
  { subBand: "EE1", min: 90, max: 100, points: 8 },
  { subBand: "EE2", min: 75, max: 89,  points: 7 },
  { subBand: "ME1", min: 58, max: 74,  points: 6 },
  { subBand: "ME2", min: 42, max: 57,  points: 5 },
  { subBand: "AE2", min: 31, max: 40,  points: 4 },
  { subBand: "AE1", min: 21, max: 30,  points: 3 },
  { subBand: "BE2", min: 11, max: 20,  points: 2 },
  { subBand: "BE1", min: 1,  max: 10,  points: 1 },
]
function previewBand(score, totalPoints) {
  const tp = Number(totalPoints) || 100
  const pct = tp > 0 ? (Number(score) / tp) * 100 : 0
  if (pct <= 0) return { subBand: '', points: 0, pct: 0 }
  const m = BANDS.find((b) => pct >= b.min && pct <= b.max)
  return m ? { subBand: m.subBand, points: m.points, pct: +pct.toFixed(1) } : { subBand: '', points: 0, pct: +pct.toFixed(1) }
}

export default function OfflineResultsPage() {
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [classId, setClassId] = useState(null)
  const [subjectId, setSubjectId] = useState(null)
  const [term, setTerm] = useState('')
  const [totalPoints, setTotalPoints] = useState(100)
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState([])
  const [saving, setSaving] = useState(false)
  const fileInputRef = useRef(null)

  useEffect(() => {
    ;(async () => {
      try {
        const [c, s] = await Promise.all([api.get('/classes'), api.get('/subjects')])
        setClasses(c.data?.classes || c.data || [])
        setSubjects(s.data?.subjects || s.data || [])
      } catch {}
    })()
  }, [])

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!classId) {
      toast.error('Pick a class before uploading so students can be matched.')
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }
    setFileName(file.name)

    // FIXED: /auth is the correct endpoint, not /users
    let byName = new Map()
    try {
      const { data } = await api.get(`/auth?role=student&studentClass=${classId}&limit=200`)
      const list = data.users || []
      byName = new Map(list.map((s) => [s.name.trim().toLowerCase(), s]))
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to load students for this class')
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    const buf = await file.arrayBuffer()
    const wb = XLSX.read(buf)
    const ws = wb.Sheets[wb.SheetNames[0]]
    const json = XLSX.utils.sheet_to_json(ws, { defval: '' })

    const parsed = json.map((r) => {
      const name = String(r.Name || r.name || r.Student || r.student || '').trim()
      const rawScore = r.Score ?? r.score ?? r.Marks ?? r.marks ?? 0
      const scoreNum = Number(rawScore)
      const remarks = String(r.Remarks || r.remarks || '')
      const band = previewBand(scoreNum, totalPoints)
      return {
        name,
        score: Number.isNaN(scoreNum) ? '' : scoreNum,
        remarks,
        matched: byName.has(name.toLowerCase()),
        band,
      }
    })
    setRows(parsed)
    if (parsed.length === 0) toast.warning('No rows found in this sheet.')
  }

  const handleSave = async () => {
    if (!classId || !subjectId || !term.trim()) return toast.error('Pick a class, subject and enter a term.')
    if (rows.length === 0) return toast.error('No rows to save.')
    setSaving(true)
    try {
      const { data } = await api.post('/offline-results/bulk', {
        classId, subjectId, term, totalPoints: Number(totalPoints) || 100, sourceFile: fileName,
        rows: rows.map(({ name, score, remarks }) => ({ name, score, remarks })),
      })
      toast.success(data.message)
      if (data.skipped?.length) toast.warning(`${data.skipped.length} rows skipped — check names.`)
      setRows([]); setFileName('')
      if (fileInputRef.current) fileInputRef.current.value = ''
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Upload failed')
    } finally { setSaving(false) }
  }

  const selectedClass = classes.find(c => c._id === classId)
  const selectedSubject = subjects.find(s => s._id === subjectId)

  return (
    <div>
      <PageHeader
        title="Offline Results"
        description="Upload scores for exams held on paper. Excel or manual entry."
      />

      <div className="rounded-lg border bg-card p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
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
          <div className="space-y-1">
            <Label className="text-xs">Subject</Label>
            <Select value={subjectId || ''} onValueChange={setSubjectId}>
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Select subject">
                  {selectedSubject ? selectedSubject.name : null}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {subjects.map((s) => (
                  <SelectItem key={s._id} value={s._id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Term</Label>
            <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="e.g. Term 1 2025" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Total Points</Label>
            <Input type="number" value={totalPoints} onChange={(e) => setTotalPoints(e.target.value)} />
          </div>
        </div>

        <div className="pt-2">
          {!fileName ? (
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-muted-foreground/25 rounded-xl p-6 text-center cursor-pointer hover:bg-muted/30 hover:border-primary/50 transition-colors"
            >
              <UploadCloud className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm font-medium">Click to upload Excel file</p>
              <p className="text-xs text-muted-foreground mt-1">Accepts .xlsx, .xls, .csv</p>
            </div>
          ) : (
            <div className="flex items-center gap-3 p-3 border rounded-xl bg-muted/20">
              <div className="p-2 bg-background rounded-lg border shadow-sm">
                <FileSpreadsheet className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{fileName}</p>
                <p className="text-xs text-muted-foreground">Ready to preview</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => { setFileName(''); setRows([]); if (fileInputRef.current) fileInputRef.current.value = ''; }}>
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            ref={fileInputRef}
            onChange={handleFile}
          />
        </div>

        {rows.length > 0 && (
          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead>Band</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r, i) => (
                  <TableRow key={i}>
                    <TableCell>{r.name}</TableCell>
                    <TableCell>{r.score}</TableCell>
                    <TableCell>
                      {r.band?.subBand ? <Badge variant="outline">{r.band.subBand} · {r.band.points} pt</Badge> : '—'}
                    </TableCell>
                    <TableCell>
                      {r.matched ? (
                        <Badge className="gap-1"><CheckCircle2 className="h-3 w-3" /> Match</Badge>
                      ) : (
                        <Badge variant="outline" className="gap-1 text-orange-600 border-orange-600">
                          <AlertCircle className="h-3 w-3" /> No match
                        </Badge>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex justify-end">
          <Button onClick={handleSave} disabled={saving || rows.length === 0}>
            {saving ? 'Saving…' : `Save ${rows.length} result${rows.length === 1 ? '' : 's'}`}
          </Button>
        </div>
      </div>
    </div>
  )
}