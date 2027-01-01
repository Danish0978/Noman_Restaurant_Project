import WarehouseInventory from "../models/WarehouseInventory";
import KitchenInventory from "../models/KitchenInventory";

export class InventoryError extends Error {
  statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "InventoryError";
    this.statusCode = statusCode;
  }
}

export interface StockLine {
  ingredientId: string;
  quantity: number;
  lotId?: string;
}

export interface DeductionPart {
  inventoryId: string;
  lotId: string;
  quantity: number;
}

function availableQuantity(lots: any[]): number {
  return lots.reduce((total, lot) => total + Math.max(0, Number(lot.quantity) || 0), 0);
}

export async function planWarehouseDeduction(warehouseId: string, lines: StockLine[]): Promise<DeductionPart[]> {
  const plan: DeductionPart[] = [];
  for (const line of lines) {
    const inventory: any = await WarehouseInventory.findOne({ warehouse: warehouseId, ingredient: line.ingredientId }).lean();
    if (!inventory) throw new InventoryError(`There is no warehouse stock for ingredient '${line.ingredientId}'.`);

    const positiveLots = (inventory.lots ?? []).filter((lot: any) => Number(lot.quantity) > 0);
    let lots: any[];
    if (line.lotId) {
      lots = positiveLots.filter((lot: any) => String(lot._id) === line.lotId);
      if (lots.length === 0) throw new InventoryError(`Stock lot '${line.lotId}' was not found or has no available quantity.`);
    } else {
      // FIFO means oldest received lot first. Expiration dates do not change receipt order.
      lots = [...positiveLots].sort((a, b) => new Date(a.receivedAt).getTime() - new Date(b.receivedAt).getTime());
    }

    const available = availableQuantity(lots);
    if (available + Number.EPSILON < line.quantity) {
      throw new InventoryError(`Insufficient stock for ingredient '${line.ingredientId}'. Available: ${available}; requested: ${line.quantity}.`);
    }

    let remaining = line.quantity;
    for (const lot of lots) {
      if (remaining <= 0) break;
      const quantity = Math.min(Number(lot.quantity), remaining);
      if (quantity > 0) {
        plan.push({ inventoryId: String(inventory._id), lotId: String(lot._id), quantity });
        remaining -= quantity;
      }
    }
  }
  return plan;
}

export async function applyWarehouseDeduction(plan: DeductionPart[]): Promise<void> {
  const applied: DeductionPart[] = [];
  try {
    for (const part of plan) {
      const result = await WarehouseInventory.updateOne(
        { _id: part.inventoryId, lots: { $elemMatch: { _id: part.lotId, quantity: { $gte: part.quantity } } } },
        { $inc: { "lots.$.quantity": -part.quantity } },
      );
      if (result.modifiedCount !== 1) throw new InventoryError("Warehouse stock changed while this request was being processed. Please retry.", 409);
      applied.push(part);
    }
  } catch (error) {
    await restoreWarehouseDeduction(applied);
    throw error;
  }
}

export async function restoreWarehouseDeduction(plan: DeductionPart[]): Promise<void> {
  for (const part of plan) {
    await WarehouseInventory.updateOne(
      { _id: part.inventoryId, "lots._id": part.lotId },
      { $inc: { "lots.$.quantity": part.quantity } },
    );
  }
}

export async function increaseKitchenStock(branchId: string, lines: StockLine[]): Promise<void> {
  const applied: StockLine[] = [];
  try {
    for (const line of lines) {
      await KitchenInventory.updateOne(
        { branch: branchId, ingredient: line.ingredientId },
        { $inc: { quantity: line.quantity }, $setOnInsert: { reorderLevel: 0 } },
        { upsert: true, runValidators: true },
      );
      applied.push(line);
    }
  } catch (error) {
    for (const line of applied) {
      await KitchenInventory.updateOne(
        { branch: branchId, ingredient: line.ingredientId, quantity: { $gte: line.quantity } },
        { $inc: { quantity: -line.quantity } },
      );
    }
    throw error;
  }
}

export async function moveWarehouseStockToKitchen(warehouseId: string, branchId: string, lines: StockLine[]): Promise<void> {
  const plan = await planWarehouseDeduction(warehouseId, lines);
  await applyWarehouseDeduction(plan);
  try {
    await increaseKitchenStock(branchId, lines);
  } catch (error) {
    await restoreWarehouseDeduction(plan);
    throw error;
  }
}

export function getTotalWarehouseStock(inventory: any): number {
  return availableQuantity(inventory?.lots ?? []);
}
