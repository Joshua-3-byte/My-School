import express from "express";
import dotenv from 'dotenv'
import connectDB from "./config/db.js";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import cors from 'cors'
import { serve } from "inngest/express"
import { inngest } from "./inngest/index.js"
import { functions } from "./inngest/function.js"

import authRoute from './Routes/authRoute.js'
import activitiesLogRoute from './Routes/activitiesLogRoute.js'
import academicYearRoute from './Routes/academicYearRoute.js'
import classRoute from './Routes/classRoute.js'
import subjectRoute from './Routes/subjectRoute.js'
import timetableRoute from './Routes/timetable.js'
import examRoute from './Routes/examRoute.js'
import dashboardRoute from './Routes/dashboardRoute.js'
import offlineResultRoute from './Routes/offlineResultRoute.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5000

app.use(helmet())
app.use(express.json())
app.use(express.urlencoded({extended: true}))
app.use(cookieParser())

if(process.env.NODE_ENV === 'development'){
  app.use(morgan('dev'))
}

app.use(
  cors({
    origin: process.env.CLIENT_URL,
    credentials: true,
  })
)

app.use('/api/auth', authRoute)
app.use('/api/activities', activitiesLogRoute)
app.use('/api/academic-year', academicYearRoute)
app.use('/api/classes', classRoute)
app.use('/api/subjects', subjectRoute)
app.use("/api/inngest", serve({ client: inngest, functions }))
app.use('/api/timetables', timetableRoute)
app.use('/api/exams', examRoute)
app.use('/api/dashboard', dashboardRoute)
app.use('/api/offline-results', offlineResultRoute)

// AUTO-DEACTIVATE EXPIRED EXAMS (Runs every 5 minutes)
setInterval(async () => {
  try {
    const Exam = (await import("./Models/Exam.js")).default
    const result = await Exam.updateMany(
      { isActive: true, dueDate: { $lt: new Date() } },
      { $set: { isActive: false } }
    )
    if (result.modifiedCount > 0) {
      console.log(`[Auto-Close] Deactivated ${result.modifiedCount} exams past their deadline.`)
    }
  } catch (error) {
    console.error("Error auto-closing exams:", error)
  }
}, 5 * 60 * 1000)

connectDB().then(() => {
  // Added '0.0.0.0' to ensure Render can route traffic to it
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on ${PORT}`)
  })
})