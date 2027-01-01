import mongoose, { Schema } from "mongoose";

const vendorPurchaseSchema = new Schema(
  {
    warehouse: { type: Schema.Types.ObjectId, ref: "Warehouse", required: true, index: true },
    ingredient: { type: Schema.Types.ObjectId, ref: "Ingredient", required: true, index: true },
    vendorName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    pricePerUnit: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    expirationDate: { type: Date, default: null },
    notes: { type: String, trim: true, default: "" },
    purchasedAt: { type: Date, default: Date.now },
  },
  { timestamps: true },
);

export default mongoose.models.VendorPurchase || mongoose.model("VendorPurchase", vendorPurchaseSchema);
