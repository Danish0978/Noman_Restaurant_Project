import mongoose, { Schema } from "mongoose";

const categorySchema = new Schema(
  {
    restaurantId: { type: String, default: "rest-001", index: true },
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ["product", "ingredient", "general"], default: "product", lowercase: true },
    description: { type: String, trim: true, default: "" },
    image: { type: String, trim: true, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

categorySchema.index(
  { name: 1, type: 1 },
  { unique: true, partialFilterExpression: { isActive: true } },
);

export default mongoose.models.Category || mongoose.model("Category", categorySchema);
