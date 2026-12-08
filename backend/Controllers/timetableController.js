import Timetable from "../Models/Timetable.js"
import { inngest } from "../inngest/index.js"
import { logActivity } from "../utils/activitiesLog.js"

// GENERATE TT
export async function generateTimetable(req, res) {
  try {
    const { classId, academicYearId, settings } = req.body

    await inngest.send({
      name: "generate/timetable",
      data: {
        classId,
        academicYearId,
        settings,
      },
    })

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Requested timetable generation for class ID: ${classId}`,
      })
    }

    res.status(200).json({ message: "Timetable generation initiated" })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// GET TT
export async function getTimetable(req, res) {
  try {
    const timetable = await Timetable.findOne({ class: req.params.classId })
      .populate("schedule.periods.subject", "name code")
      .populate("schedule.periods.teacher", "name email")

    if (!timetable) {
      return res.status(404).json({ message: "Timetable not found" })
    }

    res.json(timetable)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

// UPDATE a single period in a timetable
export async function updateTimetablePeriod(req, res) {
  try {
    const { classId } = req.params
    const { day, periodIndex, period } = req.body

    if (!day || periodIndex === undefined) {
      return res.status(400).json({ message: "day and periodIndex required" })
    }

    const timetable = await Timetable.findOne({ class: classId })
    if (!timetable) {
      return res.status(404).json({ message: "Timetable not found" })
    }

    const daySlot = timetable.schedule.find((d) => d.day === day)
    if (!daySlot) {
      return res.status(404).json({ message: `Day ${day} not found in schedule` })
    }

    // Ensure the periods array is long enough
    while (daySlot.periods.length <= periodIndex) {
      daySlot.periods.push({ type: "free", label: "Free" })
    }

    if (period === null) {
      // Clear → set as free period
      daySlot.periods[periodIndex] = { type: "free", label: "Free" }
    } else {
      daySlot.periods[periodIndex] = {
        type: period.type || "class",
        label: period.label,
        subject: period.subject || null,
        teacher: period.teacher || null,
        startTime: period.startTime,
        endTime: period.endTime,
      }
    }

    timetable.markModified("schedule")
    await timetable.save()

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: "Manually edited timetable",
        details: `${day} period ${periodIndex + 1} for class ${classId}`,
      })
    }

    res.json({ message: "Period updated", timetable })
  } catch (error) {
    res.status(500).json({ message: error.message || "Server Error" })
  }
}

// DELETE entire timetable for a class
export async function deleteTimetable(req, res) {
  try {
    const { classId } = req.params
    const deleted = await Timetable.findOneAndDelete({ class: classId })

    if (!deleted) {
      return res.status(404).json({ message: "Timetable not found" })
    }

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: "Deleted timetable",
        details: `Class ${classId}`,
      })
    }

    res.json({ message: "Timetable deleted" })
  } catch (error) {
    res.status(500).json({ message: error.message || "Server Error" })
  }
}