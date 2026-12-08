import express from "express"
import {
  triggerExamGeneration,
  getExams,
  submitExam,
  getExamById,
  toggleExamStatus,
  getExamResult,
  createManualExam,
  updateExamQuestions,
  deleteExam,
  getExamSubmissions,
  gradeSubmission,
  startExam,
  getStudentResults,
  autoGradeMCQ,
  getResults,
} from "../Controllers/examController.js"
import { protect, authorize } from "../middleware/auth.js"

const router = express.Router()

// ---- Static / specific paths FIRST ----
router.post('/generate', protect, authorize('teacher', 'admin'), triggerExamGeneration)
router.post('/create-manual', protect, authorize('teacher', 'admin'), createManualExam)
router.get('/results', protect, authorize('admin', 'teacher'), getResults)
router.get('/student/results', protect, authorize('student'), getStudentResults)

// ---- Submission-level routes ----
router.patch('/submissions/:id/grade', protect, authorize('teacher', 'admin'), gradeSubmission)

// ---- Exam-scoped routes (param routes) ----
router.get('/', protect, authorize('teacher', 'student', 'admin'), getExams)
router.post('/:id/submit', protect, authorize('student', 'admin'), submitExam)
router.patch('/:id/status', protect, authorize('teacher', 'admin'), toggleExamStatus)
router.patch('/:id/questions', protect, authorize('teacher', 'admin'), updateExamQuestions)
router.get('/:id/result', protect, authorize('student', 'admin', 'teacher'), getExamResult)
router.get('/:id/submissions', protect, authorize('teacher', 'admin'), getExamSubmissions)
router.post('/:id/auto-grade-mcq', protect, authorize('teacher', 'admin'), autoGradeMCQ)
router.post('/:id/start', protect, authorize('student'), startExam)
router.get('/:id', protect, authorize('teacher', 'student', 'admin'), getExamById)
router.delete('/:id', protect, authorize('admin', 'teacher'), deleteExam)

export default router