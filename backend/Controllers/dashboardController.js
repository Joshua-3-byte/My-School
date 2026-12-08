import User from "../Models/User.js"
import Class from "../Models/Class.js"
import Exam from "../Models/Exam.js"
import Subject from "../Models/Subject.js"
import Submission from "../Models/Submission.js"
import ActivityLog from "../Models/ActivitiesLog.js"
import OfflineResult from "../Models/OfflineResult.js"

export const getDashboardStats = async (req, res) => {
  try {
    const user = req.user
    let stats = {}

    if (user.role === "admin") {
      const [
        totalStudents,
        totalTeachers,
        activeExams,
        totalClasses,
        recentUsersRaw,
        ungradedSubs,
        resultsThisTerm,
        recentActivities,
      ] = await Promise.all([
        User.countDocuments({ role: "student" }),
        User.countDocuments({ role: "teacher" }),
        Exam.countDocuments({ isActive: true }),
        Class.countDocuments(),
        User.find({ role: { $in: ["student", "teacher"] } })
          .sort({ createdAt: -1 })
          .limit(5)
          .select("name role createdAt"),
        Submission.countDocuments({ isGraded: false, submittedAt: { $ne: null } }),
        OfflineResult.aggregate([
          { $group: { _id: { term: "$term", subject: "$subject", class: "$class" } } },
          { $count: "count" },
        ]),
        ActivityLog.find()
          .sort({ createdAt: -1 })
          .limit(8)
          .populate("user", "name"),
      ])

      stats = {
        totalStudents,
        totalTeachers,
        activeExams,
        totalClasses,
        ungradedSubs,
        resultsUploaded: resultsThisTerm[0]?.count || 0,
        recentUsers: recentUsersRaw.map((u) => ({
          _id: u._id,
          name: u.name,
          role: u.role,
          createdAt: u.createdAt,
        })),
        recentActivity: recentActivities
          .filter((log) => log.user?.name)
          .map(
            (log) =>
              `${log.user.name}: ${log.action} (${new Date(
                log.createdAt
              ).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`
          ),
      }
    } else if (user.role === "teacher") {
      const myExams = await Exam.find({ teacher: user._id }).select("_id title class dueDate isActive")
      const myExamIds = myExams.map((e) => e._id)

      const [myClassesCount, pendingGrading, mySubjects, upcomingExams] = await Promise.all([
        Class.countDocuments({ classTeacher: user._id }),
        Submission.countDocuments({ exam: { $in: myExamIds }, isGraded: false, submittedAt: { $ne: null } }),
        Subject.find({ _id: { $in: user.teacherSubject || [] } }).select("name code"),
        Exam.find({ teacher: user._id, isActive: true, dueDate: { $gte: new Date() } })
          .sort({ dueDate: 1 })
          .limit(5)
          .populate("class", "name section")
          .select("_id title dueDate class"),
      ])

      stats = {
        myClassesCount,
        myExamsCount: myExams.length,
        pendingGrading,
        mySubjects: mySubjects.map((s) => ({ _id: s._id, name: s.name, code: s.code })),
        upcomingExams: upcomingExams.map((e) => ({
          _id: e._id,
          title: e.title,
          class: e.class?.name
            ? `${e.class.name}${e.class.section ? ` · ${e.class.section}` : ""}`
            : "—",
          dueDate: new Date(e.dueDate).toLocaleDateString(),
        })),
      }
    } else if (user.role === "student") {
      const [nextExam, pendingAssignments, latestResultsRaw, classDoc] = await Promise.all([
        Exam.findOne({
          class: user.studentClass,
          isActive: true,
          dueDate: { $gte: new Date() },
        })
          .sort({ dueDate: 1 })
          .select("title dueDate"),
        Exam.countDocuments({
          class: user.studentClass,
          isActive: true,
          dueDate: { $gte: new Date() },
        }),
        OfflineResult.find({ student: user._id })
          .sort({ createdAt: -1 })
          .limit(3)
          .populate("subject", "name"),
        user.studentClass ? Class.findById(user.studentClass).select("name section") : null,
      ])

      stats = {
        pendingAssignments,
        nextExam: nextExam?.title || "No upcoming exams",
        nextExamDate: nextExam ? new Date(nextExam.dueDate).toLocaleDateString() : "",
        className: classDoc
          ? `${classDoc.name}${classDoc.section ? ` · ${classDoc.section}` : ""}`
          : "—",
        latestResults: latestResultsRaw.map((r) => ({
          _id: r._id,
          subject: r.subject?.name || "—",
          score: r.score,
          totalPoints: r.totalPoints,
          subBand: r.subBand,
          term: r.term,
        })),
      }
    } else if (user.role === "parent") {
      const children = await User.find({ parent: user._id })
        .populate("studentClass", "name section")
        .select("name email studentClass")

      const classIds = children.map((c) => c.studentClass?._id).filter(Boolean)

      const upcomingExams = await Exam.find({
        class: { $in: classIds },
        isActive: true,
        dueDate: { $gte: new Date() },
      })
        .sort({ dueDate: 1 })
        .limit(5)
        .populate("class", "name section")
        .select("_id title dueDate class")

      stats = {
        childrenCount: children.length,
        children: children.map((c) => ({
          _id: c._id,
          name: c.name,
          email: c.email,
          class: c.studentClass?.name
            ? `${c.studentClass.name}${c.studentClass.section ? ` · ${c.studentClass.section}` : ""}`
            : "—",
        })),
        upcomingExams: upcomingExams.map((e) => ({
          _id: e._id,
          title: e.title,
          class: e.class?.name
            ? `${e.class.name}${e.class.section ? ` · ${e.class.section}` : ""}`
            : "—",
          dueDate: new Date(e.dueDate).toLocaleDateString(),
        })),
      }
    }

    res.json(stats)
  } catch (error) {
    console.error("Dashboard stats error:", error)
    res.status(500).json({ message: "Server Error", error: error.message })
  }
}