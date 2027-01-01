import mongoose, { Schema } from "mongoose";

const kitchenInventorySchema = new Schema(
  {
    branch: { type: Schema.Types.ObjectId, ref: "Branch", required: true, index: true },
    ingredient: { type: Schema.Types.ObjectId, ref: "Ingredient", required: true, index: true },
    quantity: { type: Number, min: 0, default: 0 },
    reorderLevel: { type: Number, min: 0, default: 0 },
  },
  { timestamps: true },
);

kitchenInventorySchema.index({ branch: 1, ingredient: 1 }, { unique: true });

export default mongoose.models.KitchenInventory || mongoose.model("KitchenInventory", kitchenInventorySchema);
