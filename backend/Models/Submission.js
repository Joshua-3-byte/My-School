import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema({
  exam: { type: mongoose.Schema.Types.ObjectId, ref: "Exam", required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  answers: [
    {
      questionId: String,
      answer: String,
      manualScore: { type: Number, default: null },
      feedback: { type: String, default: "" },
    },
  ],
  score: { type: Number, default: 0 },
  isGraded: { type: Boolean, default: false },
  startedAt: { type: Date },       // <-- NEW: When they clicked "Begin"
  submittedAt: { type: Date },     // <-- Changed: Only set when they submit
});

submissionSchema.index({ exam: 1, student: 1 }, { unique: true });

const Submission = mongoose.model("Submission", submissionSchema);
export default Submission;