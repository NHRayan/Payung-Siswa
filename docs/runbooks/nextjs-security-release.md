# Next.js security release

Author: Nahid Hasan Rayan (NHR)

A security patch lands for Next.js 16.4.x.

**How you notice:** GitHub dependabot alert, the `pnpm audit --audit-level high` CI gate failing on the next PR, or the Next.js release notes.

**Do:**

1. Confirm the advisory actually affects this app: the exploit surface that matters here is the App Router server routes and middleware. When in doubt, patch — it is cheap.
2. Bump `next` in `apps/web/package.json` to the latest **16.4.x** patch (the plan pins the minor deliberately; never jump minors in a patch run) and `pnnpm install` to refresh the lockfile.
3. `pnpm check && pnpm build` locally. The build gate in CI re-runs everything including the secret scan and the bundle grep.
4. Open a PR titled `chore(deps): next 16.4.x security patch`, merge on green. Vercel deploys main.
5. If the advisory is being actively exploited in the wild, deploy the branch directly with `npx vercel --prod` after local checks, then still merge the PR so `main` and production agree.

**Confirm:** the deployment is Ready, `/api/health` is green, and `pnpm audit --audit-level high` passes in the next CI run.
