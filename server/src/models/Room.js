import mongoose from "mongoose";
import crypto from "crypto";

const roomSchema = new mongoose.Schema(
  {
    roomId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      default: () => `ROOM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`
    },
    name: {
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
    building: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120
    },
    department: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120
    },
    capacity: {
      type: Number,
      default: null,
      min: 0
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
        ret.id = ret.roomId || String(ret._id);
        return ret;
      }
    },
    toObject: { virtuals: true }
  }
);

roomSchema.pre("validate", function (next) {
  if (!this.roomId || !this.roomId.trim()) {
    this.roomId = `ROOM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  }
  if (this.name) {
    this.normalizedName = this.name.trim().replace(/\s+/g, " ").toLowerCase();
  }
  next();
});

export default mongoose.models.Room || mongoose.model("Room", roomSchema);
