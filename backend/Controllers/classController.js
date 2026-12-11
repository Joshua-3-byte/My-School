import Class from "../Models/Class.js"
import User from "../Models/User.js"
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

// ALL CLASSES (scoped for teachers)
export async function getAllClasses(req, res) {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const search = req.query.search

    const query = {}
    if (search) {
      query.name = { $regex: search, $options: "i" }
    }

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

// GET ONE CLASS (detail page)
export async function getClassById(req, res) {
  try {
    const cls = await Class.findById(req.params.id)
      .populate("academicYear", "name")
      .populate("classTeacher", "name email")
      .populate("subjects", "name code")
      .lean()

    if (!cls) {
      return res.status(404).json({ message: "Class not found" })
    }

    if (
      req.user &&
      req.user.role === "teacher" &&
      String(cls.classTeacher?._id) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: "Not authorized for this class" })
    }

    // Students are sourced from User.studentClass (single source of truth),
    // so we don't depend on Class.students being kept in sync.
    const students = await User.find({
      role: "student",
      studentClass: cls._id,
    })
      .select("name email")
      .sort({ name: 1 })
      .lean()

    res.json({ ...cls, students })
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

// DELETE ALL CLASSES
export async function deleteAllClasses(req, res) {
  try {
    const { deletedCount } = await Class.deleteMany({})

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: "Deleted all classes",
        details: `${deletedCount} class(es) removed`,
      })
    }

    res.json({ message: "All classes removed", deletedCount })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}