---
name: Mobile auth flow
description: JWT auth pattern for the StitchFlow Expo app
---

**Token storage:** AsyncStorage with keys `sf_auth_token` and `sf_auth_user` (SecureStore was not installed; AsyncStorage is the fallback).

**API client wiring:** `setAuthTokenGetter(() => token)` is called inside a `useEffect([token])` in `AuthProvider`. This runs on every token change and ensures every API request gets the latest bearer token.

**Auth redirect:** `app/index.tsx` is the entry point — reads `{ token, isLoaded }` from `useAuth()` and redirects to `/(tabs)/` or `/(auth)/login`. This avoids putting auth logic inside `_layout.tsx`.

**setBaseUrl:** Called at module level in `app/_layout.tsx` (outside any component) using `process.env["EXPO_PUBLIC_DOMAIN"]`.

**How to apply:** When adding new screens, do NOT add auth redirects inside each tab screen. The `app/index.tsx` redirect handles it once at app start. API 401 errors will show error states naturally.
