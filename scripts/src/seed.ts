import "dotenv/config";
import bcrypt from "bcryptjs";
import { db, tenantsTable, usersTable, customersTable, ordersTable, staffTable, inventoryItemsTable, productionStagesTable, activityLogTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const DEMO_EMAIL = "demo@stitchflow.app";
const DEMO_PASSWORD = "Demo1234";

async function seed() {
  console.log("🌱 Starting seed...");

  // Check if demo tenant already exists
  const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.email, DEMO_EMAIL) });
  if (existing) {
    console.log("✅ Demo user already exists. Skipping seed.");
    console.log(`\n📧 Email:    ${DEMO_EMAIL}`);
    console.log(`🔑 Password: ${DEMO_PASSWORD}`);
    process.exit(0);
  }

  // Create tenant
  const [tenant] = await db.insert(tenantsTable).values({ name: "Priya's Boutique", phone: "+91 98765 43210", email: DEMO_EMAIL }).returning();
  console.log(`✅ Tenant created: ${tenant.name} (id=${tenant.id})`);

  // Create demo user
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const [user] = await db.insert(usersTable).values({ tenantId: tenant.id, name: "Priya Sharma", email: DEMO_EMAIL, passwordHash, role: "owner" }).returning();
  console.log(`✅ User created: ${user.name} (${user.email})`);

  // Create staff
  const staffData = [
    { name: "Ravi Kumar", role: "master tailor", phone: "+91 90001 11111" },
    { name: "Sita Devi", role: "embroidery", phone: "+91 90002 22222" },
    { name: "Mohan Das", role: "cutter", phone: "+91 90003 33333" },
  ];
  const staffList = await db.insert(staffTable).values(staffData.map(s => ({ ...s, tenantId: tenant.id }))).returning();
  console.log(`✅ ${staffList.length} staff members created`);

  // Create customers
  const customerData = [
    { name: "Ananya Reddy", phone: "+91 98100 11111", whatsapp: "+91 98100 11111", email: "ananya@example.com", address: "12 MG Road, Bangalore" },
    { name: "Deepika Singh", phone: "+91 98200 22222", whatsapp: "+91 98200 22222", email: "deepika@example.com", address: "34 Park Street, Mumbai" },
    { name: "Kavitha Nair", phone: "+91 98300 33333", notes: "Prefers cotton fabric" },
    { name: "Meena Pillai", phone: "+91 98400 44444", email: "meena@example.com" },
    { name: "Sunita Joshi", phone: "+91 98500 55555", address: "56 Civil Lines, Delhi" },
  ];
  const customers = await db.insert(customersTable).values(customerData.map(c => ({ ...c, tenantId: tenant.id }))).returning();
  console.log(`✅ ${customers.length} customers created`);

  const today = new Date();
  const daysFrom = (d: number) => new Date(today.getTime() + d * 86400000).toISOString().slice(0, 10);

  // Create orders
  const orderData = [
    { customerId: customers[0]!.id, garmentType: "Saree Blouse", status: "received", priority: "normal", totalAmount: 2500, advanceAmount: 1000, promisedDeliveryDate: daysFrom(7), assignedStaffId: staffList[0]!.id },
    { customerId: customers[1]!.id, garmentType: "Salwar Kameez", status: "stitching", priority: "high", totalAmount: 3800, advanceAmount: 2000, promisedDeliveryDate: daysFrom(3), assignedStaffId: staffList[0]!.id },
    { customerId: customers[2]!.id, garmentType: "Lehenga", status: "cutting", priority: "urgent", totalAmount: 8500, advanceAmount: 5000, promisedDeliveryDate: daysFrom(5), assignedStaffId: staffList[2]!.id },
    { customerId: customers[3]!.id, garmentType: "Kurta", status: "finishing", priority: "normal", totalAmount: 1200, advanceAmount: 600, promisedDeliveryDate: daysFrom(2), assignedStaffId: staffList[1]!.id },
    { customerId: customers[4]!.id, garmentType: "Anarkali", status: "ready", priority: "high", totalAmount: 4200, advanceAmount: 4200, promisedDeliveryDate: daysFrom(0) },
    { customerId: customers[0]!.id, garmentType: "Blouse", status: "delivered", priority: "normal", totalAmount: 1800, advanceAmount: 1800, promisedDeliveryDate: daysFrom(-5), actualCompletionDate: daysFrom(-2) },
  ];

  const DEFAULT_STAGES = ["Cutting", "Stitching", "Finishing", "Quality Check"];
  const STATUS_STAGE_IDX: Record<string, number> = { received: -1, cutting: 0, stitching: 1, finishing: 2, "quality-check": 3, ready: 3, delivered: 3 };

  for (let i = 0; i < orderData.length; i++) {
    const od = orderData[i]!;
    const year = today.getFullYear();
    const orderNumber = `SF-${year}-${String(i + 1).padStart(4, "0")}`;
    const [order] = await db.insert(ordersTable).values({ tenantId: tenant.id, orderNumber, ...od }).returning();

    const doneIdx = STATUS_STAGE_IDX[od.status] ?? -1;
    await db.insert(productionStagesTable).values(
      DEFAULT_STAGES.map((stageName, idx) => ({
        orderId: order.id,
        stageName,
        status: idx < doneIdx ? "completed" : idx === doneIdx ? "in-progress" : "pending",
        actualStartDate: idx <= doneIdx ? daysFrom(-4 + idx) : null,
        actualEndDate: idx < doneIdx ? daysFrom(-4 + idx + 1) : null,
      })),
    );

    const customer = customers.find(c => c.id === od.customerId);
    await db.insert(activityLogTable).values({ tenantId: tenant.id, type: "order_created", description: `Order ${orderNumber} created for ${customer?.name}`, entityId: order.id, entityType: "order", customerName: customer?.name ?? null });
  }
  console.log(`✅ ${orderData.length} orders created`);

  // Create inventory items
  const inventoryData = [
    { name: "Cotton Fabric", type: "fabric", unit: "meters", quantity: 45, reorderLevel: 20, costPerUnit: 120, supplier: "Rajesh Textiles" },
    { name: "Silk Fabric", type: "fabric", unit: "meters", quantity: 12, reorderLevel: 15, costPerUnit: 450, supplier: "Silk India" },
    { name: "Polyester Lining", type: "fabric", unit: "meters", quantity: 8, reorderLevel: 10, costPerUnit: 80, supplier: "Rajesh Textiles" },
    { name: "Thread (White)", type: "thread", unit: "spools", quantity: 25, reorderLevel: 10, costPerUnit: 35 },
    { name: "Thread (Coloured)", type: "thread", unit: "spools", quantity: 18, reorderLevel: 12, costPerUnit: 40 },
    { name: "Zippers 8cm", type: "accessory", unit: "pieces", quantity: 50, reorderLevel: 20, costPerUnit: 12 },
    { name: "Hooks & Eyes", type: "accessory", unit: "sets", quantity: 3, reorderLevel: 15, costPerUnit: 8, supplier: "Kumar Accessories" },
    { name: "Embroidery Thread (Gold)", type: "embroidery", unit: "spools", quantity: 6, reorderLevel: 8, costPerUnit: 95 },
  ];
  await db.insert(inventoryItemsTable).values(inventoryData.map(i => ({ ...i, tenantId: tenant.id })));
  console.log(`✅ ${inventoryData.length} inventory items created`);

  // Activity feed
  await db.insert(activityLogTable).values([
    { tenantId: tenant.id, type: "customer_added", description: `New customer ${customers[0]!.name} added`, entityId: customers[0]!.id, entityType: "customer", customerName: customers[0]!.name },
    { tenantId: tenant.id, type: "payment_received", description: `Advance payment ₹5000 for Lehenga order`, entityId: 3, entityType: "order", customerName: customers[2]!.name },
    { tenantId: tenant.id, type: "order_status_changed", description: `Order SF-${today.getFullYear()}-0006 marked as Delivered`, entityId: 6, entityType: "order", customerName: customers[0]!.name },
  ]);

  console.log("\n🎉 Seed complete!");
  console.log("─".repeat(40));
  console.log(`📧 Email:    ${DEMO_EMAIL}`);
  console.log(`🔑 Password: ${DEMO_PASSWORD}`);
  console.log("─".repeat(40));
  process.exit(0);
}

seed().catch(err => { console.error("Seed failed:", err); process.exit(1); });
