import mongoose, { Schema } from "mongoose";

const warehouseSchema = new Schema(
  {
    restaurantId: { type: String, default: "rest-001", index: true },
    name: { type: String, required: true, trim: true },
    warehouseCode: { type: String, required: true, trim: true, uppercase: true },
    contact: { type: String, trim: true, default: "" },
    location: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

warehouseSchema.index({ warehouseCode: 1 }, { unique: true, partialFilterExpression: { isActive: true } });

export default mongoose.models.Warehouse || mongoose.model("Warehouse", warehouseSchema);
