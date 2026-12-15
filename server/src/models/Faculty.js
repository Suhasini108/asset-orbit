import mongoose from "mongoose";
import crypto from "crypto";

const facultySchema = new mongoose.Schema(
  {
    facultyId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      default: () => `FAC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    },
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160
    },
    normalizedName: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true
    },
    aliases: {
      type: [String],
      default: []
    },
    department: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120
    },
    designation: {
      type: String,
      trim: true,
      default: "",
      maxlength: 140
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      default: "",
      maxlength: 160
    },
    photoUrl: {
      type: String,
      trim: true,
      default: ""
    },
    photoPublicId: {
      type: String,
      trim: true,
      default: ""
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = ret.facultyId || String(ret._id);
        return ret;
      }
    },
    toObject: { virtuals: true }
  }
);

facultySchema.pre("validate", function (next) {
  if (!this.facultyId || !this.facultyId.trim()) {
    this.facultyId = `FAC-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  }
  if (this.fullName) {
    this.normalizedName = this.fullName.trim().replace(/\s+/g, " ").toLowerCase();
  }
  next();
});

export default mongoose.models.Faculty || mongoose.model("Faculty", facultySchema);
