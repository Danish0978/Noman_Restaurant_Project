import mongoose, { Schema } from "mongoose";

const transferItemSchema = new Schema(
  {
    ingredient: { type: Schema.Types.ObjectId, ref: "Ingredient", required: true },
    quantity: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const stockTransferSchema = new Schema(
  {
    type: { type: String, enum: ["DIRECT_PUSH", "KITCHEN_REQUEST"], required: true },
    status: { type: String, enum: ["PENDING", "PROCESSING", "COMPLETED", "REJECTED"], default: "PENDING", required: true, index: true },
    warehouse: { type: Schema.Types.ObjectId, ref: "Warehouse", required: true, index: true },
    branch: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
    items: { type: [transferItemSchema], required: true, validate: [(items: any[]) => items.length > 0, "At least one transfer item is required."] },
    notes: { type: String, trim: true, default: "" },
    rejectionReason: { type: String, trim: true, default: "" },
    requestedAt: { type: Date, default: Date.now },
    fulfilledAt: { type: Date, default: null },
    rejectedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export default mongoose.models.StockTransfer || mongoose.model("StockTransfer", stockTransferSchema);
