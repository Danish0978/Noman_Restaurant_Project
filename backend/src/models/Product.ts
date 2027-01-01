import mongoose, { Schema } from "mongoose";

const productIngredientSchema = new Schema(
  {
    ingredientId: { type: Schema.Types.ObjectId, required: true },
    refType: { type: String, enum: ["Ingredient", "Product"], default: "Ingredient" },
    quantity: { type: Number, min: 0, default: 1 },
    size: { type: String, default: null },
  },
  { _id: false },
);

const variationSchema = new Schema(
  {
    size: { type: String, required: true, trim: true },
    ingredients: { type: [productIngredientSchema], default: [] },
    price: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const addOnSchema = new Schema(
  {
    itemId: { type: Schema.Types.ObjectId, required: true },
    refType: { type: String, enum: ["Ingredient", "Product"], required: true },
    price: { type: Number, min: 0, default: 0 },
    quantity: { type: Number, min: 0, default: 1 },
    size: { type: String, default: null },
  },
  { _id: false },
);

const dealSchema = new Schema(
  {
    isActive: { type: Boolean, default: true },
    startDate: Date,
    endDate: Date,
    discountPercentage: { type: Number, min: 0, max: 100, default: 0 },
    discountAmount: { type: Number, min: 0 },
    originalPrice: { type: Number, min: 0 },
    description: { type: String, trim: true, default: "" },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    restaurantId: { type: String, default: "rest-001", index: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    image: { type: String, trim: true, default: "" },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    variations: { type: [variationSchema], default: [] },
    addOn: { type: [addOnSchema], default: [] },
    deal: { type: dealSchema, default: undefined },
    hasDeal: { type: Boolean, default: false, index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

productSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { isActive: true } });
productSchema.index({ category: 1, isActive: 1 });

export default mongoose.models.Product || mongoose.model("Product", productSchema);
