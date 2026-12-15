import mongoose from "mongoose";
import { stages } from "../shared.js";
const { Schema, model } = mongoose;
export const User = model(
  "User",
  new Schema({
    email: { type: String, unique: true, required: true },
    hash: { type: String, required: true },
  }),
);
const job = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    company: { type: String, required: true, maxlength: 80 },
    role: { type: String, required: true, maxlength: 100 },
    location: { type: String, maxlength: 100 },
    stage: { type: String, enum: stages, required: true },
    applied: { type: String, required: true },
    interview: Date,
    notes: { type: String, maxlength: 2000 },
  },
  { timestamps: true },
);
job.index({ owner: 1, applied: -1 });
export const Job = model("Job", job);
