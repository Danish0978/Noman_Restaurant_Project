import mongoose, { Schema } from "mongoose";

const branchSchema = new Schema(
  {
    restaurantId: { type: String, default: "rest-001", index: true },
    branchCode: { type: String, required: true, trim: true, uppercase: true },
    name: { type: String, required: true, trim: true },
    contact: { type: String, trim: true, default: "" },
    location: { type: String, required: true, trim: true },
    timing: {
      open: { type: String, default: "10:00 AM" },
      close: { type: String, default: "11:00 PM" },
    },
    timezone: { type: String, default: "Asia/Karachi" },
    tax: {
      cash: { type: Number, default: 5, min: 0 },
      card: { type: Number, default: 5, min: 0 },
      bank: { type: Number, default: 5, min: 0 },
    },
    shifts: { type: [Schema.Types.Mixed], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

branchSchema.index({ branchCode: 1 }, { unique: true, partialFilterExpression: { isActive: true } });

export default mongoose.models.Branch || mongoose.model("Branch", branchSchema);
