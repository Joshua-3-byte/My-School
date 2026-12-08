import mongoose from "mongoose";

const examSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: "Class", required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    duration: { type: Number, required: true },
    dueDate: { type: Date, required: true },
    isActive: { type: Boolean, default: true },
    questions: [
      {
        questionText: { type: String, required: true },
        type: { type: String, enum: ["MCQ", "SHORT_ANSWER"], default: "MCQ" },
        imageUrl: { type: String }, // for future image support
        options: [{ type: String }], // only used for MCQ
        correctAnswer: { type: String, select: false },
        points: { type: Number, default: 1 },
      },
    ],
  },
  { timestamps: true }
);

const Exam = mongoose.model("Exam", examSchema);
export default Exam;