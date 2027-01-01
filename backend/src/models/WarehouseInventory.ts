import mongoose, { Schema } from "mongoose";

const warehouseLotSchema = new Schema(
  {
    quantity: { type: Number, required: true, min: 0 },
    pricePerUnit: { type: Number, required: true, min: 0 },
    expirationDate: { type: Date, default: null },
    receivedAt: { type: Date, default: Date.now, required: true },
    purchase: { type: Schema.Types.ObjectId, ref: "VendorPurchase", default: null },
  },
  { timestamps: true },
);

const warehouseInventorySchema = new Schema(
  {
    warehouse: { type: Schema.Types.ObjectId, ref: "Warehouse", required: true, index: true },
    ingredient: { type: Schema.Types.ObjectId, ref: "Ingredient", required: true, index: true },
    lots: { type: [warehouseLotSchema], default: [] },
  },
  { timestamps: true },
);

warehouseInventorySchema.index({ warehouse: 1, ingredient: 1 }, { unique: true });

export default mongoose.models.WarehouseInventory || mongoose.model("WarehouseInventory", warehouseInventorySchema);
