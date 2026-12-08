import express from "express"
import {
  getTerms, bulkUpsert, getBroadsheet,
} from "../Controllers/offlineResultController.js"
import { protect, authorize } from "../middleware/auth.js"

const router = express.Router()

router.get("/terms", protect, authorize("admin", "teacher", "student"), getTerms)
router.get("/broadsheet", protect, authorize("admin", "teacher"), getBroadsheet)
router.post("/bulk", protect, authorize("admin", "teacher"), bulkUpsert)

export default router