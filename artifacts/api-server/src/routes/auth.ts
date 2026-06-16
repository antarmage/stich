import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, tenantsTable, usersTable, staffTable, inventoryItemsTable, pricingRulesTable } from "@workspace/db";
import { signToken } from "../lib/jwt.js";
import { requireAuth, type AuthRequest } from "../middlewares/auth.js";

const router: IRouter = Router();

router.post("/auth/register", async (req, res): Promise<void> => {
  const { shopName, ownerName, email, password, phone } = req.body as {
    shopName: string;
    ownerName: string;
    email: string;
    password: string;
    phone: string;
  };

  if (!shopName || !ownerName || !email || !password || !phone) {
    res.status(400).json({ error: "All fields are required" });
    return;
  }

  const existing = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });
  if (existing) {
    res.status(409).json({ error: "Email already registered" });
    return;
  }

  const trialEndsAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  const [tenant] = await db.insert(tenantsTable).values({ name: shopName, phone, email, trialEndsAt }).returning();
  const passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db
    .insert(usersTable)
    .values({ tenantId: tenant.id, name: ownerName, email, passwordHash, role: "owner" })
    .returning();

  // Seed default inventory (fire-and-forget — non-blocking)
  db.insert(inventoryItemsTable).values([
    { tenantId: tenant.id, name: "Cotton Fabric",        type: "fabric",       unit: "metre",  quantity: 20, reorderLevel: 5,  costPerUnit: 180 },
    { tenantId: tenant.id, name: "Silk Fabric",          type: "fabric",       unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 600 },
    { tenantId: tenant.id, name: "Georgette",            type: "fabric",       unit: "metre",  quantity: 15, reorderLevel: 3,  costPerUnit: 250 },
    { tenantId: tenant.id, name: "Chiffon",              type: "fabric",       unit: "metre",  quantity: 15, reorderLevel: 3,  costPerUnit: 200 },
    { tenantId: tenant.id, name: "Net",                  type: "fabric",       unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 120 },
    { tenantId: tenant.id, name: "Satin",                type: "fabric",       unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 300 },
    { tenantId: tenant.id, name: "Velvet",               type: "fabric",       unit: "metre",  quantity: 8,  reorderLevel: 2,  costPerUnit: 450 },
    { tenantId: tenant.id, name: "Crepe",                type: "fabric",       unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 280 },
    { tenantId: tenant.id, name: "Linen",                type: "fabric",       unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 350 },
    { tenantId: tenant.id, name: "Chanderi",             type: "fabric",       unit: "metre",  quantity: 8,  reorderLevel: 2,  costPerUnit: 500 },
    { tenantId: tenant.id, name: "Organza",              type: "fabric",       unit: "metre",  quantity: 8,  reorderLevel: 2,  costPerUnit: 200 },
    { tenantId: tenant.id, name: "Brocade",              type: "fabric",       unit: "metre",  quantity: 5,  reorderLevel: 2,  costPerUnit: 600 },
    { tenantId: tenant.id, name: "Dupion Silk",          type: "fabric",       unit: "metre",  quantity: 6,  reorderLevel: 2,  costPerUnit: 550 },
    { tenantId: tenant.id, name: "Khadi",                type: "fabric",       unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 300 },
    { tenantId: tenant.id, name: "Lining",               type: "fabric",       unit: "metre",  quantity: 20, reorderLevel: 5,  costPerUnit: 90  },
    { tenantId: tenant.id, name: "Interlining / Fusing", type: "accessory",    unit: "metre",  quantity: 15, reorderLevel: 3,  costPerUnit: 60  },
    { tenantId: tenant.id, name: "Padding",              type: "accessory",    unit: "pair",   quantity: 20, reorderLevel: 5,  costPerUnit: 50  },
    { tenantId: tenant.id, name: "Buttons",              type: "accessory",    unit: "piece",  quantity: 200,reorderLevel: 50, costPerUnit: 5   },
    { tenantId: tenant.id, name: "Zipper",               type: "accessory",    unit: "piece",  quantity: 50, reorderLevel: 10, costPerUnit: 25  },
    { tenantId: tenant.id, name: "Invisible Zipper",     type: "accessory",    unit: "piece",  quantity: 30, reorderLevel: 8,  costPerUnit: 35  },
    { tenantId: tenant.id, name: "Elastic",              type: "accessory",    unit: "metre",  quantity: 25, reorderLevel: 5,  costPerUnit: 18  },
    { tenantId: tenant.id, name: "Hook & Eye",           type: "accessory",    unit: "set",    quantity: 50, reorderLevel: 10, costPerUnit: 8   },
    { tenantId: tenant.id, name: "Snap Buttons",         type: "accessory",    unit: "piece",  quantity: 100,reorderLevel: 25, costPerUnit: 5   },
    { tenantId: tenant.id, name: "Velcro",               type: "accessory",    unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 25  },
    { tenantId: tenant.id, name: "Labels",               type: "accessory",    unit: "piece",  quantity: 100,reorderLevel: 25, costPerUnit: 8   },
    { tenantId: tenant.id, name: "Lace",                 type: "trim",         unit: "metre",  quantity: 15, reorderLevel: 3,  costPerUnit: 80  },
    { tenantId: tenant.id, name: "Cord",                 type: "trim",         unit: "metre",  quantity: 20, reorderLevel: 5,  costPerUnit: 20  },
    { tenantId: tenant.id, name: "Bias Tape",            type: "trim",         unit: "metre",  quantity: 25, reorderLevel: 5,  costPerUnit: 15  },
    { tenantId: tenant.id, name: "Piping",               type: "trim",         unit: "metre",  quantity: 15, reorderLevel: 3,  costPerUnit: 20  },
    { tenantId: tenant.id, name: "Sequins",              type: "embellishment", unit: "packet", quantity: 15, reorderLevel: 3,  costPerUnit: 80  },
    { tenantId: tenant.id, name: "Beads",                type: "embellishment", unit: "packet", quantity: 15, reorderLevel: 3,  costPerUnit: 60  },
    { tenantId: tenant.id, name: "Mirror Work",          type: "embellishment", unit: "packet", quantity: 10, reorderLevel: 3,  costPerUnit: 150 },
    { tenantId: tenant.id, name: "Zari Work",            type: "embellishment", unit: "metre",  quantity: 10, reorderLevel: 3,  costPerUnit: 180 },
    { tenantId: tenant.id, name: "Kundan Stones",        type: "embellishment", unit: "packet", quantity: 8,  reorderLevel: 2,  costPerUnit: 200 },
    { tenantId: tenant.id, name: "Thread (White)",       type: "thread",       unit: "spool",  quantity: 20, reorderLevel: 5,  costPerUnit: 35  },
    { tenantId: tenant.id, name: "Thread (Coloured)",    type: "thread",       unit: "spool",  quantity: 15, reorderLevel: 5,  costPerUnit: 40  },
  ]).catch(() => { /* non-critical — ignore errors */ });

  // Seed default pricing rules (fire-and-forget)
  db.insert(pricingRulesTable).values([
    { tenantId: tenant.id, garmentType: "Saree Blouse", basePrice: 1200 },
    { tenantId: tenant.id, garmentType: "Lehenga",      basePrice: 4500 },
    { tenantId: tenant.id, garmentType: "Kurti",        basePrice: 800  },
    { tenantId: tenant.id, garmentType: "Gown",         basePrice: 3500 },
    { tenantId: tenant.id, garmentType: "Shirt",        basePrice: 700  },
    { tenantId: tenant.id, garmentType: "Other",        basePrice: 1500 },
  ]).catch(() => { /* non-critical */ });

  const token = signToken({
    userId: user.id,
    tenantId: tenant.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tenantName: tenant.name,
    persona: "owner",
    trialEndsAt: tenant.trialEndsAt?.toISOString() ?? null,
  });

  res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: tenant.id, tenantName: tenant.name, trialEndsAt: tenant.trialEndsAt?.toISOString() ?? null },
  });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const { email, password } = req.body as { email: string; password: string };

  if (!email || !password) {
    res.status(400).json({ error: "Email and password required" });
    return;
  }

  // ── Try owner login first ──────────────────────────────────────────────────
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.email, email) });
  if (user && user.isActive) {
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (valid) {
      const tenant = await db.query.tenantsTable.findFirst({ where: eq(tenantsTable.id, user.tenantId) });
      const token = signToken({
        userId: user.id,
        tenantId: user.tenantId,
        email: user.email,
        name: user.name,
        role: user.role,
        tenantName: tenant?.name ?? "",
        persona: "owner",
        trialEndsAt: tenant?.trialEndsAt?.toISOString() ?? null,
      });
      res.json({
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId, tenantName: tenant?.name ?? "", trialEndsAt: tenant?.trialEndsAt?.toISOString() ?? null },
      });
      return;
    }
  }

  // ── Try staff login ────────────────────────────────────────────────────────
  const staff = await db.query.staffTable.findFirst({ where: eq(staffTable.email, email) });
  if (staff && staff.isActive && staff.passwordHash) {
    const valid = await bcrypt.compare(password, staff.passwordHash);
    if (valid) {
      const tenant = await db.query.tenantsTable.findFirst({ where: eq(tenantsTable.id, staff.tenantId) });
      const token = signToken({
        userId: staff.id,
        tenantId: staff.tenantId,
        email: staff.email ?? "",
        name: staff.name,
        role: staff.role,
        tenantName: tenant?.name ?? "",
        persona: "staff",
        trialEndsAt: tenant?.trialEndsAt?.toISOString() ?? null,
      });
      res.json({
        token,
        user: { id: staff.id, name: staff.name, email: staff.email ?? "", role: staff.role, tenantId: staff.tenantId, tenantName: tenant?.name ?? "", trialEndsAt: tenant?.trialEndsAt?.toISOString() ?? null },
      });
      return;
    }
  }

  res.status(401).json({ error: "Invalid credentials" });
});

router.post("/auth/logout", (_req, res): void => {
  res.status(204).send();
});

router.get("/auth/me", requireAuth, async (req, res): Promise<void> => {
  const { userId, tenantId, tenantName, persona, trialEndsAt } = (req as AuthRequest).user;

  if (persona === "staff") {
    const staff = await db.query.staffTable.findFirst({ where: eq(staffTable.id, userId) });
    if (!staff) { res.status(404).json({ error: "Staff not found" }); return; }
    res.json({ id: staff.id, name: staff.name, email: staff.email ?? "", role: staff.role, tenantId, tenantName, trialEndsAt });
    return;
  }

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, tenantId, tenantName, trialEndsAt });
});

export default router;
