import express from "express";
import { protect, authorize } from "../middleware/auth.js";
import { getAllActivities } from "../controllers/activitiesLogController.js";

const router = express.Router();

router.get("/", protect, authorize("admin", "teacher"), getAllActivities);

export default router;