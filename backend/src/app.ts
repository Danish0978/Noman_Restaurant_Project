import express, { Application, Request, Response, NextFunction } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import authRoutes from "./routes/authRoutes";
import tableRoutes from "./routes/tableRoutes";
import branchRoutes from "./routes/branchRoutes";
import categoryRoutes from "./routes/categoryRoutes";
import ingredientRoutes from "./routes/ingredientRoutes";
import productRoutes from "./routes/productRoutes";
import warehouseRoutes from "./routes/warehouseRoutes";
import kitchenRoutes from "./routes/kitchenRoutes";
import stockTransferRoutes from "./routes/stockTransferRoutes";
import { handleControllerError, sendError } from "./utils/controller";

export const createApp = (): Application => {
  const app: Application = express();

  // Allow origins for React Vite (5173, 5174), Create React App (3000), Next.js (3000, 3001)
  const allowedOrigins = (process.env.ALLOWED_ORIGINS || "http://localhost:5173,http://localhost:3000,http://localhost:5174,http://localhost:4173")
    .split(",")
    .map((o) => o.trim());

  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps, curl, postman) or matching origins
        if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
          return callback(null, true);
        }
        return callback(null, true); // Dev-friendly: permit all origins in local dev
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Requested-With",
        "x-auth-token",
        "token",
      ],
    })
  );

  app.use(cookieParser());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  // Accept the backend-standard request envelope: { data: [{ ... }], pagination: {...} }.
  // Direct object bodies remain accepted for existing clients.
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const body = req.body;
    if (body && typeof body === "object" && !Array.isArray(body) && Object.prototype.hasOwnProperty.call(body, "data")) {
      (req as Request & { pagination?: Record<string, unknown> }).pagination = body.pagination;
      const nestedData = body.data;
      req.body = Array.isArray(nestedData) ? (nestedData[0] ?? {}) : (nestedData ?? {});
    }
    next();
  });
  app.use(morgan("dev"));

  // Health check & Documentation Index
  app.get("/", (_req: Request, res: Response) => {
    res.status(200).json({
      documentation: "RestoTap POS Mini Server is running smoothly!",
      data: [[{
        version: "2.1.0",
        endpoints: {
        auth: {
          register: "POST /api/auth/register",
          login: "POST /api/auth/login",
          profile: "GET /api/auth/profile",
          logout: "POST /api/auth/logout",
        },
        branches: {
          list: "GET /api/branches (supports ?search=downtown)",
          getById: "GET /api/branches/:id",
          create: "POST /api/branches (fields: name, location, contact, branchCode, timing, tax)",
          update: "PATCH /api/branches/:id or PUT /api/branches/:id",
          delete: "DELETE /api/branches/:id",
        },
        categories: {
          list: "GET /api/categories (supports ?type=product|ingredient&search=...&getAll=true)",
          getById: "GET /api/categories/:id",
          create: "POST /api/categories (fields: name, type, description, image)",
          update: "PATCH /api/categories/:id",
          delete: "DELETE /api/categories/:id",
        },
        ingredients: {
          list: "GET /api/ingredients (supports ?category=...&search=...&getAll=true)",
          getById: "GET /api/ingredients/:id",
          create: "POST /api/ingredients (fields: name, unitType, category, costPrice)",
          update: "PATCH /api/ingredients/:id",
          delete: "DELETE /api/ingredients/:id",
        },
        warehouses: {
          list: "GET /api/warehouses or POST /api/warehouses/search (supports body filters/pagination)",
          getById: "GET /api/warehouses/:id",
          create: "POST /api/warehouses (fields: name, warehouseCode, location, contact)",
          update: "PATCH /api/warehouses/:id",
          delete: "DELETE /api/warehouses/:id (soft delete; blocked while stock or pending requests remain)",
          ingredients: "GET /api/warehouses/:warehouseId/ingredients",
          purchases: "GET /api/warehouses/:warehouseId/purchases or POST /api/warehouses/:warehouseId/purchases/search",
          addPurchase: "POST /api/warehouses/:warehouseId/purchases",
          removeStock: "POST /api/warehouses/:warehouseId/stock/remove",
        },
        stockTransfers: {
          list: "GET /api/stock-transfers or POST /api/stock-transfers/search (supports warehouseId, branchId, status, type)",
          directPush: "POST /api/stock-transfers/push",
          kitchenRequest: "POST /api/stock-transfers/request",
          fulfill: "PATCH /api/stock-transfers/:id/fulfill",
          reject: "PATCH /api/stock-transfers/:id/reject",
        },
        kitchen: {
          stock: "GET /api/kitchen/:branchId/stock or POST /api/kitchen/:branchId/stock/search",
          alerts: "GET /api/kitchen/:branchId/alerts or POST /api/kitchen/:branchId/alerts/search",
          reorderLevel: "PATCH /api/kitchen/:branchId/stock/:ingredientId/reorder-level",
        },
        products: {
          list: "GET /api/products (supports ?category=...&search=...&isActive=true|false&getAll=true)",
          listDeals: "GET /api/products/deal or POST /api/products/deal/search",
          getById: "GET /api/products/:id",
          create: "POST /api/products (fields: name, category, variations, addOn, deal, image)",
          update: "PATCH /api/products/:id",
          delete: "DELETE /api/products/:id",
        },
        tables: {
          list: "GET /api/tables (supports ?status=available|reserved|occupied&search=1&sortBy=capacity)",
          getById: "GET /api/tables/:id",
          create: "POST /api/tables (fields: tableNumber, capacity, status, image, notes)",
          update: "PATCH /api/tables/:id",
          delete: "DELETE /api/tables/:id",
          seedMissing: "POST /api/tables/seed",
        },
        },
      }]],
      success: true,
      statusCode: 200,
    });
  });

  // Plural collection routes are canonical; singular aliases remain for existing clients.
  app.use("/api/auth", authRoutes);

  app.use("/api/branches", branchRoutes);
  app.use("/api/branch", branchRoutes);

  app.use("/api/categories", categoryRoutes);
  app.use("/api/category", categoryRoutes);

  app.use("/api/ingredients", ingredientRoutes);
  app.use("/api/ingredient", ingredientRoutes);

  app.use("/api/warehouses", warehouseRoutes);
  app.use("/api/warehouse", warehouseRoutes);
  app.use("/api/kitchen", kitchenRoutes);
  app.use("/api/stock-transfers", stockTransferRoutes);
  app.use("/api/stock-transfer", stockTransferRoutes);

  app.use("/api/products", productRoutes);
  app.use("/api/product", productRoutes);

  app.use("/api/tables", tableRoutes);
  app.use("/api/table", tableRoutes);

  // 404 Handler
  app.use((req: Request, res: Response) => {
    sendError(res, `Cannot ${req.method} ${req.originalUrl}. Route not found.`, 404);
  });

  // Global Error Handler
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) =>
    handleControllerError(err, req, res, next)
  );

  return app;
};
