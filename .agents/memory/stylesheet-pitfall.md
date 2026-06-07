---
name: StyleSheet invalid value pitfall
description: String/non-style values in StyleSheet.create cause a runtime crash on web
---

**Rule:** Never put a raw string (e.g. a hex color `"#16A34A"`) or any non-style-object as a value in `StyleSheet.create({})`.

**Why:** On web, React Native StyleSheet uses WeakMap internally. Non-object primitive values (strings, numbers that aren't valid style values, `undefined`) throw "Invalid value used as weak map key" at startup.

**Common cause:** Duplicate keys in the same StyleSheet — the second one overwrites the first, sometimes leaving an invalid value. Example of what crashed the app:

```ts
const styles = StyleSheet.create({
  success: {},          // first entry (valid empty style)
  ...
  success: "#16A34A",  // duplicate overwrites — CRASHES
});
```

**How to apply:** If you need a color value in a component, use `colors.success` from `useColors()` in inline styles, never store hex colors as StyleSheet values.
