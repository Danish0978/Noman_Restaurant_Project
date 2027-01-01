# 📖 RestoTap POS — Complete API Documentation

> **Target Audience**: Frontend Developers & Students building React + Tailwind POS applications.  
> **Server Base URL**: `http://localhost:5000`

---

## 📌 Table of Contents
1. [General Concepts & Standard Response Envelope](#1-general-concepts--response-envelope)
2. [Authentication Endpoints (`/api/auth`)](#2-authentication-endpoints)
3. [Branch Management Endpoints (`/api/branch`)](#3-branch-management-endpoints)
4. [Category Management Endpoints (`/api/category`)](#4-category-management-endpoints)
5. [Ingredient Management Endpoints (`/api/ingredient`)](#5-ingredient-management-endpoints)
6. [Product Management Endpoints (`/api/product`)](#6-product-management-endpoints)
7. [Dine-In Tables Endpoints (`/api/table`)](#7-dine-in-tables-endpoints)
8. [Frontend React Integration Examples](#8-frontend-react-integration-examples)
9. [Warehouse, Purchase, Kitchen Stock & Transfer Endpoints](#9-warehouse-purchase-kitchen-stock--transfer-endpoints)

---

## 1. General Concepts & Response Envelope

The API stores users, branches, categories, ingredients, products, tables, warehouses, purchases, kitchen stock, and stock transfers in MongoDB through Mongoose. Set `MONGODB_URI` in `.env`; the server connects before opening its HTTP port. API entity IDs are MongoDB ObjectIds serialized as strings. The legacy JSON files are used only by `npm run seed` to import existing data into an empty database.

Collection resources use plural paths and standard HTTP verbs; singular paths remain as frontend compatibility aliases. List endpoints also expose a `POST /search` route when the frontend needs to send filters and pagination in the request body. Auth actions use explicit routes for registration, login, current-user profile, and logout.

### Standard Response Format
All API responses follow the backend response-service envelope. A single record is nested as `data[0][0]`:
```json
{
  "documentation": "Profile retrieved successfully.",
  "data": [[
    { "id": "665000000000000000000001", "name": "Noman Chef" }
  ]],
  "success": true,
  "statusCode": 200
}
```

An unpaginated list is returned completely as `data[0][0]`. If pagination is requested, `data[0]` contains the page's records and the total matching record count:
```json
{
  "documentation": "Warehouses retrieved successfully.",
  "data": [[
    [{ "id": "665000000000000000000001", "name": "Central Warehouse" }],
    53
  ]],
  "success": true,
  "statusCode": 200
}
```

For request bodies, the preferred format is `{ "data": [{ ...fields... }], "pagination": { ... } }`. For example:
```json
{
  "data": [{ "login": "owner@example.com", "password": "<password>", "staySignedIn": false }],
  "pagination": {}
}
```
`pagination.pageNo` is zero-based and `pagination.itemsPerPage` sets the page size. Omitting `pagination` or sending `{}` returns the complete matching collection. Existing direct-object bodies and query-string pagination remain accepted for compatibility. List filters can be sent in the object inside `data`.

The older endpoint examples in sections 2–8 show the entity fields and may use the previous envelope for readability. The runtime response always uses the standard envelope shown above; there is no top-level `status` field.

---

## 2. Authentication Endpoints

Authentication uses explicit action routes. Login is `POST /api/auth/login`; `GET /api/auth/profile` returns the currently authenticated user.

### `POST /api/auth/register`
Registers a new restaurant owner account.

**Request Body:**
```json
{
  "name": "Noman Chef",
  "email": "noman@example.com",
  "password": "password123",
  "restaurantName": "RestoTap Gourmet Bistro"
}
```

**Response (`201 Created`):**
```json
{
  "status": "success",
  "message": "Account created successfully.",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "user": {
      "id": "MongoDB ObjectId string",
      "name": "Noman Chef",
      "email": "noman@example.com",
      "restaurantName": "RestoTap Gourmet Bistro",
      "role": "owner"
    }
  }
}
```

### `POST /api/auth/login`
Authenticates an existing user and returns a JWT bearer token.

**Request Body:**
```json
{
  "email": "noman@example.com",
  "password": "password123"
}
```

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsIn...",
    "user": {
      "id": "MongoDB ObjectId string",
      "name": "Noman Chef",
      "email": "noman@example.com",
      "restaurantName": "RestoTap Gourmet Bistro",
      "role": "owner"
    }
  }
}
```

### `GET /api/auth/profile`
Fetches the currently authenticated user's profile.
- **Header**: `Authorization: Bearer <token>`

**Response (`200 OK`):** `data[0][0]` contains `{ "user": { ...safe user fields... } }`.

---

## 3. Branch Management Endpoints

Both `/api/branch` and `/api/branches` aliases are supported.

### `GET /api/branch` or `GET /api/branch/all`
Fetches all branches.

For body-based filtering and pagination, use `POST /api/branches/search` (or `/api/branch/search`) with filters in the first object of `data` and an optional `pagination` object.

- **Query Parameters**:
  - `search` (optional): Filter branches by name, branch code, or location.
  - `getAll` (optional): `true` (default) to return all branches without pagination.
  - `page` & `limit` (optional): For standard pagination.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "branches": [
      {
        "id": "branch-001",
        "branchCode": "MAIN-01",
        "name": "Main Downtown Branch",
        "location": "Central Avenue, Downtown Plaza",
        "contact": "+92 300 1234567",
        "timing": { "open": "10:00 AM", "close": "11:30 PM" },
        "tax": { "cash": 5, "card": 5, "bank": 5 },
        "isActive": true
      }
    ]
  },
  "branches": [ ... ],
  "total": 1
}
```

### `GET /api/branch/:id`
Fetches a single branch by its ID.

### `POST /api/branch`
Creates a new branch.

**Request Body:**
```json
{
  "name": "Gulberg Express Branch",
  "branchCode": "GLB-03",          // Optional: auto-generated if omitted
  "location": "Main Boulevard, Gulberg III",
  "contact": "+92 321 9876543",
  "timing": {
    "open": "11:00 AM",
    "close": "01:00 AM"
  },
  "tax": {
    "cash": 5,
    "card": 5,
    "bank": 5
  }
}
```

### `PATCH /api/branch/:id` (or `PUT /api/branch/:id`)
Updates an existing branch's details.

### `DELETE /api/branch/:id`
Soft deletes a branch.

### `GET /api/branch/bulk/export`
Exports all active branches in CSV format.

---

## 4. Category Management Endpoints

Both `/api/category` and `/api/categories` aliases are supported.

### `GET /api/category`
Fetches all categories.

For body-based filtering and pagination, use `POST /api/categories/search` (or `/api/category/search`) with filters in the first object of `data` and an optional `pagination` object.

- **Query Parameters**:
  - `type` (optional): Filter by category type (`product` | `ingredient` | `general`).
  - `search` (optional): Filter by category name or description.
  - `getAll` (optional): `true` (default) to return all categories.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "categories": [
      {
        "id": "cat-prod-001",
        "name": "Main Course",
        "type": "product",
        "description": "Steaks, grills, burgers and gourmet mains",
        "image": "https://images.unsplash.com/photo-...",
        "isActive": true
      }
    ]
  },
  "categories": [ ... ],
  "total": 1
}
```

### `GET /api/category/:id`
Fetches a single category by its ID.

### `POST /api/category`
Creates a new category.

**Request Body:**
```json
{
  "name": "Beverages & Mocktails",
  "type": "product",
  "description": "Refreshing cold drinks, lemonades, and gourmet coffees",
  "image": "https://images.unsplash.com/photo-..."
}
```

### `PATCH /api/category/:id` (or `PUT /api/category/:id`)
Updates an existing category.

### `DELETE /api/category/:id`
Soft deletes a category.

### `GET /api/category/bulk/export`
Exports all categories in CSV format.

---

## 5. Ingredient Management Endpoints

Both `/api/ingredient` and `/api/ingredients` aliases are supported. These endpoints manage ingredient definitions; warehouse and kitchen stock tracking is documented in section 9.

### `GET /api/ingredient`
Fetches all ingredients.

For body-based filtering and pagination, use `POST /api/ingredients/search` (or `/api/ingredient/search`) with filters in the first object of `data` and an optional `pagination` object.

- **Query Parameters**:
  - `category` (optional): Filter by category ID or name.
  - `search` (optional): Filter by ingredient name.
  - `getAll` (optional): `true` (default).

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "ingredients": [
      {
        "id": "ing-001",
        "name": "Shredded Mozzarella Cheese",
        "unitType": "kg",
        "categoryId": "cat-ing-001",
        "category": {
          "id": "cat-ing-001",
          "name": "Dairy & Cheese",
          "type": "ingredient"
        },
        "costPrice": 1200,
        "isActive": true
      }
    ]
  },
  "ingredients": [ ... ],
  "total": 1
}
```

### `GET /api/ingredient/:id`
Fetches a single ingredient by ID.

### `POST /api/ingredient`
Creates a new ingredient.

**Request Body:**
```json
{
  "name": "Fresh Basil Leaves",
  "unitType": "g",
  "categoryId": "cat-ing-001",
  "costPrice": 350
}
```

### `PATCH /api/ingredient/:id` (or `PUT /api/ingredient/:id`)
Updates an ingredient's name, unit type, category, or cost price.

### `DELETE /api/ingredient/:id`
Soft deletes an ingredient.

### `GET /api/ingredient/bulk/export`
Exports all ingredients in CSV format.

---

## 6. Product Management Endpoints

Both `/api/product` and `/api/products` aliases are supported.

### `GET /api/product`
Fetches all active menu products with populated category, size variations (ingredients/sub-products), and add-ons.

For body-based filtering and pagination, use `POST /api/products/search` (or `/api/product/search`) with filters in the first object of `data` and an optional `pagination` object.

- **Query Parameters**:
  - `category` (optional): Filter by category ID or name.
  - `search` (optional): Filter by product name or description.
  - `isActive` (optional): Filter by active status (`true` | `false`, default: `true`).
  - `hasDeal` (optional): Filter deal products (`true` | `false`, default: `false`).
  - `sortBy` (optional): `createdAt` (default) | `name`.
  - `sortOrder` (optional): `desc` (default) | `asc`.
  - `getAll` (optional): `true` (default).
  - `page` & `limit` (optional): For standard pagination when `getAll` is not `true`.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "products": [
      {
        "id": "prod-001",
        "_id": "prod-001",
        "restaurantId": "rest-001",
        "name": "Grilled Chicken Alfredo Pasta",
        "description": "Creamy parmesan and mozzarella alfredo sauce with grilled chicken breast over fettuccine",
        "image": "https://images.unsplash.com/photo-1645112411341-6c4fd023714a?w=500&auto=format&fit=crop&q=60",
        "categoryId": "cat-prod-001",
        "category": {
          "id": "cat-prod-001",
          "_id": "cat-prod-001",
          "name": "Main Course",
          "type": "product"
        },
        "variations": [
          {
            "size": "regular",
            "price": 1150,
            "ingredients": [
              {
                "ingredientId": {
                  "_id": "ing-002",
                  "id": "ing-002",
                  "name": "Boneless Chicken Breast",
                  "unitType": "kg"
                },
                "refType": "Ingredient",
                "quantity": 0.2,
                "size": null
              }
            ]
          },
          {
            "size": "large",
            "price": 1550,
            "ingredients": [
              {
                "ingredientId": {
                  "_id": "ing-002",
                  "id": "ing-002",
                  "name": "Boneless Chicken Breast",
                  "unitType": "kg"
                },
                "refType": "Ingredient",
                "quantity": 0.35,
                "size": null
              }
            ]
          }
        ],
        "addOn": [
          {
            "itemId": {
              "_id": "ing-001",
              "id": "ing-001",
              "name": "Shredded Mozzarella Cheese",
              "unitType": "kg"
            },
            "refType": "Ingredient",
            "price": 180,
            "quantity": 1,
            "size": null
          }
        ],
        "hasDeal": false,
        "isActive": true
      }
    ]
  },
  "products": [ ... ],
  "total": 1
}
```

### `GET /api/product/deal`
Fetches all products with active deals (`hasDeal: true`).

Use `POST /api/products/deal/search` (or `/api/product/deal/search`) to send filters and pagination in the standard request payload.

- **Query Parameters**:
  - `search` (optional): Filter by product name.
  - `isActive` (optional): `true` (default) | `false`.

### `GET /api/product/:id`
Fetches a single product by its ID.

### `POST /api/product`
Creates a new menu product with size variations, recipe ingredients/sub-products, and add-ons.

- **Validation Rules**:
  - `name` is required and must be unique among active products (`409 Conflict` if duplicate).
  - `category` (or `categoryId`) is required and must reference an existing category.
  - `variations` must contain at least one variation with a non-empty `size` and non-negative `price`.
  - When `refType` is `"Product"` in either `variations[].ingredients` or `addOn`, `size` is required and must match a valid variation size on that referenced product.
  - `addOn[].quantity` must be at least `1`.

**Request Body:**
```json
{
  "name": "Classic Beef Burger",
  "category": "cat-prod-001",
  "description": "Juicy smashed beef patty with cheddar cheese and house sauce",
  "image": "https://images.unsplash.com/photo-...",
  "variations": [
    {
      "size": "single",
      "price": 950,
      "ingredients": [
        {
          "ingredientId": "ing-001",
          "refType": "Ingredient",
          "quantity": 0.08
        }
      ]
    },
    {
      "size": "double",
      "price": 1350,
      "ingredients": [
        {
          "ingredientId": "ing-001",
          "refType": "Ingredient",
          "quantity": 0.15
        }
      ]
    }
  ],
  "addOn": [
    {
      "itemId": "ing-001",
      "refType": "Ingredient",
      "price": 150,
      "quantity": 1
    }
  ]
}
```

### `PATCH /api/product/:id` (or `PUT /api/product/:id`)
Updates a product's name, description, image, category, variations, add-ons, deal info (`deal: null` removes a deal), or active status.

### `DELETE /api/product/:id`
Soft deletes a product (`isActive: false`). Returns `400 Bad Request` if any other active product references this product in its `addOn` or `variations[].ingredients`.

---

## 7. Dine-In Tables Endpoints

Both `/api/table` and `/api/tables` aliases are supported.

### `GET /api/table`
Fetches all dine-in tables with optional filtering and live statistics.

For body-based filtering and pagination, use `POST /api/tables/search` (or `/api/table/search`) with filters in the first object of `data` and an optional `pagination` object.

- **Query Parameters**:
  - `status`: `available` | `reserved` | `occupied` | `all`
  - `search`: Filter by table number, notes, or guest name
  - `sortBy`: `tableNumber` | `capacity` | `status`
  - `sortOrder`: `asc` | `desc`
  - `getAll`: `true` to return all records without pagination

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": [
    {
      "id": "table-001",
      "tableNumber": 1,
      "capacity": 2,
      "status": "available",
      "notes": "Window side, romantic couple table",
      "reservedBy": null,
      "reservationTime": null,
      "isActive": true
    }
  ],
  "stats": {
    "totalTables": 5,
    "availableCount": 3,
    "reservedCount": 1,
    "occupiedCount": 1,
    "totalCapacity": 24
  }
}
```

### `GET /api/table/:id`
Fetches a single table by its ID.

### `POST /api/table`
Creates a new Dine-in table.

**Request Body:**
```json
{
  "tableNumber": 6,
  "capacity": 4,
  "status": "available",
  "notes": "Garden view table"
}
```

### `PATCH /api/table/:id` (or `PUT /api/table/:id`)
Updates a table's status, capacity, guest reservation, or notes.

**Request Body (Changing status):**
```json
{
  "status": "occupied"
}
```

### `DELETE /api/table/:id`
Soft deletes a table.

### `POST /api/table/seed`
Adds any missing starter tables. Existing table records are left intact.

### `GET /api/table/bulk/export`
Exports tables in CSV format.

---

## 8. Frontend React Integration Examples

### Simple Tables Dashboard Component
```jsx
import { useState, useEffect } from "react";
import axios from "axios";

const API = "http://localhost:5000/api";

export function TablesDashboard() {
  const [tables, setTables] = useState([]);
  const [stats, setStats] = useState({});
  const [filterStatus, setFilterStatus] = useState("all");

  const loadTables = () => {
    const url = filterStatus === "all" ? `${API}/table` : `${API}/table?status=${filterStatus}`;
    axios.get(url).then((res) => {
      setTables(res.data.data || []);
      setStats(res.data.stats || {});
    });
  };

  useEffect(() => {
    loadTables();
  }, [filterStatus]);

  const updateStatus = async (tableId, newStatus) => {
    await axios.patch(`${API}/table/${tableId}`, { status: newStatus });
    loadTables();
  };

  return (
    <div className="p-6 bg-slate-900 min-h-screen text-white">
      <h1 className="text-2xl font-bold mb-4">Dine-in Tables</h1>

      {/* Live Statistics Cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <div className="bg-slate-800 p-4 rounded-xl">
          <p className="text-gray-400 text-sm">Total Tables</p>
          <p className="text-2xl font-bold">{stats.totalTables || 0}</p>
        </div>
        <div className="bg-emerald-950 p-4 rounded-xl border border-emerald-800">
          <p className="text-emerald-400 text-sm">Available</p>
          <p className="text-2xl font-bold text-emerald-400">{stats.availableCount || 0}</p>
        </div>
        <div className="bg-amber-950 p-4 rounded-xl border border-amber-800">
          <p className="text-amber-400 text-sm">Reserved</p>
          <p className="text-2xl font-bold text-amber-400">{stats.reservedCount || 0}</p>
        </div>
        <div className="bg-rose-950 p-4 rounded-xl border border-rose-800">
          <p className="text-rose-400 text-sm">Occupied</p>
          <p className="text-2xl font-bold text-rose-400">{stats.occupiedCount || 0}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6">
        {["all", "available", "reserved", "occupied"].map((s) => (
          <button
            key={s}
            onClick={() => setFilterStatus(s)}
            className={`px-4 py-2 rounded-lg text-sm font-medium capitalize ${
              filterStatus === s ? "bg-amber-500 text-black font-bold" : "bg-slate-800 text-gray-300"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {/* Tables Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {tables.map((t) => (
          <div key={t.id} className="bg-slate-800 p-4 rounded-xl border border-slate-700">
            <h3 className="font-bold text-lg">Table #{t.tableNumber}</h3>
            <p className="text-sm text-gray-400">Capacity: {t.capacity} Persons</p>
            <div className="mt-3 flex gap-2">
              {["available", "occupied", "reserved"].map((st) => (
                <button
                  key={st}
                  onClick={() => updateStatus(t.id, st)}
                  className={`text-xs px-2 py-1 rounded capitalize ${
                    t.status === st ? "bg-amber-500 text-black font-bold" : "bg-slate-700 text-gray-300"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
```

## 9. Warehouse, Purchase, Kitchen Stock & Transfer Endpoints

The warehouse API is available at both `/api/warehouses` and `/api/warehouse`. The plural path is canonical. A kitchen is represented by an existing active branch. Stock transfer endpoints use canonical plural `/api/stock-transfers`; `/api/stock-transfer` remains a compatibility alias.

All IDs are MongoDB ObjectId strings. Quantities use the ingredient's `unitType`. Dates should be sent as ISO 8601 strings; `expirationDate` can be `null` when a lot has no known expiry. Every successful response uses the standard envelope above; its `documentation` describes the operation, and the actual record/list is nested under `data`. Errors use `documentation`, `data: [[{ "errorCode": "..." }]]`, `success: false`, and `statusCode`.

The per-endpoint response examples below describe the returned entity fields. The wire response always uses the standard envelope from section 1: one object is at `data[0][0]`, a complete list is at `data[0][0]`, and a paginated list is at `data[0][0]` with its total count at `data[0][1]`. Request bodies can use the nested `{ "data": [{ ... }], "pagination": { "pageNo": 0, "itemsPerPage": 20 } }` format documented in section 1.

Where an older endpoint sample still shows the previous `status`/`message` wrapper, treat only its entity fields as the response example. The actual wire envelope is always the `documentation`/`data`/`success`/`statusCode` format above.

### `GET /api/warehouses`
Lists warehouses. Use `POST /api/warehouses/search` to send the same filters in `data[0]` and pagination in the request body. Search matches name, code, location, or contact; `isActive=true|false` filters status (defaults to active); `sortBy=name|warehouseCode|location|createdAt|updatedAt`; `sortOrder=asc|desc`. Without pagination, all matching records are returned.

**Response (`200 OK`, shortened):**
```json
{
  "status": "success",
  "data": [{
    "id": "665000000000000000000001",
    "_id": "665000000000000000000001",
    "name": "Central Warehouse",
    "warehouseCode": "WH-CENTRAL",
    "contact": "+92 300 1234567",
    "location": "Lahore",
    "isActive": true
  }],
  "warehouses": [{
    "id": "665000000000000000000001",
    "_id": "665000000000000000000001",
    "name": "Central Warehouse",
    "warehouseCode": "WH-CENTRAL",
    "contact": "+92 300 1234567",
    "location": "Lahore",
    "isActive": true
  }]
}
```
When paginated, `pagination` contains `currentPage`, `totalPages`, `totalItems`, `itemsPerPage`, `hasPreviousPage`, and `hasNextPage`.

### `POST /api/warehouses`
Creates a warehouse. `warehouseCode` must be unique among active warehouses.

**Request:**
```json
{
  "name": "Central Warehouse",
  "warehouseCode": "WH-CENTRAL",
  "location": "Lahore",
  "contact": "+92 300 1234567"
}
```

**Response (`201 Created`):**
```json
{
  "status": "success",
  "message": "Warehouse 'Central Warehouse' created successfully.",
  "data": {
    "warehouse": {
      "id": "665000000000000000000001",
      "_id": "665000000000000000000001",
      "name": "Central Warehouse",
      "warehouseCode": "WH-CENTRAL",
      "location": "Lahore",
      "contact": "+92 300 1234567",
      "isActive": true
    }
  }
}
```

### `GET /api/warehouses/:id`
Returns one active warehouse. Response data is `{ "warehouse": { ... } }` using the warehouse shape above.

### `PATCH /api/warehouses/:id` (or `PUT`)
Updates any supplied warehouse fields: `name`, `warehouseCode`, `location`, and `contact`. The code is trimmed and uppercased. Example request: `{ "contact": "+92 321 5550101", "location": "Gulberg, Lahore" }`. Response data is `{ "warehouse": { ...updated warehouse... } }`.

### `DELETE /api/warehouses/:id`
Soft-deactivates the warehouse (`isActive` becomes `false`). It returns `{ "status": "success", "message": "...", "data": { "id": "...", "isActive": false } }`. The request returns `409 Conflict` while any positive stock or pending kitchen request remains. Transfer or remove stock and resolve pending requests first.

### `GET /api/warehouses/:warehouseId/ingredients`
Lists every active ingredient and its stock in the warehouse, including ingredients with zero stock, plus an inactive ingredient if it still has a warehouse inventory record. Optional query parameter: `search` filters ingredient names.

Use `POST /api/warehouses/:warehouseId/ingredients/search` for body-based filters/pagination.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "warehouseId": "665000000000000000000001",
    "ingredients": [
      {
        "ingredient": { "id": "665000000000000000000010", "name": "Flour", "unitType": "kg", "isActive": true },
        "totalStock": 20,
        "lots": [
          {
            "id": "665000000000000000000020",
            "quantity": 12,
            "pricePerUnit": 240,
            "expirationDate": "2027-04-30T00:00:00.000Z",
            "receivedAt": "2026-12-01T09:00:00.000Z",
            "purchase": "665000000000000000000030"
          },
          {
            "id": "665000000000000000000021",
            "quantity": 8,
            "pricePerUnit": 250,
            "expirationDate": null,
            "receivedAt": "2026-12-15T09:00:00.000Z",
            "purchase": "665000000000000000000031"
          }
        ]
      }
    ],
    "total": 1
  },
  "ingredients": [{ "ingredient": { "id": "665000000000000000000010", "name": "Flour", "unitType": "kg" }, "totalStock": 20, "lots": [] }],
  "total": 1
}
```
`totalStock` is the sum of the lot quantities. Empty lots are omitted for an ingredient with no warehouse stock.

### `POST /api/warehouses/:warehouseId/purchases`
Records a simple vendor purchase and creates a stock lot. `totalPrice` is calculated by the server as `quantity * pricePerUnit`.

**Request:**
```json
{
  "vendorName": "Fresh Foods Supply",
  "ingredientId": "665000000000000000000010",
  "quantity": 25,
  "pricePerUnit": 240,
  "expirationDate": "2027-04-30T00:00:00.000Z",
  "notes": "Invoice FF-104"
}
```

**Response (`201 Created`):**
```json
{
  "status": "success",
  "message": "Purchase recorded and warehouse stock updated.",
  "data": {
    "purchase": {
      "id": "665000000000000000000030",
      "_id": "665000000000000000000030",
      "warehouse": "665000000000000000000001",
      "ingredient": "665000000000000000000010",
      "vendorName": "Fresh Foods Supply",
      "quantity": 25,
      "pricePerUnit": 240,
      "totalPrice": 6000,
      "expirationDate": "2027-04-30T00:00:00.000Z",
      "notes": "Invoice FF-104",
      "purchasedAt": "2026-12-24T10:00:00.000Z"
    },
    "totalStock": 45
  }
}
```

### `GET /api/warehouses/:warehouseId/purchases`
Lists purchase history newest first. Filters are `ingredientId` and `search` (vendor name). Use `POST /api/warehouses/:warehouseId/purchases/search` for body-based filters/pagination. Results contain the purchase fields above with `ingredient` populated as `{ "id", "name", "unitType" }`.

### `POST /api/warehouses/:warehouseId/stock/remove`
Manually removes stock for damage, expiry, or another reason. If `lotId` is supplied, only that lot is used. Otherwise, the oldest received lots are consumed first. `notes` is optional.

**Request:**
```json
{
  "ingredientId": "665000000000000000000010",
  "quantity": 2,
  "reason": "DAMAGED",
  "notes": "Bag torn during delivery"
}
```

**Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "Warehouse stock removed.",
  "data": {
    "warehouseId": "665000000000000000000001",
    "ingredientId": "665000000000000000000010",
    "quantityRemoved": 2,
    "reason": "DAMAGED",
    "notes": "Bag torn during delivery",
    "totalStock": 43
  }
}
```
`reason` accepts `DAMAGED`, `EXPIRED`, or `OTHER`. Insufficient stock returns `400`; no negative stock is allowed.

### `GET /api/stock-transfers` or `POST /api/stock-transfers/search`
Lists transfers newest first. Optional filters: `warehouseId`, `branchId`, `status` (`PENDING`, `PROCESSING`, `COMPLETED`, `REJECTED`), and `type` (`DIRECT_PUSH`, `KITCHEN_REQUEST`), plus `getAll`, `page`, and `limit`. Each result contains populated `warehouse` and `branch` summaries and `items` with `ingredientId`, populated `ingredient`, and `quantity`. Paginated calls include standard `pagination` metadata.

### `GET /api/stock-transfers/:id`
Returns one transfer in `data.transfer`, with the same shape as a list item.

### `POST /api/stock-transfers/push`
Immediately sends stock from a warehouse to a branch kitchen. All item quantities must be positive, each ingredient may appear once, and all ingredients/locations must be active. Warehouse lots are consumed FIFO by oldest `receivedAt` time.

**Request:**
```json
{
  "warehouseId": "665000000000000000000001",
  "branchId": "665000000000000000000002",
  "items": [
    { "ingredientId": "665000000000000000000010", "quantity": 4 },
    { "ingredientId": "665000000000000000000011", "quantity": 1.5 }
  ],
  "notes": "Morning kitchen replenishment"
}
```

**Response (`201 Created`):**
```json
{
  "status": "success",
  "message": "Stock sent to kitchen and transfer completed.",
  "data": {
    "transfer": {
      "id": "665000000000000000000040",
      "type": "DIRECT_PUSH",
      "status": "COMPLETED",
      "warehouseId": "665000000000000000000001",
      "warehouse": { "id": "665000000000000000000001", "name": "Central Warehouse", "warehouseCode": "WH-CENTRAL" },
      "branchId": "665000000000000000000002",
      "branch": { "id": "665000000000000000000002", "name": "Main Branch", "branchCode": "MAIN-01" },
      "items": [
        { "ingredientId": "665000000000000000000010", "ingredient": { "id": "665000000000000000000010", "name": "Flour", "unitType": "kg" }, "quantity": 4 }
      ],
      "notes": "Morning kitchen replenishment",
      "fulfilledAt": "2026-12-24T10:00:00.000Z"
    }
  }
}
```

### `POST /api/stock-transfers/request`
Creates a kitchen request with `status: "PENDING"`. It does not change stock until fulfilled. Request body is the same as `/push` (`warehouseId`, `branchId`, `items`, optional `notes`). Response is `201 Created` with `{ "status": "success", "message": "Kitchen stock request submitted.", "data": { "transfer": { ... } } }`; the returned transfer status is `PENDING`.

### `PATCH /api/stock-transfers/:id/fulfill`
Fulfills a pending kitchen request. No request body is needed; the original requested items are moved from warehouse FIFO lots into the branch kitchen.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "Stock request fulfilled and kitchen stock updated.",
  "data": { "transfer": { "id": "665000000000000000000041", "type": "KITCHEN_REQUEST", "status": "COMPLETED", "fulfilledAt": "2026-12-24T10:00:00.000Z", "items": [{ "ingredientId": "665000000000000000000010", "quantity": 4 }] } }
}
```
If stock is insufficient, the endpoint returns `400` and the request remains pending. A transfer that is no longer pending returns `409 Conflict`.

### `PATCH /api/stock-transfers/:id/reject`
Rejects a pending request. Body: `{ "rejectionReason": "Not enough stock available" }`. Response is `200 OK` with `{ "status": "success", "message": "Stock request rejected.", "data": { "transfer": { ...status: "REJECTED", rejectionReason, rejectedAt... } } }`. Only pending transfers may be rejected (`409` otherwise).

### `GET /api/kitchen/:branchId/stock`
Returns all active ingredients for the branch, including zero stock, plus an inactive ingredient if it still has a kitchen inventory record. Optional query parameters: `search` filters ingredient name; `lowStock=true` returns only rows where `totalStock <= reorderLevel`.

Use `POST /api/kitchen/:branchId/stock/search` for body-based filters/pagination.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "data": {
    "branch": { "id": "665000000000000000000002", "name": "Main Branch", "branchCode": "MAIN-01" },
    "items": [
      { "ingredient": { "id": "665000000000000000000010", "name": "Flour", "unitType": "kg" }, "totalStock": 3, "reorderLevel": 5, "isLowStock": true }
    ],
    "total": 1
  }
}
```

### `GET /api/kitchen/:branchId/alerts`
Returns only branch ingredients where `totalStock <= reorderLevel`. Optional `search` filters ingredient name. Response shape is `{ "status": "success", "data": { "branch": { ... }, "alerts": [ ...stock rows... ], "total": 1 } }`.

Use `POST /api/kitchen/:branchId/alerts/search` for body-based search filters.

### `PATCH /api/kitchen/:branchId/stock/:ingredientId/reorder-level`
Sets the branch-specific threshold used by low-stock alerts. Body: `{ "reorderLevel": 5 }` (non-negative number). The endpoint creates a zero-quantity kitchen stock record if one does not yet exist.

**Response (`200 OK`):**
```json
{
  "status": "success",
  "message": "Kitchen reorder level updated.",
  "data": {
    "branchId": "665000000000000000000002",
    "ingredient": { "id": "665000000000000000000010", "name": "Flour", "unitType": "kg" },
    "totalStock": 3,
    "reorderLevel": 5
  }
}
```

### Transfer and stock rules
- Direct push finishes as `COMPLETED`; kitchen requests start `PENDING` and can be fulfilled or rejected only once. `PROCESSING` is a brief server-side claim state during a fulfillment.
- Warehouse deductions use FIFO based on lot receipt time. A lot can be targeted directly for manual removal by supplying `lotId`.
- Purchase totals are calculated by the API. No accounting, payable, or cost classification records are created.
- The endpoints use the same access model as the current mini server; full warehouse/branch role-based permissions are outside this feature.
- Stock updates use guarded non-negative deductions and compensating updates for failed moves. They do not provide a durable cross-collection MongoDB transaction or request idempotency key.
