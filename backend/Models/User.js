import mongoose from "mongoose";
import bcrypt from "bcryptjs";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      unique: true,
      required: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: {
      type: String,
      enum: ['admin', 'student', 'teacher', 'parent'],
      default: 'student',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    studentClass: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
    },
    teacherSubject: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Subject',
      },
    ],
    // Parent link — only set on student users
    parent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Virtual: children — for parent users, computed from User.parent === this._id
userSchema.virtual('children', {
  ref: 'User',
  localField: '_id',
  foreignField: 'parent',
  justOne: false,
});

userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

const User = mongoose.model('User', userSchema);

export default User;