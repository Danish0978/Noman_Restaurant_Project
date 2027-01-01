import "dotenv/config";
import { connectDatabase, disconnectDatabase } from "./config/database";
import { createApp } from "./app";

const PORT = Number(process.env.PORT) || 5000;

async function startServer(): Promise<void> {
  await connectDatabase();
  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`\n======================================================`);
    console.log(`🚀 RestoTap POS Server running on http://localhost:${PORT}`);
    console.log(`📚 Health & Endpoints: http://localhost:${PORT}/`);
    console.log(`🍽️  Dine-In Tables:    http://localhost:${PORT}/api/table`);
    console.log(`🏢 Branches:           http://localhost:${PORT}/api/branch`);
    console.log(`🏷️  Categories:         http://localhost:${PORT}/api/category`);
    console.log(`🧂 Ingredients:        http://localhost:${PORT}/api/ingredient`);
    console.log(`🔐 Authentication:     http://localhost:${PORT}/api/auth/login`);
    console.log(`======================================================\n`);
  });

  const shutdown = () => {
    server.close(() => {
      void disconnectDatabase().finally(() => process.exit(0));
    });
  };
  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

void startServer().catch((error: unknown) => {
  console.error("Could not start the server:", error);
  process.exitCode = 1;
});
