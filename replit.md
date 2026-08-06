# StitchFlow

StitchFlow is a boutique operations app with a mobile client for tailors and staff plus a local API server for auth, orders, customers, and production workflows.

## Quick start

From the repo root:

```bash
cd /Users/antaryamimallick/stich/stich
corepack enable
pnpm install
```

## Run the API server

```bash
cd /Users/antaryamimallick/stich/stich
pnpm --filter @workspace/api-server run dev
```

The API runs on port `5000` by default and exposes the health endpoint at:

```bash
curl http://127.0.0.1:5000/api/healthz
```

## Run the mobile app

```bash
cd /Users/antaryamimallick/stich/stich/artifacts/mobile
export EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:5000
npx expo start --dev-client --clear --localhost
```

For Android:

```bash
cd /Users/antaryamimallick/stich/stich/artifacts/mobile
npx expo run:android --variant debug
```

## Build the Android release APK

```bash
cd /Users/antaryamimallick/stich/stich/artifacts/mobile/android
./gradlew :app:assembleRelease
```

Install it on a connected device:

```bash
adb install -r app/build/outputs/apk/release/app-release.apk
```

## Useful repo commands

```bash
cd /Users/antaryamimallick/stich/stich
pnpm run typecheck
pnpm run build
pnpm --filter @workspace/api-server run typecheck
pnpm --filter @workspace/mobile run typecheck
```

## Project layout

- `artifacts/api-server/` — Express API server
- `artifacts/mobile/` — Expo Router mobile app
- `lib/api-client-react/` — shared React API client
- `lib/db/` — Drizzle schema and DB helpers
- `lib/api-spec/` — OpenAPI spec and Orval config

## Notes

- If the mobile app cannot reach the API on a device/emulator, use your machine IP instead of `127.0.0.1` in `EXPO_PUBLIC_API_BASE_URL`.
- For local Android testing, the API should be reachable from the emulator/device network.
