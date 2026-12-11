import express from "express";
import {
  deleteUser, getUserProfile, getUsers, loginUser, logoutUser,
  registerUser, updateUser, bulkRegisterUsers, deleteAllUsers, getUserById
} from "../Controllers/userController.js"; // Note: your import path might differ based on file name (userController.js vs authController.js)
import { protect, authorize } from "../middleware/auth.js";

const router = express.Router()

router.post('/register', protect, authorize('admin'), registerUser)
router.post('/bulk-register', protect, authorize('admin'), bulkRegisterUsers)
router.post('/login', loginUser)
router.post('/logout', logoutUser)

router.get('/profile', protect, authorize('admin', 'teacher', 'student', 'parent'), getUserProfile)
router.get('/', protect, authorize('admin', 'teacher'), getUsers)

router.patch('/update/:id', protect, authorize('admin'), updateUser)

// MUST stay above /delete/:id
router.delete('/delete-all', protect, authorize('admin'), deleteAllUsers)

router.delete('/delete/:id', protect, authorize('admin'), deleteUser)

// Single user detail
router.get('/:id', protect, authorize('admin', 'teacher'), getUserById)

export default router