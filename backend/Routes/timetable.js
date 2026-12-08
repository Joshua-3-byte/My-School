import express from "express"
import {
  generateTimetable,
  getTimetable,
  updateTimetablePeriod,
  deleteTimetable,
} from "../Controllers/timetableController.js"
import { protect, authorize } from "../middleware/auth.js"

const router = express.Router()

router.post('/generate', protect, authorize('admin'), generateTimetable)

router.get('/:classId', protect, getTimetable)

router.patch('/:classId/period', protect, authorize('admin'), updateTimetablePeriod)

router.delete('/:classId', protect, authorize('admin'), deleteTimetable)

export default router