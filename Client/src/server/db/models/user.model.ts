import "server-only";

import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      default: "",
    },
    navyCode: {
      type: String,
      default: "",
    },
    role: {
      type: String,
      enum: ["guest", "student", "developer", "merchant", "navy", "coastguard"],
      default: "guest",
    },
    merchantCode: {
      type: String,
      required: true,
      unique: true,
    },
    firebaseUid: {
      type: String,
      default: "",
    },
    authProvider: {
      type: String,
      default: "password",
    },
  },
  { timestamps: true },
);

export type UserDocument = mongoose.Document & {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  password?: string;
  navyCode: string;
  role: string;
  merchantCode: string;
};

export const User = mongoose.models.User || mongoose.model("User", userSchema);
