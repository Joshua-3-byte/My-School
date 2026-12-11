import express from "express";
import {
  createClass,
  updateClass,
  deleteClass,
  deleteAllClasses,
  getAllClasses,
  getClassById,
} from "../Controllers/classController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router()

// Only admins can create
router.post('/create', protect, authorize('admin'), createClass)

// Admins AND teachers can view the list of classes
router.get('/', protect, authorize('admin', 'teacher'), getAllClasses)

// Single class detail — admins and teachers (teacher scoping handled in controller)
router.get('/:id', protect, authorize('admin', 'teacher'), getClassById)

// Only admins can update
router.patch('/update/:id', protect, authorize('admin'), updateClass)

// Only admins can delete ALL — MUST stay above /delete/:id
router.delete('/delete-all', protect, authorize('admin'), deleteAllClasses)

// Only admins can delete one
router.delete('/delete/:id', protect, authorize('admin'), deleteClass)

export default router