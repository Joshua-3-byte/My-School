import { inngest } from "./index.js"
import Class from "../Models/Class.js"
import User from "../Models/User.js"
import Timetable from "../Models/Timetable.js"
import Exam from "../Models/Exam.js"
import Submission from "../Models/Submission.js"

import { NonRetriableError } from "inngest"
import { createGoogleGenerativeAI } from "@ai-sdk/google"
import { generateText } from "ai"

// Generate a weekly timetable for a class using AI.
export const generateTimeTable = inngest.createFunction(
  { id: "Generate-Timetable", triggers: { event: "generate/timetable" } },
  async ({ event, step }) => {
    const { classId, academicYearId, settings = {} } = event.data

    // Normalize settings with sensible defaults so old callers keep working
    const cfg = {
      startTime: settings.startTime || "08:00",
      endTime: settings.endTime || "15:00",
      periods: Number(settings.periods) || 8,
      periodMinutes: Number(settings.periodMinutes) || 40,
      days: Array.isArray(settings.days) && settings.days.length > 0
        ? settings.days
        : ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      breakRules: Array.isArray(settings.breakRules) ? settings.breakRules : [
        { afterPeriod: 2, durationMinutes: 10, label: "Morning Break" },
        { afterPeriod: 5, durationMinutes: 30, label: "Lunch" },
      ],
      subjectRules: Array.isArray(settings.subjectRules) ? settings.subjectRules : [],
      dayOverrides: settings.dayOverrides || {},
      instructions: (settings.instructions || "").trim(),
    }

    // STEP 1: fetch class, subjects, qualified teachers
    const contextData = await step.run("fetch-class-context", async () => {
      const classData = await Class.findById(classId).populate("subjects")
      if (!classData) throw new NonRetriableError("Class not found")

      const allTeacher = await User.find({ role: "teacher" })
      const classSubjectsIds = classData.subjects.map((s) => s._id.toString())

      const qualifiedTeachers = allTeacher
        .filter((t) =>
          t.teacherSubject?.some((s) => classSubjectsIds.includes(s.toString()))
        )
        .map((t) => ({
          id: t._id,
          name: t.name,
          subjects: t.teacherSubject.map((s) => s.toString()),
        }))

      const subjectsPayload = classData.subjects.map((s) => ({
        id: s._id,
        name: s.name,
        code: s.code,
      }))

      if (subjectsPayload.length === 0 || qualifiedTeachers.length === 0) {
        throw new NonRetriableError(
          "No Subjects or Teachers assigned to this class"
        )
      }

      return {
        className: classData.name,
        subjects: subjectsPayload,
        teachers: qualifiedTeachers,
      }
    })

    // STEP 2: ask Gemini
    const aiSchedule = await step.run("generate-timetable-logic", async () => {
      const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
      if (!apiKey) throw new NonRetriableError("GOOGLE_GENERATIVE_AI_API_KEY is missing")

      // Other timetables — used to avoid teacher clashes
      const allTimetables = await Timetable.find({ academicYear: academicYearId })

      // Flatten teacher clashes into a compact list so the prompt stays small
      const teacherBusy = []
      allTimetables.forEach((tt) => {
        tt.schedule?.forEach((day) => {
          day.periods?.forEach((p) => {
            if (p.type !== "class" && p.type) return
            if (p.teacher && p.startTime && p.endTime) {
              teacherBusy.push({
                teacher: p.teacher.toString(),
                day: day.day,
                start: p.startTime,
                end: p.endTime,
              })
            }
          })
        })
      })

      // Merge subject rules with subjects for the prompt
      const subjectPlan = contextData.subjects.map((s) => {
        const rule = cfg.subjectRules.find((r) => r.subject === s.id)
        return {
          id: s.id,
          name: s.name,
          periodsPerWeek: rule?.periodsPerWeek ?? 4,
          maxPerDay: rule?.maxPerDay ?? 1,
          avoidConsecutive: rule?.avoidConsecutive ?? true,
        }
      })

      // Breaks baked into a readable list
      const breaksText = cfg.breakRules.length
        ? cfg.breakRules
            .map(
              (b) =>
                `- After teaching period ${b.afterPeriod}: ${b.label || "Break"} of ${b.durationMinutes} min`
            )
            .join("\n")
        : "No breaks configured."

      // Day overrides text
      const overridesText = Object.entries(cfg.dayOverrides || {}).length
        ? Object.entries(cfg.dayOverrides)
            .map(
              ([day, o]) =>
                `- ${day}: ${o.startTime}–${o.endTime}, ${o.periods} periods`
            )
            .join("\n")
        : "None."

      const instructionsBlock = cfg.instructions
        ? `\nADDITIONAL INSTRUCTIONS (must be respected):\n${cfg.instructions}\n`
        : ""

      const prompt = `
You are a school timetable scheduler. Generate a weekly timetable for the class below. Return ONLY valid JSON.

CLASS: ${contextData.className}

TIME WINDOW:
- Teaching starts at ${cfg.startTime} and ends at ${cfg.endTime}
- ${cfg.periods} teaching periods per day
- Each teaching period is ${cfg.periodMinutes} minutes
- Days: ${cfg.days.join(", ")}

DAY OVERRIDES (override the default window for that day):
${overridesText}

BREAK RULES (insert these as non-teaching periods, respecting the afterPeriod position):
${breaksText}

SUBJECTS (each with target periodsPerWeek, maxPerDay and avoidConsecutive):
${JSON.stringify(subjectPlan, null, 2)}

TEACHERS (assign only qualified teacher — teacher.subjects must contain the subject id):
${JSON.stringify(contextData.teachers, null, 2)}

TEACHERS ALREADY BUSY IN OTHER CLASSES (do not schedule these teacher+day+time combos):
${JSON.stringify(teacherBusy, null, 2)}
${instructionsBlock}
STRICT RULES:
1. Every class period must have a subject and a qualified teacher.
2. The teacher for a period must be one of the teachers listed for that subject.
3. No teacher may be scheduled twice at the same day+time (including the busy list).
4. Honor subject periodsPerWeek exactly. Do not exceed maxPerDay. Respect avoidConsecutive.
5. Breaks are not class periods — they have no subject or teacher.
6. Output strict JSON, no markdown, no commentary.

JSON SCHEMA:
{
  "schedule": [
    {
      "day": "Monday",
      "periods": [
        {
          "type": "class" | "break" | "lunch" | "free",
          "label": "string (only for break/lunch/free)",
          "subject": "SUBJECT_ID",
          "teacher": "TEACHER_ID",
          "startTime": "HH:MM",
          "endTime": "HH:MM"
        }
      ]
    }
  ]
}
      `.trim()

      const google = createGoogleGenerativeAI({ apiKey })
      const activeModel = google("gemini-3-flash-preview")

      const tryParse = (text) => {
        const clean = text
          .replace(/```json/g, "")
          .replace(/```/g, "")
          .trim()
        return JSON.parse(clean)
      }

      // First attempt
      let parsed
      try {
        const { text } = await generateText({ prompt, model: activeModel })
        parsed = tryParse(text)
      } catch (err) {
        // Retry once with an emphatic "JSON only" nudge
        const retryPrompt = `${prompt}\n\nREMINDER: Return ONLY the JSON object. No prose, no markdown, no backticks.`
        const { text } = await generateText({ prompt: retryPrompt, model: activeModel })
        parsed = tryParse(text) // if this fails, NonRetriableError surfaces naturally
      }

      if (!parsed?.schedule || !Array.isArray(parsed.schedule)) {
        throw new NonRetriableError("AI returned JSON without a schedule array")
      }

      return parsed
    })

    // STEP 3: save
    await step.run("save-timetable", async () => {
      await Timetable.findOneAndDelete({
        class: classId,
        academicYear: academicYearId,
      })

      await Timetable.create({
        class: classId,
        academicYear: academicYearId,
        settings: cfg,
        schedule: aiSchedule.schedule,
      })

      return { success: true, classId }
    })

    return { message: "Timetable generated successfully" }
  }
)

