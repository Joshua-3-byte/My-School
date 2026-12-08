import mongoose from "mongoose"

const offlineResultSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    subject: { type: mongoose.Schema.Types.ObjectId, ref: "Subject", required: true },
    class: { type: mongoose.Schema.Types.ObjectId, ref: "Class", required: true },
    teacher: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    term: { type: String, required: true, trim: true },
    score: { type: Number, required: true },
    totalPoints: { type: Number, default: 100 },
    percentage: { type: Number, default: 0 },
    band: { type: String, default: "" },     // "Exceeding Expectations"
    subBand: { type: String, default: "" },  // "EE1"
    points: { type: Number, default: 0 },    // 1–8
    remarks: { type: String, default: "" },
    sourceFile: { type: String, default: "" },
  },
  { timestamps: true }
)

offlineResultSchema.index({ student: 1, subject: 1, class: 1, term: 1 }, { unique: true })

const OfflineResult = mongoose.model("OfflineResult", offlineResultSchema)
export default OfflineResult