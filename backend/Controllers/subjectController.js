import Subject from "../Models/Subject.js"
import { logActivity } from "../utils/activitiesLog.js"

// CREATE A SUBJECT
export async function createSubject(req, res) {
  try {
    const { name, code, teacher, isActive } = req.body

    const subjectExists = await Subject.findOne({ code })
    if (subjectExists) {
      return res.status(400).json({ message: "Subject code already exists" })
    }

    const newSubject = await Subject.create({
      name,
      code,
      isActive,
      teacher: Array.isArray(teacher) ? teacher : [],
    })

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Created subject: ${newSubject.name}`,
      })
    }

    res.status(201).json(newSubject)
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// GET ALL SUBJECTS
export async function getAllSubjects(req, res) {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const search = req.query.search

    const query = {}
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { code: { $regex: search, $options: "i" } },
      ]
    }

    if (req.user && req.user.role === "teacher") {
      query.teacher = req.user._id
    }

    const [total, subjects] = await Promise.all([
      Subject.countDocuments(query),
      Subject.find(query)
        .populate("teacher", "name email")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ])

    res.json({
      subjects,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    console.log(error)
    res.status(500).json({ message: "Server Error", error })
  }
}

// GET SINGLE SUBJECT
export async function getSubjectById(req, res) {
  try {
    const subject = await Subject.findById(req.params.id)
      .populate("teacher", "name email")
      .lean()

    if (!subject) {
      return res.status(404).json({ message: "Subject not found" })
    }

    // Scope for teachers: they can only view subjects they teach
    if (req.user && req.user.role === "teacher") {
      const isAssigned = subject.teacher.some(
        (t) => String(t._id) === String(req.user._id)
      )
      if (!isAssigned) {
        return res.status(403).json({ message: "Not authorized for this subject" })
      }
    }

    res.json(subject)
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// UPDATE SUBJECT
export async function updateSubject(req, res) {
  try {
    const { name, code, teacher, isActive } = req.body

    const updatedSubject = await Subject.findByIdAndUpdate(
      req.params.id,
      {
        name,
        code,
        isActive,
        teacher: Array.isArray(teacher) ? teacher : [],
      },
      { new: true, runValidators: true }
    )

    if (!updatedSubject) {
      return res.status(404).json({ message: "Subject not found" })
    }

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Updated subject: ${updatedSubject.name}`,
      })
    }

    res.json(updatedSubject)
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// DELETE SUBJECT
export async function deleteSubject(req, res) {
  try {
    const deletedSubject = await Subject.findByIdAndDelete(req.params.id)
    if (!deletedSubject) {
      return res.status(404).json({ message: "Subject not found" })
    }

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Deleted subject: ${deletedSubject.name}`,
      })
    }

    res.json({ message: "Subject deleted successfully" })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// DELETE ALL SUBJECTS
export async function deleteAllSubjects(req, res) {
  try {
    const { deletedCount } = await Subject.deleteMany({})

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: "Deleted all subjects",
        details: `${deletedCount} subject(s) removed`,
      })
    }

    res.json({ message: "All subjects removed", deletedCount })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}