---
name: API schema field names
description: Non-obvious field names in the generated Orval schemas — always grep api.schemas.ts before using
---

**Rule:** Always check `lib/api-client-react/src/generated/api.schemas.ts` before writing code that accesses API type fields. Intuitive names are often wrong.

**Why:** The OpenAPI spec and generated types use non-obvious naming conventions that differ from what you'd guess.

**Known non-obvious fields (as of initial build):**

| Type | Correct field | Common wrong guess |
|---|---|---|
| `Payment` | `paymentMode` | `method` |
| `Payment` | `createdAt` | `paidAt` |
| `Payment` | `reference` | (no equivalent) |
| `Invoice` | `orderId` (nullable) | `orderNumber` |
| `Invoice` | `createdAt` | `issueDate` |
| `InventoryItem` | `type` | `category` |
| `InventoryItem` | `reorderLevel` | `reorderPoint` |
| `StaffMember` | `assignedOrdersCount` | `currentOrderCount` |
| `Measurement` | `values: {[key:string]:number}` | individual fields (chest, waist…) |
| `MeasurementInput` | `garmentType` + `values` (required) | individual numeric fields |
| `ListInventoryParams` | `type`, `lowStock` only | `category`, `search`, `limit` |
| `OrderTracking` | `progressPercent`, `estimatedCompletionDate` | `etaMessage` |

**How to apply:** Before writing a screen that uses an API type, grep the schema:
```bash
grep -A 20 "interface StaffMember" lib/api-client-react/src/generated/api.schemas.ts
```
