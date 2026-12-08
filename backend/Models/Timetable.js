import mongoose from "mongoose"

const timetableSchema = new mongoose.Schema(
  {
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },
    academicYear: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "AcademicYear",
      required: true,
    },
    // Store the settings used, so re-generation is reproducible
    settings: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    schedule: [
      {
        day: { type: String, required: true },
        periods: [
          {
            // 'class' for teaching, 'break' / 'lunch' / 'free' for non-teaching slots
            type: {
              type: String,
              enum: ["class", "break", "lunch", "free"],
              default: "class",
            },
            label: { type: String }, // e.g. "Morning Break", "Lunch"
            subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject" },
            teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            startTime: String,
            endTime: String,
          },
        ],
      },
    ],
  },
  { timestamps: true }
)

timetableSchema.index({ class: 1, academicYear: 1 }, { unique: true })

const Timetable = mongoose.model("Timetable", timetableSchema)
export default Timetable