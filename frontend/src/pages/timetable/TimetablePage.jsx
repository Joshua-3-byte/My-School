import { useCallback, useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import api from '@/lib/api'
import { useAuth } from '@/context/AuthContext'
import PageHeader from '@/components/shared/PageHeader'
import GenerateTimetableDialog from './GenerateTimetableDialog'
import EditPeriodDialog from './EditPeriodDialog'
import TimetableGrid from './TimetableGrid'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

export default function TimetablePage() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const isStudent = user?.role === 'student'

  const [classes, setClasses] = useState([])
  const [classId, setClassId] = useState('')
  const [selectedClass, setSelectedClass] = useState(null)
  const [classSubjects, setClassSubjects] = useState([])
  const [teachers, setTeachers] = useState([])
  const [timetable, setTimetable] = useState(null)
  const [loading, setLoading] = useState(false)
  
  const [dialogOpen, setDialogOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)

  // Edit period state
  const [editOpen, setEditOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  
  // Clear period state
  const [clearTarget, setClearTarget] = useState(null)
  const [clearOpen, setClearOpen] = useState(false)

  useEffect(() => {
    if (!isAdmin) return
    ;(async () => {
      try {
        const { data } = await api.get('/classes', { params: { limit: 100 } })
        setClasses(data.classes || [])
      } catch (err) {
        toast.error(err?.response?.data?.message || 'Failed to load classes')
      }
    })()
  }, [isAdmin])

  useEffect(() => {
    if (isStudent && user?.studentClass) {
      const id =
        typeof user.studentClass === 'object'
          ? user.studentClass._id
          : user.studentClass
      if (id) setClassId(id)
    }
  }, [isStudent, user?.studentClass])

  useEffect(() => {
    if (!classId) {
      setSelectedClass(null)
      setClassSubjects([])
      return
    }
    const cls = classes.find((c) => c._id === classId)
    setSelectedClass(cls || null)

    ;(async () => {
      try {
        const [subjectsRes, teachersRes] = await Promise.all([
          api.get('/subjects', { params: { limit: 200 } }),
          isAdmin ? api.get('/auth', { params: { role: 'teacher', limit: 200 } }) : Promise.resolve({ data: {} }),
        ])
        const allSubjects = subjectsRes.data.subjects || []
        setClassSubjects(allSubjects)
        setTeachers(teachersRes.data.users || [])
      } catch {
        setClassSubjects([])
      }
    })()
  }, [classId, classes, isAdmin])

  const loadTimetable = useCallback(async (id) => {
    if (!id) return
    setLoading(true)
    setTimetable(null)
    try {
      const { data } = await api.get(`/timetables/${id}`)
      setTimetable(data)
    } catch (err) {
      if (err?.response?.status !== 404) {
        toast.error(err?.response?.data?.message || 'Failed to load timetable')
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (classId) loadTimetable(classId)
  }, [classId, loadTimetable])

  const handleEditCell = (day, periodIndex, period) => {
    setEditTarget({ day, periodIndex, period })
    setEditOpen(true)
  }

  // 1. Trigger the custom pop-up
  const handleClearCellClick = (day, periodIndex) => {
    setClearTarget({ day, periodIndex })
    setClearOpen(true)
  }

  // 2. Execute the clear when confirmed
  const confirmClear = async () => {
    if (!clearTarget) return
    try {
      await api.patch(`/timetables/${classId}/period`, {
        day: clearTarget.day,
        periodIndex: clearTarget.periodIndex,
        period: null,
      })
      toast.success('Period cleared')
      loadTimetable(classId)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Clear failed')
    } finally {
      setClearOpen(false)
      setClearTarget(null)
    }
  }

  const handleDelete = async () => {
    try {
      await api.delete(`/timetables/${classId}`)
      toast.success('Timetable deleted')
      setDeleteOpen(false)
      setTimetable(null)
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Delete failed')
    }
  }

  return (
    <div>
      <PageHeader
        title="Timetable"
        description={
          isStudent
            ? 'Your weekly class schedule.'
            : 'Generate, edit, or delete the weekly schedule.'
        }
      />

      <div className="mb-4 flex flex-wrap gap-2 items-center">
        {isAdmin ? (
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger className="w-64">
              <SelectValue placeholder="Select a class">
                {selectedClass?.name ?? 'Select a class'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => (
                <SelectItem key={c._id} value={c._id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : (
          <div className="text-sm text-muted-foreground">
            {isStudent
              ? 'Your class timetable loads automatically.'
              : 'Ask an admin to generate a timetable for your class.'}
          </div>
        )}

        {isAdmin && (
          <div className="flex gap-2">
            <Button onClick={() => setDialogOpen(true)} disabled={!classId}>
              <Plus className="h-4 w-4 mr-2" /> Configure & Generate
            </Button>
            {timetable && (
              <Button
                variant="outline"
                onClick={() => setDeleteOpen(true)}
                className="text-destructive hover:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-2" /> Delete timetable
              </Button>
            )}
          </div>
        )}
      </div>

      {loading && <Skeleton className="h-96 w-full" />}

      {!loading && !timetable && classId && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No timetable yet
            {isAdmin && '. Click "Configure & Generate" to create one.'}
            {isStudent && '. Ask your class teacher to generate one.'}
          </CardContent>
        </Card>
      )}

      {!loading && timetable && (
        <TimetableGrid
          schedule={timetable.schedule}
          editable={isAdmin}
          onEditCell={handleEditCell}
          onClearCell={handleClearCellClick}
        />
      )}

      {isAdmin && (
        <GenerateTimetableDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          classId={classId}
          className={selectedClass?.name}
          subjects={classSubjects}
          onGenerated={(tt) => setTimetable(tt)}
        />
      )}

      {isAdmin && editTarget && (
        <EditPeriodDialog
          open={editOpen}
          onOpenChange={setEditOpen}
          classId={classId}
          day={editTarget.day}
          periodIndex={editTarget.periodIndex}
          period={editTarget.period}
          subjects={classSubjects}
          teachers={teachers}
          onSaved={() => loadTimetable(classId)}
        />
      )}

      {/* Custom Clear Period Dialog */}
      <AlertDialog open={clearOpen} onOpenChange={setClearOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Clear this period?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove the subject and teacher from this slot. The cell will become a Free period.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setClearTarget(null)}>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmClear}>
              Clear period
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Timetable Dialog */}
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this timetable?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove the timetable for <strong>{selectedClass?.name}</strong>. You can regenerate later.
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