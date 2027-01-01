import mongoose, { Schema } from "mongoose";

const tableSchema = new Schema(
  {
    tableNumber: { type: Number, required: true, min: 1 },
    capacity: { type: Number, required: true, min: 1, max: 100, default: 4 },
    status: { type: String, enum: ["available", "reserved", "occupied"], default: "available", lowercase: true },
    image: { type: String, trim: true, default: "" },
    notes: { type: String, trim: true, default: "" },
    reservedBy: { type: String, trim: true, default: null },
    reservationTime: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

tableSchema.index({ tableNumber: 1 }, { unique: true, partialFilterExpression: { isActive: true } });
tableSchema.index({ status: 1, isActive: 1 });

export default mongoose.models.Table || mongoose.model("Table", tableSchema);
