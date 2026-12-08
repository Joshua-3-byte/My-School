import Exam from "../Models/Exam.js"
import Subject from "../Models/Subject.js"
import Submission from "../Models/Submission.js"
import { inngest } from "../inngest/index.js"
import { logActivity } from "../utils/activitiesLog.js"

// TRIGGER AI EXAM GENERATION
export const triggerExamGeneration = async (req, res) => {
  try {
    const { title, subject, class: classId, duration, dueDate, topic, difficulty, count } = req.body
    const subjectDoc = await Subject.findById(subject)
    if (!subjectDoc) return res.status(404).json({ message: "Subject not found" })

    const draftExam = await Exam.create({
      title: title || `Auto-Generated: ${topic}`,
      subject, class: classId, teacher: req.user._id,
      duration: duration || 60,
      dueDate: dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isActive: false, questions: [],
    })

    await logActivity({ userId: req.user._id, action: `User triggered exam generation: ${draftExam._id}` })
    await inngest.send({
      name: "exam/generate",
      data: { examId: draftExam._id, topic, subjectName: subjectDoc.name, difficulty: difficulty || "Medium", count: count || 10 },
    })

    res.status(202).json({ message: "Exam generation started.", examId: draftExam._id })
  } catch (error) { res.status(500).json({ message: "Server Error", error }) }
}

