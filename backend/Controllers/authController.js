import User from "../Models/User.js"
import bcrypt from 'bcryptjs'
import { generateToken } from "../utils/generateToken.js"
import { logActivity } from "../utils/activitiesLog.js"

// REGISTER
export async function registerUser(req, res) {
  try {
    const {
      name, email, password, role, studentClass, teacherSubject,
      isActive, parent,
    } = req.body

    const existingUser = await User.findOne({ email })
    if (existingUser) {
      return res.status(400).json({ message: 'User already exist' })
    }

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'All fields are required!' })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = new User({
      name,
      email,
      password: hashedPassword,
      role,
      studentClass,
      teacherSubject,
      isActive,
      parent: role === 'student' ? (parent || null) : null,
    })

    await user.save()

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: "Registered User",
        details: `Registered user with email: ${user.email}`,
      })
    }

    const out = user.toObject()
    delete out.password

    res.status(201).json({
      message: 'User registered Successfully!',
      user: out,
    })

  } catch (error) {
    res.status(500).json({ message: 'Error in registering user!', error })
    console.log('Error in RegisterUser controller', error)
  }
}

// BULK REGISTER (from Excel)
export async function bulkRegisterUsers(req, res) {
  try {
    const { users } = req.body

    if (!Array.isArray(users) || users.length === 0) {
      return res.status(400).json({ message: 'No users provided' })
    }

    const ClassModel = (await import('../Models/Class.js')).default
    const SubjectModel = (await import('../Models/Subject.js')).default
    
    const allClasses = await ClassModel.find().select('name').lean()
    const allSubjects = await SubjectModel.find().lean()

    const resolveClass = (input) => {
      if (input === undefined || input === null || input === '') return { id: null }
      const str = String(input).trim()
      if (!str) return { id: null }

      if (/^[a-f\d]{24}$/i.test(str)) {
        const match = allClasses.find((c) => c._id.toString() === str)
        return match ? { id: match._id } : { error: `Class ID not found: ${str}` }
      }

      const exact = allClasses.find(
        (c) => c.name.toLowerCase() === str.toLowerCase()
      )
      if (exact) return { id: exact._id }

      const contains = allClasses.find((c) =>
        c.name.toLowerCase().includes(str.toLowerCase())
      )
      return contains ? { id: contains._id } : { error: `Class not found: ${str}` }
    }

    const results = { success: [], failed: [], total: users.length }

    const normalized = users.map((row) => ({
      name: String(row.name || '').trim(),
      email: String(row.email || '').trim().toLowerCase(),
      password: String(row.password || ''),
      role: String(row.role || '').trim().toLowerCase(),
      isActive: row.isActive === 'True' || row.isActive === true || row.isActive === 'true',
      studentClass: row.studentClass,
      teacherSubjects: row.teacherSubjects ? String(row.teacherSubjects).trim() : '',
      parentEmail: row.parentEmail ? String(row.parentEmail).trim().toLowerCase() : '',
    }))

    const orderedRows = [
      ...normalized.filter((r) => r.role === 'parent'),
      ...normalized.filter((r) => r.role !== 'parent'),
    ]

    for (const row of orderedRows) {
      const { name, email, password, role, isActive, studentClass, teacherSubjects, parentEmail } = row

      if (!name || !email || !password || !role) {
        results.failed.push({ email: email || '—', reason: 'Missing required fields' })
        continue
      }

      if (!['admin', 'teacher', 'student', 'parent'].includes(role)) {
        results.failed.push({ email, reason: `Invalid role: "${row.role}"` })
        continue
      }

      try {
        const exists = await User.findOne({ email })
        if (exists) {
          results.failed.push({ email, reason: 'Email already exists' })
          continue
        }

        let studentClassId = null
        if (role === 'student' && studentClass) {
          const resolved = resolveClass(studentClass)
          if (resolved.error) {
            results.failed.push({ email, reason: resolved.error })
            continue
          }
          studentClassId = resolved.id
        }

        let parentId = null
        if (role === 'student' && parentEmail) {
          const parentUser = await User.findOne({ email: parentEmail, role: 'parent' })
          if (!parentUser) {
            results.failed.push({ email, reason: `Parent not linked: ${parentEmail}. Not found.` })
            continue
          }
          parentId = parentUser._id
        }

        const hashedPassword = await bcrypt.hash(password, 10)
        
        const created = await User.create({
          name,
          email,
          password: hashedPassword,
          role,
          studentClass: studentClassId,
          teacherSubject: [],
          isActive: isActive,
          parent: parentId,
        })

        if (role === 'teacher' && teacherSubjects) {
          const subjectNames = teacherSubjects.split(',').map(s => s.trim()).filter(Boolean)
          const linkedSubjectIds = []

          for (const subName of subjectNames) {
            const subjectDoc = allSubjects.find(s => 
              s.name.toLowerCase() === subName.toLowerCase() || 
              s.code.toLowerCase() === subName.toLowerCase()
            )

            if (subjectDoc) {
              linkedSubjectIds.push(subjectDoc._id)
              await SubjectModel.updateOne(
                { _id: subjectDoc._id },
                { $addToSet: { teacher: created._id } }
              )
            }
          }

          if (linkedSubjectIds.length > 0) {
            created.teacherSubject = linkedSubjectIds
            await created.save()
          }
        }

        results.success.push({ email: created.email, id: created._id })
      } catch (err) {
        results.failed.push({ email, reason: err.message || 'Unknown error' })
      }
    }

    if (req.user) {
      await logActivity({
        userId: req.user._id,
        action: 'Bulk imported users',
        details: `${results.success.length} created, ${results.failed.length} failed`,
      })
    }

    res.status(201).json({
      message: `Imported ${results.success.length} of ${results.total}`,
      ...results,
    })

  } catch (error) {
    console.error('Bulk register error:', error)
    res.status(500).json({ message: 'Bulk register failed', error: error.message })
  }
}

