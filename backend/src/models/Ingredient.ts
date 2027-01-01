import mongoose, { Schema } from "mongoose";

const ingredientSchema = new Schema(
  {
    restaurantId: { type: String, default: "rest-001", index: true },
    name: { type: String, required: true, trim: true },
    unitType: { type: String, required: true, trim: true, default: "kg" },
    category: { type: Schema.Types.ObjectId, ref: "Category", default: null },
    costPrice: { type: Number, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

ingredientSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { isActive: true } });

export default mongoose.models.Ingredient || mongoose.model("Ingredient", ingredientSchema);
