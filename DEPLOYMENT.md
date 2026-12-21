# Meeting Simulator on Vercel

## Clean Git checkout

Use Node 24.x with npm and Git. In `hello/`, create an ignored `.env` with one line
`NUANCE_API_KEY=<your key>`. Replace the placeholder locally. An exported variable takes precedence, so unset any stale value. Run these two commands from `hello/`.

```sh
npm ci --include=dev
npm run serve
```

Open http://localhost:3000. The second command typechecks, builds and starts the Node server. Optional `PORT` overrides 3000. For development use `npm run dev` instead. Run `npm test` for the suite. The standalone server checks the key and build files before listening, stops accepting connections on SIGTERM/SIGINT and allows 15 seconds to drain. Vercel manages its own function lifecycle.

## Production checklist

1. Import the **finished** Git repository into Vercel with Root Directory **hello**, preset Vite, Node 24.x and Fluid compute enabled. Use a dedicated release branch pinned to the submitted commit. Keep it frozen throughout review. The project reads `hello/vercel.json`. It installs with the lockfile, runs `npm run build`, serves `dist/` and routes `/api/nuance-token` directly to the Node function. No standalone server or SPA catch-all is needed.
2. Enable [system environment variables](https://vercel.com/docs/environment-variables/system-environment-variables) for `VERCEL_GIT_COMMIT_SHA`. Use Git deployments. Local builds fall back to Git HEAD. Set **NUANCE_API_KEY** as a sensitive Production variable only, never with a VITE_ prefix. Keep previews uncredentialed. Redeploy after changing secrets. Never share tokens, upstream bodies or .env files.
3. **Before enabling real starts**, in Project → Firewall → Configure → New Rule, match request path starting with `/api/nuance-token`. Choose [Rate Limit](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting), fixed window, IP address, 8 requests per 60 seconds, Too Many Requests (429). Publish the rule. This dashboard step supplies cross-instance enforcement. Test on a staging project with nine rapid GETs to that path from one IP. Expect 405 then 429 and check Firewall events. GET never mints tokens. Wait a full window before testing Start.
4. The handler additionally limits each process to 8 starts/IP/minute, 40 total/minute and 4 concurrent requests. These counters reset on cold starts. Origin checks block other browser sites, but scripted clients can fake headers and distributed callers can rotate IPs. Monitor usage and firewall events. No durable global quota is provided.
5. Open the production HTTPS domain in a signed-out browser. Ensure deployment protection allows anonymous production access. Compare `/healthz`, `/version.json` and the visible hash with the first eight characters of the submitted SHA. Health checks configuration without spending a token. Check an actual microphone session through the ending, then verify a fresh start after idle and a denied microphone. Inspect the public build for credential leakage without logging secrets.
6. Keep the production domain, deployment, account, usage allowance and key active for **at least 14 days after submission**. Check [retention](https://vercel.com/docs/deployment-retention), monitor HTTPS and health daily, and watch function errors and usage alerts. Static assets load independently of the function. [Fluid compute](https://vercel.com/docs/fluid-compute) reduces cold starts but idle invocations may still incur latency. No keep-alive or advance token minting is required. A health request cannot guarantee a warm token function.

## Agent 1 integration

- Render `{import.meta.env.VITE_COMMIT_SHA}` in an always-visible footer. Only this short Git value is injected by the build configuration.
- Keep the SDK token callback in `src/conversation.ts`. POST an empty body to the same-origin `/api/nuance-token` when ready to connect. Tokens are single-use and must start within 60 seconds. Keep the existing `{ token, warnings }` contract. Treat nonempty warnings as incomplete setup and direct the user to the host.
- Replace the status-only exception and surface actionable text on screen. For 429 ask the user to wait, for 503 explain service capacity, and for 504 explain the timeout. Respect numeric Retry-After when present. For 500/502 show the handler's safe plain text or a generic service error for platform HTML. Handle network failure and SDK connection refusal separately. Restore Start for a manual retry with a new token. Never automatically retry refused setups. The upstream deadline is 10 seconds, the function budget 15 seconds. Allow extra client time for network and cold starts.
- Submission owner should record the final public link and release/rollback details in DECISIONS.md, submit that link, and include this session in TRANSCRIPT.md. Exclude secrets, node_modules, .vercel and generated dist from the zip. Package a full checkout with its own .git directory.

## Rollback

Record the last healthy deployment URL and SHA before promotion. In Vercel Deployments choose the previous healthy production deployment and confirm [Instant Rollback](https://vercel.com/docs/instant-rollback). Verify its credentials are still valid, check the domain, health and footer, and run a real session. Keep the release branch frozen. If the target is unavailable or contains obsolete credentials, redeploy the known-good Git SHA with current secrets. During review, a different SHA breaks submission parity. Restore the submitted release promptly and notify reviewers of any mismatch.
