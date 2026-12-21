# modern-minder

Voice-first personal reminder app. Expo (SDK 58) + React Native + Expo Router +
NativeWind. Local-first: expo-sqlite for storage, local notifications only.
See `README.md` for the full product spec.

## Critical: Expo owns dependency versions

The Expo SDK pins the versions of `expo-*`, `react`, `react-dom`,
`react-native`, `react-native-*`, `jest-expo`, `eslint-config-expo` and
`typescript`. **Never bump these by hand or with `pnpm up`.**

This repo was previously broken exactly this way: Dependabot auto-merged
`react-native` 0.81 -> 0.88 while Expo stayed on SDK 54, which made `jest-expo`
unable to resolve `react-native/jest-preset` and took the test suite down. The
lockfile was also corrupted by concurrent squash-merges (duplicate keys). Fixed
by upgrading to SDK 58, which ships React Native 0.88.

- To upgrade the SDK: `npx expo install expo@<sdk> --fix`
- To check drift: `pnpm dlx expo-doctor@1.21.9` (CI reports it; same pin as CI)
- `.github/dependabot.yml` ignores minor/major bumps of these packages.
  Dependabot PRs are merged by hand after CI passes (no auto-merge).

Other pins that are not SDK-managed but must stay put:

- `tailwindcss` stays on v3: NativeWind 4 only supports Tailwind CSS v3.
- `eslint` stays on v9: `eslint-plugin-react` (via `eslint-config-expo`)
  crashes on ESLint 10.

## Dependency safety (supply chain)

This app ships to the App Store, so every dependency is a liability until
checked. The guards live in the repo so they apply on CI and on every machine:

- **`pnpm-workspace.yaml`**: `minimumReleaseAge` (no version younger than
  1 day), `strictDepBuilds` + `allowBuilds` (no dependency install scripts
  unless reviewed), `blockExoticSubdeps` (no git/tarball transitive deps),
  `trustPolicy: no-downgrade` (fail on weaker publish provenance). Do not
  loosen these to get an install through: investigate the package first.
  An exclusion needs a comment saying what was checked.
- **CI (`.github/workflows/supply-chain.yml`)**: lockfile integrity
  (`scripts/check-lockfile.mjs`), `pnpm audit --audit-level high` (also weekly),
  and GitHub's dependency review on PRs (blocks new vulnerable deps and
  licenses not safe for a paid app, e.g. GPL/AGPL/LGPL).
- **Dependabot** waits out a cooldown (3 days patch, 7 minor, 14 major).
- GitHub Actions are pinned to full commit SHAs; one-off CLIs run pinned
  (`pnpm dlx tool@x.y.z`), never a bare `npx tool`.
- Before adding or upgrading a package: check its advisories (`pnpm audit`,
  GitHub advisories, Socket), its age, its maintainers and its license.
  Fix vulnerabilities by rolling forward
  (`pnpm update --depth Infinity <pkg>`), never by downgrading.
- If an install fails with `ERR_PNPM_IGNORED_BUILDS` on a package you did not
  add, a dependency gained an install script: treat it as suspicious. If it
  appears right after pulling these settings, `rm -rf node_modules` and
  reinstall to clear stale state.

## Commands

```bash
pnpm install          # pnpm only - do not use npm or yarn
pnpm start            # Expo dev server
pnpm web              # web preview (works in a cloud session)
pnpm lint
pnpm typecheck
pnpm test
pnpm format           # prettier --write .
```

Node 22, pnpm 10.28.2 (pinned via `packageManager`).

## Conventions

- **Styling is Tailwind via NativeWind** — use `className`, not `StyleSheet`.
  `prettier-plugin-tailwindcss` sorts classes; run `pnpm format` before committing.
- Routing is file-based via Expo Router under `app/`.
  Route groups: `app/(onboarding)/`, `app/(app)/`.
- State: `zustand` in `store/`. DB access in `db/`. Shared helpers in `lib/`.
- TypeScript strict; no `any` without a comment explaining why.

## Working remotely (cloud sessions)

Native iOS/Android builds are **not** possible in a cloud Linux container —
no Xcode, no simulator. What does work here:

- editing, `pnpm lint` / `typecheck` / `test`
- `pnpm web` for a browser preview that can be screenshotted
- device builds via **EAS Build** (`eas.json` is configured), which runs on
  Expo's hosted macOS machines and needs no local laptop

Always commit and push before the session ends — containers are ephemeral.

## Known quirk: expo-doctor in cloud sessions

Two `expo-doctor` checks (Expo config schema, React Native Directory) call
external APIs with Node's `fetch`, which does not honour the cloud container's
HTTPS proxy, so they report `ENOTFOUND exp.host` here. The host is reachable
(`curl https://exp.host` returns 200) — it is a proxy-awareness quirk, not a
project fault. The check that matters, "packages match versions required by
installed Expo SDK", runs offline and must stay green.