// LOGIN
export async function loginUser(req, res) {
  try {
    const { email, password } = req.body

    const user = await User.findOne({ email })

    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    const isMatch = await user.matchPassword(password)
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password' })
    }

    generateToken(user._id.toString(), res)

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
      teacherSubject: user.teacherSubject,
      studentClass: user.studentClass,
      parent: user.parent,
    })
  } catch (error) {
    console.log('Error in loginUser Controller', error)
    res.status(500).json({ message: 'Server Error' })
  }
}

// UPDATE
export async function updateUser(req, res) {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    user.name = req.body.name || user.name
    user.email = req.body.email || user.email
    user.role = req.body.role || user.role
    user.isActive = req.body.isActive !== undefined ? req.body.isActive : user.isActive
    user.studentClass = req.body.studentClass || user.studentClass
    user.teacherSubject = req.body.teacherSubject || user.teacherSubject

    if (user.role === 'student' && req.body.parent !== undefined) {
      user.parent = req.body.parent || null
    } else if (user.role !== 'student') {
      user.parent = null
    }

    if (req.body.password) {
      user.password = await bcrypt.hash(req.body.password, 10)
    }

    const updatedUser = await user.save()

    if (req.user) {
      await logActivity({
        userId: req.user._id.toString(),
        action: "Updated User",
        details: `Updated user with email: ${updatedUser.email}`,
      })
    }

    res.json({
      _id: updatedUser._id,
      name: updatedUser.name,
      email: updatedUser.email,
      role: updatedUser.role,
      isActive: updatedUser.isActive,
      studentClass: updatedUser.studentClass,
      teacherSubject: updatedUser.teacherSubject,
      parent: updatedUser.parent,
      message: "User updated successfully",
    })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// DELETE
export async function deleteUser(req, res) {
  try {
    const user = await User.findById(req.params.id)
    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    if (user.role === 'parent') {
      await User.updateMany({ parent: user._id }, { $set: { parent: null } })
    }

    await user.deleteOne()

    if (req.user) {
      await logActivity({
        userId: req.user._id.toString(),
        action: "Deleted User",
        details: `Deleted user with email: ${user.email}`,
      })
    }

    res.json({ message: "User deleted successfully" })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// DELETE ALL USERS (excluding current admin)
export async function deleteAllUsers(req, res) {
  try {
    const { deletedCount } = await User.deleteMany({ _id: { $ne: req.user._id } })

    if (req.user) {
      await logActivity({
        userId: req.user._id.toString(),
        action: "Deleted all users",
        details: `${deletedCount} user(s) removed`,
      })
    }

    res.json({ message: "All other users removed", deletedCount })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// GET SINGLE USER
export async function getUserById(req, res) {
  try {
    const user = await User.findById(req.params.id)
      .select("-password")
      .populate("parent", "name email")
      .populate("studentClass", "name")
      .populate("children", "name email studentClass")
      .populate("teacherSubject", "name code")
      .lean()

    if (!user) {
      return res.status(404).json({ message: "User not found" })
    }

    res.json(user)
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// USER PROFILE
export async function getUserProfile(req, res) {
  try {
    if (!req.user) return res.status(401).json({ message: "Not authorized" })
    res.json({
      user: {
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isActive: req.user.isActive,
        studentClass: req.user.studentClass,
        teacherSubject: req.user.teacherSubject,
        parent: req.user.parent,
      },
    })
  } catch (error) {
    res.status(500).json({ message: "Server error", error })
  }
}

// LOGOUT
export async function logoutUser(req, res) {
  try {
    res.cookie("jwt", "", {
      httpOnly: true,
      expires: new Date(0),
      path: "/",
      sameSite: "none",
      secure: true,
    })
    res.json({ message: "Logged out successfully" })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}

// GET ALL USERS
export async function getUsers(req, res) {
  try {
    const page = parseInt(req.query.page) || 1
    const limit = parseInt(req.query.limit) || 10
    const role = req.query.role
    const search = req.query.search
    const parentId = req.query.parentId

    const skip = (page - 1) * limit
    const filter = {}

    if (role && role !== 'all' && role !== '') filter.role = role
    const studentClass = req.query.studentClass
    if (studentClass && studentClass !== 'all') filter.studentClass = studentClass
    if (parentId) filter.parent = parentId

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { email: { $regex: search, $options: "i" } },
      ]
    }

    const [total, users] = await Promise.all([
      User.countDocuments(filter),
      User.find(filter)
        .select("-password")
        .populate("parent", "name email")
        .populate("studentClass", "name")           
        .populate("children", "name email studentClass")
        .populate("teacherSubject", "name code")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
    ])

    res.json({
      users,
      pagination: { total, page, pages: Math.ceil(total / limit), limit },
    })
  } catch (error) {
    res.status(500).json({ message: "Server Error", error })
  }
}