// Generate exam questions for an existing Exam document using AI.
// Triggered by "exam/generate" with: { examId, topic, subjectName, difficulty, count }
export const generateExam = inngest.createFunction(
  { id: "Generate-Exam", triggers: { event: "exam/generate" } },
  async ({ event, step }) => {
    const { examId, topic, subjectName, difficulty, count } = event.data

    // Step 1: Ask Gemini for an array of MCQ questions in strict JSON.
    const aiExam = await step.run("generate-exam-logic", async () => {
      const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY
      if (!apiKey) {
        throw new NonRetriableError("GOOGLE_GENERATIVE_AI_API_KEY is missing")
      }

      const prompt = `
        You are a strict teacher. Create a JSON array of ${count} multiple-choice questions for a high school exam.

        CONTEXT:
        - Subject: ${subjectName}
        - Topic: ${topic}
        - Difficulty: ${difficulty}

        STRICT JSON SCHEMA (Array of Objects):
        [
          {
            "questionText": "Question string",
            "type": "MCQ",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correctAnswer": "The exact string of the correct option",
            "points": 1
          }
        ]

        RULES:
        1. Output ONLY raw JSON. No Markdown.
        2. Ensure correct answer matches one of the options exactly.
      `

      const google = createGoogleGenerativeAI({ apiKey })
      const activeModel = google("gemini-3-flash-preview")

      const { text } = await generateText({
        prompt,
        model: activeModel,
      })

      // Strip markdown fences if the model wrapped the JSON in them.
      const cleanJson = text
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim()
      return JSON.parse(cleanJson)
    })

    // Step 2: Attach questions to the exam and keep it inactive until a teacher reviews.
    await step.run("save-exam", async () => {
      const exam = await Exam.findById(examId)

      if (!exam) {
        throw new NonRetriableError(`Exam ${examId} not found`)
      }

      exam.questions = aiExam
      exam.isActive = false

      await exam.save()

      return { success: true, count: aiExam.length }
    })

    return { message: "Exam generated successfully" }
  }
)

// Score an exam submission asynchronously.
// Triggered by "exam/submit" with: { examId, studentId, answers }
export const handleExamSubmission = inngest.createFunction(
  { id: "Handle-Exam-Submission", triggers: { event: "exam/submit" } },
  async ({ event, step }) => {
    const { examId, studentId, answers } = event.data

    // Step 1: Reject duplicate submissions, then score the student's answers.
    await step.run("process-exam-submission", async () => {
      const existingSubmission = await Submission.findOne({
        exam: examId,
        student: studentId,
      })
      if (existingSubmission) {
        throw new NonRetriableError("Exam already submitted")
      }

      // Include correctAnswer field (normally excluded from queries) so we can grade.
      const exam = await Exam.findById(examId).select(
        "+questions.correctAnswer"
      )
      if (!exam) {
        throw new NonRetriableError(`Exam ${examId} not found`)
      }

      let score = 0
      let totalPoints = 0

      exam.questions.forEach((question) => {
        totalPoints += question.points
        const studentAns = answers.find(
          (a) => a.questionId === question._id.toString()
        )
        if (studentAns && studentAns.answer === question.correctAnswer) {
          score += question.points
        }
      })

      await Submission.create({
        exam: examId,
        student: studentId,
        answers,
        score,
      })
    })

    return { message: "Exam submitted successfully" }
  }
)

export const functions = [generateTimeTable, generateExam, handleExamSubmission]