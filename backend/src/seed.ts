import "dotenv/config";
import fs from "fs/promises";
import path from "path";
import { Types } from "mongoose";
import { connectDatabase, disconnectDatabase } from "./config/database";
import User from "./models/User";
import Branch from "./models/Branch";
import Category from "./models/Category";
import Ingredient from "./models/Ingredient";
import Product from "./models/Product";
import Table from "./models/Table";

type LegacyRecord = Record<string, any>;
const dataDirectory = path.join(__dirname, "seed-data");

async function readFixture(name: string): Promise<LegacyRecord[]> {
  const contents = await fs.readFile(path.join(dataDirectory, `${name}.json`), "utf8");
  const parsed = JSON.parse(contents);
  if (!Array.isArray(parsed)) throw new Error(`Seed file ${name}.json must contain an array.`);
  return parsed;
}

function legacyId(record: LegacyRecord): string {
  if (typeof record === "string") return record;
  return record?._id || record?.id ? String(record._id ?? record.id) : "";
}

function cleanRecord(record: LegacyRecord): LegacyRecord {
  const { _id: _legacyMongoId, id: _legacyId, categoryId: _categoryId, ...clean } = record;
  return clean;
}

function buildIdMap(records: LegacyRecord[]): Map<string, Types.ObjectId> {
  return new Map(records.map((record) => [legacyId(record), new Types.ObjectId()]));
}

async function seedLegacyData(): Promise<void> {
  const models = [User, Branch, Category, Ingredient, Product, Table];
  const counts = await Promise.all(models.map((model) => model.countDocuments()));
  if (counts.some((count) => count > 0)) {
    throw new Error("MongoDB already contains restaurant records. Seed import stopped to avoid duplicating or overwriting data.");
  }

  const [users, branches, categories, ingredients, products, tables] = await Promise.all([
    readFixture("users"),
    readFixture("branches"),
    readFixture("categories"),
    readFixture("ingredients"),
    readFixture("products"),
    readFixture("tables"),
  ]);

  const categoryIds = buildIdMap(categories);
  const ingredientIds = buildIdMap(ingredients);
  const productIds = buildIdMap(products);
  const categoryNames = new Map(categories.map((category) => [`${String(category.name).toLowerCase()}|${category.type || "product"}`, categoryIds.get(legacyId(category))!]));

  if (users.length) {
    await User.insertMany(users.map((record) => ({ _id: new Types.ObjectId(), ...cleanRecord(record) })));
  }
  if (branches.length) {
    await Branch.insertMany(branches.map((record) => ({ _id: new Types.ObjectId(), ...cleanRecord(record) })));
  }
  if (categories.length) {
    await Category.insertMany(categories.map((record) => ({ _id: categoryIds.get(legacyId(record)), ...cleanRecord(record) })));
  }
  if (ingredients.length) {
    await Ingredient.insertMany(ingredients.map((record) => {
      const source = record.categoryId ?? record.category;
      const categoryId = source && typeof source === "object" ? legacyId(source) : String(source ?? "");
      return {
        _id: ingredientIds.get(legacyId(record)),
        ...cleanRecord(record),
        category: categoryIds.get(categoryId) ?? null,
      };
    }));
  }
  if (products.length) {
    const importedProducts = products.flatMap((record) => {
      const oldCategoryId = legacyId(record.category ?? {}) || String(record.categoryId ?? "");
      const categoryName = String(record.category?.name ?? "").toLowerCase();
      const categoryType = String(record.category?.type ?? "product").toLowerCase();
      const category = categoryIds.get(oldCategoryId) ?? categoryNames.get(`${categoryName}|${categoryType}`);
      if (!category) return [];

      const variations = (record.variations ?? []).map((variation: LegacyRecord) => ({
        ...variation,
        ingredients: (variation.ingredients ?? []).flatMap((entry: LegacyRecord) => {
          const refType = entry.refType === "Product" ? "Product" : "Ingredient";
          const oldId = legacyId(entry.ingredientId ?? {});
          const id = refType === "Product" ? productIds.get(oldId) : ingredientIds.get(oldId);
          return id ? [{ ...entry, ingredientId: id, refType }] : [];
        }),
      }));
      const addOn = (record.addOn ?? []).flatMap((entry: LegacyRecord) => {
        const refType = entry.refType === "Product" ? "Product" : "Ingredient";
        const oldId = legacyId(entry.itemId ?? {});
        const id = refType === "Product" ? productIds.get(oldId) : ingredientIds.get(oldId);
        return id ? [{ ...entry, itemId: id, refType }] : [];
      });

      return [{
        _id: productIds.get(legacyId(record)),
        ...cleanRecord(record),
        category,
        variations,
        addOn,
      }];
    });
    if (importedProducts.length) await Product.insertMany(importedProducts);
  }
  if (tables.length) {
    await Table.insertMany(tables.map((record) => ({ _id: new Types.ObjectId(), ...cleanRecord(record) })));
  }

  console.log("Imported legacy JSON data into MongoDB.", {
    users: users.length,
    branches: branches.length,
    categories: categories.length,
    ingredients: ingredients.length,
    products: products.length,
    tables: tables.length,
  });
}

async function main(): Promise<void> {
  try {
    await connectDatabase();
    await seedLegacyData();
  } finally {
    await disconnectDatabase();
  }
}

void main().catch((error: unknown) => {
  console.error("MongoDB seed import failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
