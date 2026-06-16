import jwt from "jsonwebtoken";

const JWT_SECRET = process.env["SESSION_SECRET"] ?? "stitchflow-dev-secret";
const JWT_EXPIRY = "7d";

export interface JwtPayload {
  userId: number;
  tenantId: number;
  email: string;
  name: string;
  role: string;
  tenantName: string;
  persona: "owner" | "staff";
  trialEndsAt: string | null;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRY });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, JWT_SECRET) as JwtPayload;
}
