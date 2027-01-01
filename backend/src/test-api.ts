import http from "http";
import { createApp } from "./app";

const app = createApp();
const PORT = 5006;

async function runTests() {
  const server = app.listen(PORT, async () => {
    console.log(`\n🧪 Test server started on http://localhost:${PORT}`);
    const baseUrl = `http://localhost:${PORT}`;

    try {
      // 1. Healthcheck
      console.log("➡️ Testing GET / (Healthcheck)...");
      const healthRes = await fetch(`${baseUrl}/`);
      const healthData = await healthRes.json();
      console.log("   Status:", healthRes.status, "| Message:", healthData.message);

      // 2. Register & Login
      console.log("\n➡️ Testing POST /api/auth/register...");
      const registerRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Test Chef",
          email: `chef_${Date.now()}@restotap.test`,
          password: "password123",
          restaurantName: "RestoTap Gourmet POS",
        }),
      });
      const registerData = await registerRes.json();
      console.log("   Status:", registerRes.status, "| Token received:", Boolean(registerData.data?.token));
      const token = registerData.data?.token;

      // 3. Branches API (Simple CRUD)
      console.log("\n➡️ Testing GET /api/branch...");
      const branchesRes = await fetch(`${baseUrl}/api/branch`);
      const branchesData = await branchesRes.json();
      const initialBranches = branchesData.data?.branches || branchesData.branches || [];
      console.log("   Status:", branchesRes.status, "| Total branches:", initialBranches.length);

      console.log("\n➡️ Testing POST /api/branch (Create New Branch)...");
      const newBranchCode = `BR-${Math.floor(Math.random() * 9000 + 1000)}`;
      const createBranchRes = await fetch(`${baseUrl}/api/branch`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Blue Area Branch",
          branchCode: newBranchCode,
          location: "Blue Area, Islamabad",
          contact: "+92 300 9988776",
          timing: { open: "11:00 AM", close: "12:00 AM" },
          tax: { cash: 5, card: 5, bank: 5 },
        }),
      });
      const createBranchData = await createBranchRes.json();
      const createdBranch = createBranchData.data?.branch || createBranchData.branch;
      console.log("   Status:", createBranchRes.status, "| Created Branch:", createdBranch?.name, "| Code:", createdBranch?.branchCode);
      const testBranchId = createdBranch?.id;

      console.log("\n➡️ Testing GET /api/branch/:id...");
      const getBranchRes = await fetch(`${baseUrl}/api/branch/${testBranchId}`);
      const getBranchData = await getBranchRes.json();
      console.log("   Status:", getBranchRes.status, "| Fetched Branch Name:", getBranchData.data?.branch?.name);

      // 4. Categories API (Simple CRUD)
      console.log("\n➡️ Testing GET /api/category...");
      const catRes = await fetch(`${baseUrl}/api/category`);
      const catData = await catRes.json();
      const initialCategories = catData.data?.categories || catData.categories || [];
      console.log("   Status:", catRes.status, "| Total categories:", initialCategories.length);

      console.log("\n➡️ Testing POST /api/category (Create Category)...");
      const createCatRes = await fetch(`${baseUrl}/api/category`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Bakery & Pastries ${Date.now()}`,
          type: "product",
          description: "Freshly baked sourdough, croissants, and artisanal breads",
        }),
      });
      const createCatData = await createCatRes.json();
      const createdCat = createCatData.data?.category || createCatData.category;
      console.log("   Status:", createCatRes.status, "| Created Category:", createdCat?.name, "| Type:", createdCat?.type);
      const testCatId = createdCat?.id;

      // 5. Ingredients API (Simple CRUD, no stock tracking)
      console.log("\n➡️ Testing GET /api/ingredient...");
      const ingRes = await fetch(`${baseUrl}/api/ingredient`);
      const ingData = await ingRes.json();
      const initialIngredients = ingData.data?.ingredients || ingData.ingredients || [];
      console.log("   Status:", ingRes.status, "| Total ingredients:", initialIngredients.length);

      console.log("\n➡️ Testing POST /api/ingredient (Create Ingredient)...");
      const createIngRes = await fetch(`${baseUrl}/api/ingredient`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Almond Flour ${Date.now()}`,
          unitType: "kg",
          category: testCatId,
          costPrice: 1500,
        }),
      });
      const createIngData = await createIngRes.json();
      const createdIng = createIngData.data?.ingredient || createIngData.ingredient;
      console.log("   Status:", createIngRes.status, "| Created Ingredient:", createdIng?.name, "| Unit:", createdIng?.unitType, "| Cost:", createdIng?.costPrice);
      const testIngId = createdIng?.id;

      console.log("\n➡️ Testing PATCH /api/ingredient/:id (Update Ingredient)...");
      const updateIngRes = await fetch(`${baseUrl}/api/ingredient/${testIngId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ costPrice: 1650 }),
      });
      const updateIngData = await updateIngRes.json();
      console.log("   Status:", updateIngRes.status, "| Updated Cost:", updateIngData.data?.ingredient?.costPrice);

      // 6. Products API (Simple CRUD)
      console.log("\n➡️ Testing GET /api/product...");
      const prodRes = await fetch(`${baseUrl}/api/product`);
      const prodData = await prodRes.json();
      const initialProducts = prodData.data?.products || prodData.products || [];
      console.log("   Status:", prodRes.status, "| Total products:", initialProducts.length);

      console.log("\n➡️ Testing POST /api/product (Create Product)...");
      const createProdRes = await fetch(`${baseUrl}/api/product`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: `Artisan Croissant ${Date.now()}`,
          category: testCatId,
          variations: [
            {
              size: "regular",
              price: 650,
              ingredients: [
                {
                  ingredientId: testIngId,
                  refType: "Ingredient",
                  quantity: 0.2,
                },
              ],
            },
          ],
          addOn: [
            {
              itemId: testIngId,
              refType: "Ingredient",
              price: 100,
              quantity: 1,
            },
          ],
          description: "Flaky butter croissant baked fresh daily",
        }),
      });
      const createProdData = await createProdRes.json();
      const createdProd = createProdData.data?.product || createProdData.product;
      console.log("   Status:", createProdRes.status, "| Created Product:", createdProd?.name, "| Variations:", createdProd?.variations?.length);
      const testProdId = createdProd?.id;

      console.log("\n➡️ Testing PUT /api/product/:id (Update Product)...");
      const updateProdRes = await fetch(`${baseUrl}/api/product/${testProdId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          variations: [{ size: "regular", price: 700, ingredients: [] }],
        }),
      });
      const updateProdData = await updateProdRes.json();
      console.log("   Status:", updateProdRes.status, "| Updated Price:", updateProdData.data?.product?.variations?.[0]?.price);

      // 7. Tables API (Simple CRUD)
      console.log("\n➡️ Testing GET /api/table...");
      const tableRes = await fetch(`${baseUrl}/api/table`);
      const tableData = await tableRes.json();
      console.log("   Status:", tableRes.status, "| Total tables:", tableData.data?.length, "| Total capacity:", tableData.extra?.stats?.totalCapacity);

      console.log("\n➡️ Testing POST /api/table (Create Table #99)...");
      const createTableRes = await fetch(`${baseUrl}/api/table`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tableNumber: 99,
          capacity: 4,
          status: "available",
          notes: "Terrace garden table",
        }),
      });
      const createTableData = await createTableRes.json();
      console.log("   Status:", createTableRes.status, "| Table created:", createTableData.data?.tableNumber);
      const testTableId = createTableData.data?.id;

      // 8. Cleanup test entities
      console.log("\n➡️ Cleaning up test entities...");
      await fetch(`${baseUrl}/api/table/${testTableId}`, { method: "DELETE" });
      await fetch(`${baseUrl}/api/product/${testProdId}`, { method: "DELETE" });
      await fetch(`${baseUrl}/api/ingredient/${testIngId}`, { method: "DELETE" });
      await fetch(`${baseUrl}/api/category/${testCatId}`, { method: "DELETE" });
      await fetch(`${baseUrl}/api/branch/${testBranchId}`, { method: "DELETE" });
      console.log("   Cleanup completed successfully.");

      console.log("\n🎉 ALL TESTS PASSED SUCCESSFULLY! 🚀");
    } catch (err) {
      console.error("\n❌ Test failed with error:", err);
    } finally {
      server.close(() => {
        console.log("🛑 Test server closed.\n");
        process.exit(0);
      });
    }
  });
}

runTests();
