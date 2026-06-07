---
name: Feather icon type cast
description: Correct TypeScript cast for @expo/vector-icons Feather icon name prop
---

**Rule:** Use `React.ComponentProps<typeof Feather>["name"]` — never `Parameters<typeof Feather>[0]["name"]`.

**Why:** `Feather` is a class component, not a plain function. `Parameters<T>` requires `T` to satisfy `(...args: any) => any`, which class components don't. TypeScript rejects the `Parameters<>` form with TS2344.

**How to apply:** Anywhere you need to cast a string to a valid Feather icon name:
```tsx
import type React from "react";
import { Feather } from "@expo/vector-icons";

// At type level
type FeatherName = React.ComponentProps<typeof Feather>["name"];

// Inline cast
<Feather name={iconString as React.ComponentProps<typeof Feather>["name"]} />
```
