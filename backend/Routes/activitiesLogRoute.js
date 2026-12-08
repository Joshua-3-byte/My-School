import express from "express";
import { protect, authorize } from "../middleware/auth.js";
// FIXED: Capital 'C' in Controllers, lowercase 'a' in activitiesLogController.js
import { getAllActivities } from "../Controllers/activitiesLogController.js";

const router = express.Router();

router.get("/", protect, authorize("admin", "teacher"), getAllActivities);

export default router;