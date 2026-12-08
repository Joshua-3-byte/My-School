import { useRef, useState } from 'react'
import * as XLSX from 'xlsx'
import { toast } from 'sonner'
import api from '@/lib/api'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter,
  DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'

const COLUMNS = ['name', 'email', 'password', 'role', 'isActive', 'studentClass', 'teacherSubjects', 'parentEmail']

export default function ImportUsersDialog({ open, onOpenChange, onImported }) {
  const fileRef = useRef(null)
  const [rows, setRows] = useState([])
  const [fileName, setFileName] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [report, setReport] = useState(null)

  const handleFile = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setFileName(file.name)
    setReport(null)

    try {
      const buffer = await file.arrayBuffer()
      const wb = XLSX.read(buffer, { type: 'array' })
      const sheet = wb.Sheets[wb.SheetNames[0]]
      const json = XLSX.utils.sheet_to_json(sheet, { defval: '' })
      setRows(json)
      if (json.length === 0) toast.error('Spreadsheet is empty')
      else toast.success(`Parsed ${json.length} rows`)
    } catch (err) {
      console.error(err)
      toast.error('Failed to parse Excel file')
    }
  }

  const handleSubmit = async () => {
    if (rows.length === 0) {
      toast.error('No rows to import')
      return
    }
    setSubmitting(true)
    try {
      const { data } = await api.post('/auth/bulk-register', { users: rows })
      setReport(data)
      toast.success(data.message || 'Import complete')
      onImported?.()
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Import failed')
    } finally {
      setSubmitting(false)
    }
  }

  const reset = () => {
    setRows([])
    setFileName('')
    setReport(null)
    if (fileRef.current) fileRef.current.value = ''
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o) }}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Import users from Excel</DialogTitle>
          <DialogDescription>
            Columns required: <code>{COLUMNS.join(', ')}</code>.{' '}
            For students, optionally set <code>parentEmail</code> to link an existing parent.
            For teachers, use <code>teacherSubjects</code> (comma separated).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <Input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFile}
            className="h-auto cursor-pointer border-2 border-dashed border-primary/40 bg-muted/40 p-3 text-sm text-muted-foreground transition-colors hover:border-primary/70 hover:bg-muted/60 file:mr-4 file:cursor-pointer file:rounded-md file:border-0 file:bg-primary file:px-4 file:py-2 file:text-sm file:font-semibold file:text-primary-foreground file:shadow-sm hover:file:bg-primary/90"
          />
          {fileName && (
            <p className="text-sm text-muted-foreground">
              {fileName} · {rows.length} row(s)
            </p>
          )}

          {rows.length > 0 && !report && (
            <div className="max-h-64 overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    {COLUMNS.map((c) => <TableHead key={c}>{c}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.slice(0, 100).map((r, i) => (
                    <TableRow key={i}>
                      {COLUMNS.map((c) => (
                        <TableCell key={c} className="text-xs">
                          {String(r[c] ?? '')}
                        </TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {rows.length > 100 && (
                <p className="text-xs text-muted-foreground p-2">
                  Showing first 100 of {rows.length} rows
                </p>
              )}
            </div>
          )}

          {report && (
            <div className="space-y-3">
              <div className="flex gap-2">
                <Badge>Total: {report.total}</Badge>
                <Badge className="bg-green-600 text-white">
                  Success: {report.success.length}
                </Badge>
                <Badge variant="destructive">
                  Failed: {report.failed.length}
                </Badge>
              </div>
              {report.failed.length > 0 && (
                <div className="max-h-40 overflow-y-auto rounded-md border p-2 space-y-1 text-sm">
                  {report.failed.map((f, i) => (
                    <div key={i} className="text-destructive">
                      <strong>{f.email}</strong> — {f.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {!report && (
            <Button onClick={handleSubmit} disabled={submitting || rows.length === 0}>
              {submitting ? 'Importing…' : `Import ${rows.length} user(s)`}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
