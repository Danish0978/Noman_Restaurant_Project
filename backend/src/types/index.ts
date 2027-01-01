export type TableStatus = "available" | "reserved" | "occupied";

export interface ITable {
  id: string;
  _id?: string;
  tableNumber: number;
  capacity: number;
  status: TableStatus;
  image?: string;
  notes?: string;
  reservedBy?: string | null;
  reservationTime?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IBranchShift {
  id?: string;
  _id?: string;
  name: string;
  startTime: string;
  endTime: string;
}

export interface IBranch {
  id: string;
  _id?: string;
  restaurantId?: string;
  branchCode: string;
  name: string;
  contact?: string;
  location: string;
  timing?: {
    open?: string;
    close?: string;
  };
  timezone?: string;
  tax?: {
    cash?: number;
    card?: number;
    bank?: number;
  };
  shifts?: IBranchShift[] | string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type CategoryType = "product" | "ingredient" | "general";

export interface ICategory {
  id: string;
  _id?: string;
  restaurantId?: string;
  name: string;
  type?: CategoryType | string;
  description?: string;
  image?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IIngredient {
  id: string;
  _id?: string;
  restaurantId?: string;
  name: string;
  unitType: string;
  category?: any; // ID or Populated Category { _id, name, type }
  categoryId?: string;
  costPrice?: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IProductIngredientItem {
  ingredientId: any; // ID or Populated { _id, id, name, unitType }
  refType: "Ingredient" | "Product";
  quantity: number;
  size?: string | null;
}

export interface IProductVariation {
  size: string;
  ingredients: IProductIngredientItem[];
  price: number;
}

export interface IProductAddOnItem {
  itemId: any; // ID or Populated { _id, id, name, unitType }
  refType: "Ingredient" | "Product";
  price: number;
  quantity: number;
  size?: string | null;
}

export interface IProductDealInfo {
  isActive: boolean;
  startDate: string;
  endDate: string;
  discountPercentage: number;
  discountAmount?: number;
  originalPrice?: number;
  description?: string;
}

export interface IProduct {
  id: string;
  _id?: string;
  restaurantId?: string;
  image?: string;
  name: string;
  description?: string;
  category: any; // ID or Populated Category { _id, id, name, type }
  categoryId?: string;
  variations: IProductVariation[];
  addOn: IProductAddOnItem[];
  deal?: IProductDealInfo;
  hasDeal: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IUser {
  id: string;
  _id?: string;
  name: string;
  email: string;
  password?: string;
  restaurantName: string;
  role: "owner" | "admin" | "staff";
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserResponse {
  id: string;
  _id?: string;
  name: string;
  email: string;
  restaurantName: string;
  role: string;
  isActive: boolean;
  createdAt: string;
}

export interface AuthTokenPayload {
  id: string;
  email: string;
  role: string;
  restaurantName: string;
}
