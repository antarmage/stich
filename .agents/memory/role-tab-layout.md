---
name: Role-based tab layout pattern
description: How specialist staff roles get isolated tab navigation in the Expo mobile app
---

## The rule
Each distinct staff role (tailor, embroidery, …) gets:
1. Its own `XyzTabLayout` function in `app/(tabs)/_layout.tsx`
2. Its own home screen file(s) under `app/(tabs)/`
3. A flag in `useRoleFlags()` checked **before** the generic `isTailor` fallback
4. A redirect in `app/index.tsx` pointing to its first screen
5. Every new screen added to the hidden-screens list of ALL other tab layouts

## Check order in TabLayout (root export)
isEmbroidery → isTailor → isLiquidGlassAvailable (NativeTabLayout) → OwnerTabLayout

## Hiding screens
When adding a new role-specific screen (e.g. `embroidery-home`), add `<Tabs.Screen name="embroidery-home" options={{ href: null }} />` to TailorTabLayout AND OwnerTabLayout hidden blocks — otherwise expo-router renders a phantom tab.

**Why:** expo-router's file-based routing means every file in `(tabs)/` becomes a potential tab in every layout that mounts. Explicit `href: null` is the suppression mechanism.

## Staff role stored as plain string
The `staffTable.role` column is a plain varchar — no enum enforcement at DB level. New roles like `"embroidery"` just work without migrations.

## Demo accounts (demo tenant)
- owner: demo@stitchflow.app / Demo1234
- tailors: ravi@, sita@, mohan@ — Tailor123
- embroidery: zara@stitchflow.app / Embroider123
