import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import {
  createSubject,
  getAllSubjects,
  getSubjectById, // <-- Make sure this is imported
  updateSubject,
  deleteSubject,
  deleteAllSubjects,
} from "../Controllers/subjectController.js";

const router = express.Router()

router.post('/create', protect, authorize('admin'), createSubject)

router.get('/', protect, authorize('admin', 'teacher'), getAllSubjects)

// THIS MUST BE HERE BEFORE THE DELETE ROUTES
router.get('/:id', protect, authorize('admin', 'teacher'), getSubjectById)

router.delete('/delete-all', protect, authorize('admin'), deleteAllSubjects)
router.delete('/delete/:id', protect, authorize('admin'), deleteSubject)
router.patch('/update/:id', protect, authorize('admin'), updateSubject)

export default router