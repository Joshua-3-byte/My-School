import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import {
  createSubject,
  getAllSubjects,
  updateSubject,
  deleteSubject,
} from "../Controllers/subjectController.js";

const router = express.Router()

router.post('/create', protect, authorize('admin'), createSubject)

router.get('/', protect, authorize('admin', 'teacher'), getAllSubjects)

router.delete('/delete/:id', protect, authorize('admin'), deleteSubject)

router.patch('/update/:id', protect, authorize('admin'), updateSubject)

export default router