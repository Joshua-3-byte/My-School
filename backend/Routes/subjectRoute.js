import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import {
  createSubject,
  getAllSubjects,
  updateSubject,
  deleteSubject,
  deleteAllSubjects,
} from "../Controllers/subjectController.js";

const router = express.Router()

router.post('/create', protect, authorize('admin'), createSubject)

router.get('/', protect, authorize('admin', 'teacher'), getAllSubjects)

// MUST stay above /delete/:id
router.delete('/delete-all', protect, authorize('admin'), deleteAllSubjects)

router.delete('/delete/:id', protect, authorize('admin'), deleteSubject)

router.patch('/update/:id', protect, authorize('admin'), updateSubject)

export default router