// CREATE MANUAL EXAM
export const createManualExam = async (req, res) => {
  try {
    const { title, subject, class: classId, duration, dueDate } = req.body
    const exam = await Exam.create({
      title, subject, class: classId, teacher: req.user._id,
      duration: duration || 60,
      dueDate: dueDate || new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      isActive: false, questions: [],
    })
    await logActivity({ userId: req.user._id, action: `Created manual exam draft: ${exam.title}` })
    res.status(201).json(exam)
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// CREATE EXAM (Legacy)
export const createExam = async (req, res) => {
  try {
    const exam = await Exam.create({ ...req.body, teacher: req.user._id })
    await logActivity({ userId: req.user._id, action: "User created a new exam" })
    res.status(201).json(exam)
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// ALL EXAMS
export const getExams = async (req, res) => {
  try {
    const user = req.user
    let query = {}
    if (user.role === "student") query = { class: user.studentClass, isActive: true }
    else if (user.role === "teacher") query = { teacher: user._id }

    const exams = await Exam.find(query).populate("subject", "name").populate("class", "name section").select("-questions.correctAnswer")

    let formattedExams = exams
    if (user.role === "student") {
      const submissions = await Submission.find({ student: user._id }).select("exam submittedAt")
      formattedExams = exams.map((ex) => {
        const sub = submissions.find((s) => s.exam.toString() === ex._id.toString())
        return { ...ex.toObject(), studentSubmission: sub ? { submittedAt: sub.submittedAt } : null }
      })
    }
    res.json(formattedExams)
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// EXAM BY ID
export const getExamById = async (req, res) => {
  try {
    const examId = req.params.id
    const user = req.user
    let query = Exam.findById(examId).populate("subject", "name code").populate("class", "name section").populate("teacher", "name email")
    
    if (user.role === "teacher" || user.role === "admin") query = query.select("+questions.correctAnswer")
    const exam = await query

    if (!exam) return res.status(404).json({ message: "Exam not found" })
    if (user.role === "student") {
      const examClassId = exam.class._id ? exam.class._id.toString() : exam.class.toString()
      if (examClassId !== user.studentClass.toString()) return res.status(403).json({ message: "Not authorized" })
    }
    res.json(exam)
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid exam ID" })
    res.status(500).json({ message: "Internal server error" })
  }
}

// UPDATE EXAM QUESTIONS
export const updateExamQuestions = async (req, res) => {
  try {
    const { questions } = req.body
    const exam = await Exam.findById(req.params.id)
    if (!exam) return res.status(404).json({ message: "Exam not found" })
    if (req.user.role !== "admin" && exam.teacher.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not authorized" })
    if (exam.isActive) return res.status(400).json({ message: "Cannot edit an active exam. Deactivate it first." })

    exam.questions = questions
    await exam.save()
    await logActivity({ userId: req.user._id, action: `Updated questions for exam: ${exam.title}` })
    res.json(exam)
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// TOGGLE EXAM STATUS
export const toggleExamStatus = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id)
    if (!exam) return res.status(404).json({ message: "Exam not found" })
    if (req.user.role !== "admin" && exam.teacher.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not authorized" })

    exam.isActive = !exam.isActive
    await exam.save()
    await logActivity({ userId: req.user._id, action: "User toggled exam status" })
    res.json({ message: `Exam is now ${exam.isActive ? "Active" : "Inactive"}`, _id: exam._id, isActive: exam.isActive })
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// DELETE EXAM
export const deleteExam = async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id)
    if (!exam) return res.status(404).json({ message: "Exam not found" })
    if (req.user.role !== "admin" && exam.teacher.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not authorized" })

    const submissions = await Submission.countDocuments({ exam: exam._id })
    if (submissions > 0) return res.status(400).json({ message: "Cannot delete: students have already submitted answers." })

    await exam.deleteOne()
    await logActivity({ userId: req.user._id, action: `Deleted exam: ${exam.title}` })
    res.json({ message: "Exam deleted successfully" })
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// START EXAM (Locks the timer)
export const startExam = async (req, res) => {
  try {
    const examId = req.params.id
    const studentId = req.user._id

    let submission = await Submission.findOne({ exam: examId, student: studentId })
    if (submission) {
      if (submission.submittedAt) return res.status(400).json({ message: "You have already submitted this exam." })
      return res.json(submission)
    }

    submission = await Submission.create({ exam: examId, student: studentId, answers: [], startedAt: new Date() })
    res.status(201).json(submission)
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// SUBMIT EXAM
export const submitExam = async (req, res) => {
  try {
    const { answers } = req.body
    const examId = req.params.id
    const studentId = req.user._id

    const submission = await Submission.findOne({ exam: examId, student: studentId })
    if (!submission) return res.status(404).json({ message: "No active session found." })
    if (submission.submittedAt) return res.status(400).json({ message: "Already submitted." })

    const exam = await Exam.findById(examId)
    if (!exam) return res.status(404).json({ message: "Exam not found." })
    if (new Date() > new Date(exam.dueDate)) {
      return res.status(400).json({ message: "This exam has closed. You can no longer submit." })
    }

    submission.answers = answers
    submission.submittedAt = new Date()
    await submission.save()

    await inngest.send({ name: "exam/submit", data: { examId, studentId, answers } })
    await logActivity({ userId: req.user._id, action: "User submitted an exam" })
    res.status(201).json({ message: "Exam submitted successfully." })
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// EXAM RESULTS (Bulletproof Manual Mapping)
export const getExamResult = async (req, res) => {
  try {
    const studentId = req.user._id
    const examId = req.params.id

    // 1. Find the submission
    const submission = await Submission.findOne({ exam: examId, student: studentId })
    if (!submission) return res.status(404).json({ message: "No submission found" })

    // 2. Fetch the exam WITH answers using a raw query to bypass Mongoose 'select: false'
    const fullExam = await Exam.findById(examId).select("+questions.correctAnswer").lean()
    if (!fullExam) return res.status(404).json({ message: "Exam not found" })

    // 3. Attach the correct answers directly to the submission answers array
    const submissionObj = submission.toObject()
    submissionObj.answers = submissionObj.answers.map(ans => {
      const q = fullExam.questions.find(question => question._id.toString() === ans.questionId)
      return {
        ...ans,
        correctAnswer: q ? q.correctAnswer : '—' // <--- WE PUSH THE ANSWER HERE
      }
    })

    res.json({
      ...submissionObj,
      exam: {
        _id: fullExam._id,
        title: fullExam.title,
        questions: fullExam.questions
      }
    })
  } catch (error) { 
    res.status(500).json({ message: error.message }) 
  }
}

// GET ALL SUBMISSIONS FOR AN EXAM (Teacher view)
export const getExamSubmissions = async (req, res) => {
  try {
    const examId = req.params.id
    const exam = await Exam.findById(examId)
    if (!exam) return res.status(404).json({ message: "Exam not found" })
    if (req.user.role !== "admin" && exam.teacher.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not authorized" })

    const submissions = await Submission.find({ exam: examId }).populate("student", "name email").sort({ submittedAt: -1 })
    res.json(submissions)
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// MANUALLY GRADE A SUBMISSION
export const gradeSubmission = async (req, res) => {
  try {
    const { id } = req.params
    const { answers, isGraded } = req.body
    const submission = await Submission.findById(id).populate('exam')
    if (!submission) return res.status(404).json({ message: "Submission not found" })
    if (req.user.role !== "admin" && submission.exam.teacher.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not authorized" })

    submission.answers = answers
    submission.isGraded = isGraded

    let totalScore = 0
    submission.answers.forEach(ans => {
      if (ans.manualScore !== null && ans.manualScore !== undefined) totalScore += Number(ans.manualScore)
    })
    submission.score = totalScore

    await submission.save()
    res.json(submission)
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// TRIGGER AI GRADING
export const triggerAIGrading = async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id).populate("exam")
    if (!submission) return res.status(404).json({ message: "Submission not found" })
    if (req.user.role !== "admin" && submission.exam.teacher.toString() !== req.user._id.toString()) return res.status(403).json({ message: "Not authorized" })

    await inngest.send({ name: "submission/ai-grade", data: { submissionId: submission._id } })
    res.json({ message: "AI grading started" })
  } catch (error) { res.status(500).json({ message: error.message }) }
}

// GET ALL STUDENT RESULTS (For Results Page)
export const getStudentResults = async (req, res) => {
  try {
    const studentId = req.user._id
    const submissions = await Submission.find({ student: studentId }).populate("exam", "title subject class duration dueDate questions").sort({ submittedAt: -1 })

    const results = submissions.map(sub => {
      const totalPoints = sub.exam?.questions?.reduce((sum, q) => sum + (q.points || 1), 0) || 0
      return {
        _id: sub._id,
        exam: {
          _id: sub.exam?._id,
          title: sub.exam?.title,
          subject: sub.exam?.subject,
          duration: sub.exam?.duration,
          dueDate: sub.exam?.dueDate,
        },
        score: sub.score,
        totalPoints,
        isGraded: sub.isGraded,
        submittedAt: sub.submittedAt,
      }
    })

    res.json(results)
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

// AUTO-GRADE MCQ QUESTIONS (Bulk)
export const autoGradeMCQ = async (req, res) => {
  try {
    const examId = req.params.id

    const exam = await Exam.findById(examId).select("+questions.correctAnswer")
    if (!exam) return res.status(404).json({ message: "Exam not found" })
    if (req.user.role !== "admin" && exam.teacher.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not authorized" })
    }

    // Build a fast lookup: questionId -> { type, correctAnswer, points }
    const questionMap = new Map()
    exam.questions.forEach((q) => {
      questionMap.set(q._id.toString(), {
        type: q.type || "MCQ",
        correctAnswer: q.correctAnswer || "",
        points: Number(q.points) || 1,
      })
    })

    const submissions = await Submission.find({ exam: examId })

    const summary = {
      total: submissions.length,
      graded: 0,
      skippedNoMCQ: 0,
      skippedAlreadyGraded: 0,
      mcqScored: 0,
    }

    for (const sub of submissions) {
      // Skip submissions that were already marked fully graded
      if (sub.isGraded) {
        summary.skippedAlreadyGraded++
        continue
      }

      let sawMCQ = false

      for (const ans of sub.answers) {
        const q = questionMap.get(String(ans.questionId))
        if (!q) continue
        if (q.type !== "MCQ") continue // leave SHORT_ANSWER alone

        sawMCQ = true

        // Deterministic exact match, trimmed for safety
        const studentAns = (ans.answer ?? "").toString().trim()
        const correct = (q.correctAnswer ?? "").toString().trim()
        const isCorrect = studentAns !== "" && studentAns === correct

        // If teacher has already set a manualScore for this MCQ, respect it.
        // Otherwise, auto-set manualScore to points-or-0 so the total
        // score computation (which sums manualScore) stays consistent.
        if (ans.manualScore === null || ans.manualScore === undefined) {
          ans.manualScore = isCorrect ? q.points : 0
        }

        if (isCorrect) summary.mcqScored++
      }

      if (!sawMCQ) {
        summary.skippedNoMCQ++
        continue
      }

      // Recompute score from manualScore across all answers
      let total = 0
      let allAnswered = true
      for (const ans of sub.answers) {
        const q = questionMap.get(String(ans.questionId))
        if (!q) continue
        if (ans.manualScore !== null && ans.manualScore !== undefined) {
          total += Number(ans.manualScore) || 0
        } else {
          allAnswered = false
        }
      }
      sub.score = total

      // Only mark graded if every question now has a score
      if (allAnswered) sub.isGraded = true

      await sub.save()
      summary.graded++
    }

    await logActivity({
      userId: req.user._id,
      action: `Auto-graded MCQs for exam: ${exam.title}`,
      details: `Submissions: ${summary.total}, graded: ${summary.graded}, already graded: ${summary.skippedAlreadyGraded}`,
    })

    res.json({ message: "Auto-grading complete", ...summary })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}

// GET ALL RESULTS (Cross-exam, staff view)
// Admin: all submissions. Teacher: only submissions for their own exams.
export const getResults = async (req, res) => {
  try {
    const {
      examId, classId, studentId, graded, from, to,
      page = 1, limit = 20,
    } = req.query

    const pageNum = Math.max(1, parseInt(page) || 1)
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 20))
    const skip = (pageNum - 1) * limitNum

    // Build the exam scope first (drives which submissions we're allowed to see)
    const examFilter = {}
    if (req.user.role === "teacher") examFilter.teacher = req.user._id
    if (examId) examFilter._id = examId
    if (classId) examFilter.class = classId

    const examIds = await Exam.find(examFilter).distinct("_id")

    const filter = { exam: { $in: examIds } }
    if (studentId) filter.student = studentId
    if (graded === "graded") filter.isGraded = true
    else if (graded === "ungraded") filter.isGraded = false
    if (from || to) {
      filter.submittedAt = {}
      if (from) filter.submittedAt.$gte = new Date(from)
      if (to) filter.submittedAt.$lte = new Date(to)
    }

    const [total, submissions] = await Promise.all([
      Submission.countDocuments(filter),
      Submission.find(filter)
        .populate("student", "name email")
        .populate({
          path: "exam",
          select: "title subject class questions dueDate",
          populate: [
            { path: "subject", select: "name code" },
            { path: "class", select: "name section" },
          ],
        })
        .sort({ submittedAt: -1 })
        .skip(skip)
        .limit(limitNum),
    ])

    // Attach totalPoints per submission (sum of exam question points)
    const results = submissions.map((s) => {
      const obj = s.toObject()
      obj.totalPoints = (s.exam?.questions || []).reduce(
        (sum, q) => sum + (Number(q.points) || 1),
        0
      )
      return obj
    })

    res.json({
      results,
      pagination: {
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum),
        limit: limitNum,
      },
    })
  } catch (error) {
    res.status(500).json({ message: error.message })
  }
}