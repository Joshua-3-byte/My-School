import express from "express";
import {
  createAcademicYear,
  getAllAcademicYears,
  getCurrentAcademicYear,
  updateAcademicYear,
  deleteAcademicYear,
} from "../Controllers/academicYearController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router()

router.post('/create', protect, authorize('admin'), createAcademicYear)

router.get('/', protect, authorize('admin'), getAllAcademicYears)

router.get('/current', protect, getCurrentAcademicYear)

router.patch('/update/:id', protect, authorize('admin'), updateAcademicYear)

router.delete('/delete/:id', protect, authorize('admin'), deleteAcademicYear)

export default router