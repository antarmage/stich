import { Router, type IRouter } from "express";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { db, tenantsTable, usersTable, staffTable } from "@workspace/db";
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

  const [tenant] = await db.insert(tenantsTable).values({ name: shopName, phone, email }).returning();
  const passwordHash = await bcrypt.hash(password, 10);
  const [user] = await db
    .insert(usersTable)
    .values({ tenantId: tenant.id, name: ownerName, email, passwordHash, role: "owner" })
    .returning();

  const token = signToken({
    userId: user.id,
    tenantId: tenant.id,
    email: user.email,
    name: user.name,
    role: user.role,
    tenantName: tenant.name,
    persona: "owner",
  });

  res.status(201).json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: tenant.id, tenantName: tenant.name },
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
      });
      res.json({
        token,
        user: { id: user.id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId, tenantName: tenant?.name ?? "" },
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
      });
      res.json({
        token,
        user: { id: staff.id, name: staff.name, email: staff.email ?? "", role: staff.role, tenantId: staff.tenantId, tenantName: tenant?.name ?? "" },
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
  const { userId, tenantId, tenantName, persona } = (req as AuthRequest).user;

  if (persona === "staff") {
    const staff = await db.query.staffTable.findFirst({ where: eq(staffTable.id, userId) });
    if (!staff) { res.status(404).json({ error: "Staff not found" }); return; }
    res.json({ id: staff.id, name: staff.name, email: staff.email ?? "", role: staff.role, tenantId, tenantName });
    return;
  }

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, userId) });
  if (!user) { res.status(404).json({ error: "User not found" }); return; }
  res.json({ id: user.id, name: user.name, email: user.email, role: user.role, tenantId, tenantName });
});

export default router;
