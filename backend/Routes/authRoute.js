import express from "express";
import {
  deleteUser, getUserProfile, getUsers, loginUser, logoutUser,
  registerUser, updateUser, bulkRegisterUsers,
} from "../Controllers/authController.js";
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router()

router.post('/register', protect, authorize('admin'), registerUser)

router.post('/bulk-register', protect, authorize('admin'), bulkRegisterUsers)

router.post('/login', loginUser)

router.patch('/update/:id', protect, authorize('admin'), updateUser)

router.delete('/delete/:id', protect, authorize('admin'), deleteUser)

router.get('/profile', protect, authorize('admin', 'teacher', 'student', 'parent'), getUserProfile)

router.get('/', protect, authorize('admin', 'teacher'), getUsers)

router.post('/logout', logoutUser)

export default router