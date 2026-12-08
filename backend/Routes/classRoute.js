import express from "express";
import {
  createClass,
  updateClass,
  deleteClass,
  getAllClasses,
} from "../Controllers/classController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router()

router.post('/create', protect, authorize('admin'), createClass)

router.get('/', protect, authorize('admin'), getAllClasses)

router.patch('/update/:id', protect, authorize('admin'), updateClass)

router.delete('/delete/:id', protect, authorize('admin'), deleteClass)

export default router