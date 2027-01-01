import bcrypt from "bcryptjs";
import mongoose, { Schema } from "mongoose";

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true },
    password: { type: String, required: true, select: false },
    restaurantName: { type: String, required: true, trim: true },
    role: { type: String, enum: ["owner", "admin", "staff"], default: "owner" },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true },
);

userSchema.pre("save", async function () {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 10);
  }
});

export default mongoose.models.User || mongoose.model("User", userSchema);
