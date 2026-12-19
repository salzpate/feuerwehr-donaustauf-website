# Review: beitritt-proxy

Branch: `beitritt` · Single commit `534b1f6`

## Evidence summary

The diff adds three files to the commit: `app/api/beitritt/route.ts`, `app/api/beitritt/route.test.ts`, and `features/BeitrittFormContent/BeitrittFormContent.tsx`. All three are genuinely new on this branch (the `main` branch has no `app/api/beitritt/` directory at all, and `lib/beitrittMail.ts` / `lib/beitrittMail.test.ts` never existed on `main`; the commit message notes they "were never committed on this branch", which the `git ls-tree` output on main confirms).

**Proxy logic (route.ts)** – requirements 1–8 all satisfied in the committed file:

| # | Requirement | Present |
|---|---|---|
| 1 | `MAX_REQUEST_BYTES = 1_500_000` | ✓ line 5 |
| 2 | Raw body read + size guard | ✓ lines 23–43 |
| 3 | JSON parse with 400 on failure | ✓ lines 46–55 |
| 4 | `BEITRITT_PHP_ENDPOINT` from env, 503 + German text on missing | ✓ lines 58–60 |
| 5 | `fetch()` POST with `application/json` | ✓ lines 63–70 |
| 6 | PHP status + body forwarded to client | ✓ lines 74–75 |
| 7 | `fetch` throw → 502 + German text | ✓ lines 71–72 |
| 8 | `sendViaMailerSend`, MailerSend imports, `MAILERSEND_ENDPOINT`, `MAILERSEND_API_KEY` absent | ✓ grep confirms nothing |

**Tests (route.test.ts)** – requirement 10: six cases covering 200 passthrough, 4xx/5xx passthrough, 502 fetch error, 503 missing env, 413 Content-Length, 400 invalid JSON. All required paths covered.

**Deleted files** – requirement 9: `lib/beitrittMail.ts` and `lib/beitrittMail.test.ts` were never committed on `main` (confirmed by `git ls-tree -r main`), so there is nothing to delete; the commit note correctly reflects this.

**Lint** – requirement 11: commit message records `npm run lint` passed with 0 errors (1 pre-existing warning in `MainContent.tsx` unrelated to this change). Lint ran against the working tree which included the untracked files, so it did not fail on the missing import – but see blocker below.

---

## Blockers

### B1 — `types/beitritt.ts` not committed; `route.ts` and `BeitrittFormContent.tsx` import it

`app/api/beitritt/route.ts` line 3:
```ts
import { BeitrittApiResponse } from '@/types/beitritt';
```

`types/beitritt.ts` is listed as an untracked file (`git ls-files --others --exclude-standard types/beitritt.ts` → `types/beitritt.ts`). It is absent from `git ls-tree -r beitritt --name-only`. On a fresh checkout of the `beitritt` branch the file does not exist, so TypeScript compilation and `npm run build` both fail with a module-not-found error. The committed `BeitrittFormContent.tsx` has the same dependency, compounding the failure.

The same applies to `lib/beitrittValidation.ts` (imported by `BeitrittFormContent.tsx`), `components/SignaturePad/` (imported by `BeitrittFormContent.tsx`), and `features/BeitrittFormContent/index.ts` — all untracked. Because `BeitrittFormContent.tsx` is part of this same commit, every missing dependency it requires is also missing from the branch.

**Consequence:** A fresh `git checkout beitritt && npm run build` fails. The verified lint result was obtained from the working tree with those files present, not from the committed tree.

**Correction:** Commit `types/beitritt.ts`, `lib/beitrittValidation.ts`, `lib/beitrittValidation.test.ts`, `components/SignaturePad/SignaturePad.tsx`, `components/SignaturePad/index.ts`, `features/BeitrittFormContent/index.ts`, and the four `app/*/beitritt/online-formular/` route files. After adding them, re-run `npm run lint` and confirm it still passes, then amend or add a commit.
