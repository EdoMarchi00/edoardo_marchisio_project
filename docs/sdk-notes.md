# Notes on AI Connect

Points that slowed the work, met while building this site on 2026-12-22 with `@tensorpass/aiconnect` and `@tensorpass/aiconnect-react` 0.1.26, Next.js 16.5.3, React 19.3.1 and Chrome 159 on Windows 11.

## 1. The callback page of the Next.js quickstart is blocked by a nonce policy

- **Where:** https://tensorpass.app/docs/quickstart/nextjs, "app/aiconnect/callback/page.tsx".
- **Steps:** take that page and `SignInReturn.tsx` as written, add the `proxy.ts` of Next's own Content Security Policy guide, then `next build` and `next start`. Open `/aiconnect/callback`.
- **Expected:** `finishSignIn()` runs.
- **Actual:** Next builds the page as static, so its scripts carry no nonce. Chrome refuses all of them (0 of 13 with a nonce) and `finishSignIn()` never runs. In development the page works, because it is rendered for each request.
- **Fix here:** `export const dynamic = 'force-dynamic'`. The scripts then carry the nonce, 10 of 10.
- **Whose problem:** Next documents the rule. The quickstart does not mention it, and the failure shows only in production, in a window that should close by itself. Draft in `drafts/issue-callback-nonce.md`.

## 2. `useAiChat` leaves the waiting question to the site

- **What happens:** the modules keep a question asked before an account is connected and send it afterwards. That logic is in `useModuleChat`, which the package does not export. A site with its own interface writes it again: keep the question, connect, send on the next answering state, and bring it back when the free answers end on it.
- **Cost here:** about 40 lines in `components/Chat.tsx`.
- **Not filed:** it is a missing convenience, not a bug, and the project's direction asks for no new public API for a rare case.

## 3. A second account receives the first one's conversation

- Already reported as tensorpass/aiconnect issue 639, open. This site calls `reset()` when the account changes.

## 4. Smaller gaps in the docs

- The value table of `useAiChat` lists `free`, `answering` and `linkAllowed` with little or no explanation. The types answered the question.
- I found no sentence that says if a site key accepts a hosting subdomain such as `name.vercel.app`. To check with the key itself.
- `[data-aic-theme]` sets every `--aic-*` token, so an override of equal specificity loses when the SDK's stylesheet loads later. Two selectors solve it.
