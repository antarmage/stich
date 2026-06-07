---
name: Expo router path trailing slash
description: Typed expo-router rejects "/(tabs)/" — use "/(tabs)" without trailing slash
---

**Rule:** Route group paths must NOT have a trailing slash in typed expo-router calls (`router.replace`, `router.push`, `<Redirect href>`).

**Why:** Typed routes in expo-router derive valid path strings from the file system. `"/(tabs)/"` is not in the generated union — only `"/(tabs)"` is. TypeScript raises TS2345 or TS2820 on the trailing slash form.

**How to apply:**
```tsx
// CORRECT
router.replace("/(tabs)");
<Redirect href="/(tabs)" />;

// WRONG — TypeScript error
router.replace("/(tabs)/");
<Redirect href="/(tabs)/" />;
```
