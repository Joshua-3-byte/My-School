import express from "express";
import {
  createClass,
  updateClass,
  deleteClass,
  getAllClasses,
} from "../Controllers/classController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router()

// Only admins can create
router.post('/create', protect, authorize('admin'), createClass)

// Admins AND teachers can view the list of classes
router.get('/', protect, authorize('admin', 'teacher'), getAllClasses)

// Only admins can update
router.patch('/update/:id', protect, authorize('admin'), updateClass)

// Only admins can delete
router.delete('/delete/:id', protect, authorize('admin'), deleteClass)

export default router