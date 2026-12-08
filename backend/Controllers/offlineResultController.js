import OfflineResult from "../Models/OfflineResult.js"
import User from "../Models/User.js"
import Subject from "../Models/Subject.js"
import Class from "../Models/Class.js"
import { logActivity } from "../utils/activitiesLog.js"

// CBC competency grading. Thresholds are inclusive upper bounds.
// Order matters: check from highest to lowest.
const BANDS = [
  { band: "Exceeding Expectations",    subBand: "EE1", min: 90, max: 100, points: 8 },
  { band: "Exceeding Expectations",    subBand: "EE2", min: 75, max: 89,  points: 7 },
  { band: "Meeting Expectations",      subBand: "ME1", min: 58, max: 74,  points: 6 },
  { band: "Meeting Expectations",      subBand: "ME2", min: 42, max: 57,  points: 5 },
  { band: "Approaching Expectations",  subBand: "AE2", min: 31, max: 40,  points: 4 },
  { band: "Approaching Expectations",  subBand: "AE1", min: 21, max: 30,  points: 3 },
  { band: "Below Expectations",        subBand: "BE2", min: 11, max: 20,  points: 2 },
  { band: "Below Expectations",        subBand: "BE1", min: 1,  max: 10,  points: 1 },
]

function computeCompetency(score, totalPoints) {
  const tp = Number(totalPoints) || 100
  const pct = tp > 0 ? (Number(score) / tp) * 100 : 0
  // Zero score → no band
  if (pct <= 0) {
    return { percentage: 0, band: "", subBand: "", points: 0 }
  }
  const match = BANDS.find((b) => pct >= b.min && pct <= b.max)
  if (!match) {
    // Safety net if score > totalPoints or < 0
    return { percentage: +pct.toFixed(2), band: "", subBand: "", points: 0 }
  }
  return {
    percentage: +pct.toFixed(2),
    band: match.band,
    subBand: match.subBand,
    points: match.points,
  }
}

// GET /api/offline-results/terms
export const getTerms = async (req, res) => {
  try {
    const terms = await OfflineResult.distinct("term")
    res.json(terms.filter(Boolean).sort())
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

// POST /api/offline-results/bulk
export const bulkUpsert = async (req, res) => {
  try {
    const { classId, subjectId, term, totalPoints, sourceFile, rows } = req.body

    if (!classId || !subjectId || !term || !Array.isArray(rows)) {
      return res.status(400).json({ message: "Missing class, subject, term, or rows." })
    }

    const cls = await Class.findById(classId)
    const subject = await Subject.findById(subjectId)
    if (!cls) return res.status(404).json({ message: "Class not found" })
    if (!subject) return res.status(404).json({ message: "Subject not found" })

    const students = await User.find({ role: "student", studentClass: classId }).select("name email")
    const byName = new Map()
    students.forEach((s) => byName.set(s.name.trim().toLowerCase(), s))

    const summary = { saved: 0, updated: 0, skipped: [] }
    const tp = Number(totalPoints) || 100

    for (const row of rows) {
      const rawName = String(row.name || "").trim()
      if (!rawName) continue
      const student = byName.get(rawName.toLowerCase())
      if (!student) {
        summary.skipped.push({ name: rawName, reason: "No matching student in this class" })
        continue
      }
      const score = Number(row.score)
      if (Number.isNaN(score)) {
        summary.skipped.push({ name: rawName, reason: "Invalid score" })
        continue
      }

      const comp = computeCompetency(score, tp)

      const existing = await OfflineResult.findOne({
        student: student._id, subject: subjectId, class: classId, term: term.trim(),
      })

      const payload = {
        student: student._id, subject: subjectId, class: classId,
        teacher: req.user._id, term: term.trim(),
        score, totalPoints: tp,
        percentage: comp.percentage,
        band: comp.band,
        subBand: comp.subBand,
        points: comp.points,
        remarks: row.remarks || "",
        sourceFile: sourceFile || "",
      }

      if (existing) {
        Object.assign(existing, payload)
        await existing.save()
        summary.updated++
      } else {
        await OfflineResult.create(payload)
        summary.saved++
      }
    }

    await logActivity({
      userId: req.user._id,
      action: `Uploaded offline results: ${subject.name} · ${cls.name} · ${term}`,
      details: `Saved: ${summary.saved}, Updated: ${summary.updated}, Skipped: ${summary.skipped.length}`,
    })

    res.status(201).json({
      message: `Saved ${summary.saved}, updated ${summary.updated}, skipped ${summary.skipped.length}`,
      ...summary,
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

// GET /api/offline-results/broadsheet?classId=...&term=...
export const getBroadsheet = async (req, res) => {
  try {
    const { classId, term } = req.query
    if (!classId || !term) {
      return res.status(400).json({ message: "classId and term are required" })
    }

    const [students, results, subjects] = await Promise.all([
      User.find({ role: "student", studentClass: classId }).select("name email").sort({ name: 1 }),
      OfflineResult.find({ class: classId, term }).populate("subject", "name code").lean(),
      Subject.find().select("name code").sort({ name: 1 }),
    ])

    const usedSubjectIds = new Set(results.map((r) => r.subject?._id?.toString()).filter(Boolean))
    const usedSubjects = subjects.filter((s) => usedSubjectIds.has(s._id.toString()))

    const grid = students.map((s) => {
      const row = { student: { _id: s._id, name: s.name }, scores: {} }
      let totalPointsSum = 0
      let count = 0

      usedSubjects.forEach((sub) => {
        const r = results.find(
          (x) => x.student.toString() === s._id.toString() && x.subject._id.toString() === sub._id.toString()
        )
        if (r) {
          row.scores[sub._id.toString()] = {
            score: r.score,
            totalPoints: r.totalPoints,
            percentage: r.percentage,
            band: r.band,
            subBand: r.subBand,
            points: r.points,
          }
          totalPointsSum += r.points || 0
          count++
        } else {
          row.scores[sub._id.toString()] = null
        }
      })

      row.totalPoints = totalPointsSum
      row.averagePoints = count ? +(totalPointsSum / count).toFixed(2) : 0
      return row
    })

    res.json({
      class: await Class.findById(classId).select("name section"),
      term,
      subjects: usedSubjects,
      rows: grid,
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}