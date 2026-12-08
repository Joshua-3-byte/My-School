import Class from "../Models/Class.js"
import { logActivity } from "../utils/activitiesLog.js"

// CREATE A CLASS
export async function createClass(req, res) {
  try {
    const { name, academicYear, classTeacher, capacity } = req.body

    const existingClass = await Class.findOne({ name, academicYear })
    if (existingClass) {
      return res.status(400).json({
        message: "Class with this name already exists for the specified academic year.",
      })
    }

    const newClass = await Class.create({
      name,
      academicYear,
      classTeacher,
      capacity,
      subjects: req.body.subjects || [],
    })

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Created new class: ${newClass.name}`,
      })
    }

    res.status(201).json(newClass)
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// ALL CLASSES (Now scoped for teachers)
export async function getAllClasses(req, res) {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const search = req.query.search

    const query = {}
    if (search) {
      query.name = { $regex: search, $options: "i" }
    }

    // --- NEW LOGIC: If teacher, only show their classes ---
    if (req.user && req.user.role === "teacher") {
      query.classTeacher = req.user._id
    }

    const [total, classes] = await Promise.all([
      Class.countDocuments(query),
      Class.find(query)
        .populate("academicYear", "name")
        .populate("classTeacher", "name email")
        .populate("subjects", "name code")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
    ])

    res.json({
      classes,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
    })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// UPDATE A CLASS
export async function updateClass(req, res) {
  try {
    const classId = req.params.id
    const { name, academicYear } = req.body

    if (name && academicYear) {
      const conflict = await Class.findOne({
        _id: { $ne: classId },
        name,
        academicYear,
      })
      if (conflict) {
        return res.status(400).json({
          message: "Another class with this name already exists for this academic year.",
        })
      }
    }

    const updatedClass = await Class.findByIdAndUpdate(classId, req.body, {
      new: true,
      runValidators: true,
    })

    if (!updatedClass) {
      return res.status(404).json({ message: "Class not found" })
    }

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Updated class: ${updatedClass.name}`,
      })
    }

    return res.status(200).json(updatedClass)
  } catch (error) {
    return res.status(500).json({ message: "Server Error", error })
  }
}

// DELETE A CLASS
export async function deleteClass(req, res) {
  try {
    const deletedClass = await Class.findByIdAndDelete(req.params.id)
    if (!deletedClass) {
      return res.status(404).json({ message: "Class not found" })
    }

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: `Deleted class: ${deletedClass.name}`,
      })
    }

    res.json({ message: "Class removed" })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}