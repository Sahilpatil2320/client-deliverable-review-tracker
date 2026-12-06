# Test Log

Tested locally on 5-7 December 2026. Node.js v22.20.0, Windows, Chrome. API tests used PowerShell (`Invoke-RestMethod` and `curl.exe`). UI tests were done in the browser with DevTools open.

## Backend: POST /api/submissions

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 1 | Valid submission | Valid title, `https://github.com/expressjs/express`, summary | 201, status Pending, feedback null, timestamps set | 201, `status: "Pending"`, `id: 1` | Pass |
| 2 | URL normalization | `https://GitHub.com/expressjs/express.git/` | Saved as `https://github.com/expressjs/express` | Saved in clean form | Pass |
| 3 | Missing required fields | Empty body `{}` | 400 with errors for all three fields | 400, `projectTitle`, `summary`, `githubUrl` errors | Pass |
| 4 | Empty project title | Title `"   "` | 400 with `projectTitle` error only | 400, only `projectTitle` | Pass |
| 5 | Unsupported host | `https://gitlab.com/owner/repo` | 400, `githubUrl` error | 400 | Pass |
| 6 | Look-alike domain | `https://github.com.evil.com/owner/repo` | 400, `githubUrl` error | 400 | Pass |
| 7 | GitHub URL that is not a repository | `https://github.com/expressjs` | 400, `githubUrl` error | 400 | Pass |
| 8 | Plain text instead of a URL | `my repo link` | 400, `githubUrl` error | 400 | Pass |

## Backend: GET /api/submissions

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 9 | Fetch all, newest first | GET with 2 records | 200, array with newest record first | 200, `id: 2` before `id: 1` | Pass |

## Backend: PATCH /api/submissions/:id/review

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 10 | Approve without feedback | `{status: "Approved"}` on id 1 | 200, status Approved, `updatedAt` changed | 200, `updatedAt` later than `createdAt` | Pass |
| 11 | Changes Requested, no feedback | `{status: "Changes Requested"}` | 400, feedback error | 400, "Feedback is required when requesting changes." | Pass |
| 12 | Changes Requested, blank feedback | feedback `"    "` | 400, feedback error | 400, same message | Pass |
| 13 | Changes Requested with feedback | Valid feedback text | 200, feedback saved | 200, status and feedback saved | Pass |
| 14 | Invalid review status | `{status: "Pending"}` | 400, status error | 400, "Status must be either..." | Pass |
| 15 | Non-existent ID | id 999 | 404 | 404, "Submission 999 was not found." | Pass |
| 16 | Invalid ID | id `abc` | 400 | 400, "Submission ID must be a positive whole number." | Pass |

## Persistence

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 17 | Data survives restart | Stop server (Ctrl+C), run `npm run dev`, load pages | All records, statuses and feedback still present | All records and statuses present | Pass |

## Developer page (UI)

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 18 | Existing submissions load | Open `/` | Records with correct badges and feedback | Correct | Pass |
| 19 | Valid submit | Valid form | Success message, new Pending item on top, count updated | Correct, persists after refresh | Pass |
| 20 | Empty submit | Blank form | Red errors under all fields, no request sent | Correct | Pass |
| 21 | Server-side rejection shown | `https://github.com/settings/profile` | Browser accepts, server rejects, error under URL field | Correct, nothing added | Pass |
| 22 | HTML in title | Title `<b>bold?</b>` | Displayed as plain text | Displayed as literal text | Pass |
| 23 | Updated status and feedback visible | Review an item, view developer page | Same status and feedback | Correct | Pass |

## Reviewer page (UI)

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 24 | Statistics from database | Open `/reviewer.html` | Counts match records | Correct, updates after each review | Pass |
| 25 | Filters | Click Pending, Approved, Changes requested | List filters, counts correct | Correct | Pass |
| 26 | Approve | Click Approve | Badge Approved, stats update, toast | Correct | Pass |
| 27 | Request changes, empty feedback | Send feedback with empty box | Red error, status unchanged | Correct | Pass |
| 28 | Request changes with feedback | Enter feedback, send | Badge Changes Requested, feedback shown on both pages | Correct | Pass |
| 29 | Update feedback pre-fill | Update feedback, Cancel, Update feedback | Box shows existing feedback each time | Correct | Pass |

## Responsive and console

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 30 | Mobile layout | 400px width, both pages | Stacked layout, no overflow | Correct | Pass |
| 31 | Console | Both pages | No errors | No errors | Pass |

## Web3 extension

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 32 | Record approval on chain | Approve with Hardhat node running | `txHash` saved and shown on both pages | `0x4aeb3388...` shown on both pages | Pass |
| 33 | Node not running | Approve with node stopped | Approval saved, `txHash` null, no crash | Approval saved, `txHash` null | Pass |

## Demo data and fresh install

| # | Test case | Input / action | Expected | Actual | Result |
|---|---|---|---|---|---|
| 34 | Demo data on first run | Delete `database/tracker.db`, start server | 3 records: Pending, Approved, Changes Requested | 3 records shown, stats 3 / 1 / 1 / 1 | Pass |
| 35 | Fresh clone install | Clone repo, `npm install`, `npm start` | Installs without errors, server starts, demo data shown | Server started, 3 demo records shown | Pass |

## Bugs found and fixed

### Bug 1: Approve shown on already-approved submissions

- **Symptom:** After approving a submission, the reviewer page still showed both Approve and Request changes on it.
- **Root cause:** `createReviewControls` in `reviewer.js` attached the same two buttons to every item regardless of its status.
- **Fix:** Buttons now depend on status. Approved shows Request changes only. Changes Requested shows Approve and Update feedback, with the existing feedback pre-filled. Pending shows both original actions.
- **Retest:** Test 29 and a visual check, pass.

### Bug 2: Server not responding after adding the router

- **Symptom:** Every API request failed with no HTTP status.
- **Root cause:** The server crashed on a missing module when `server.js` was saved before `routes/submissions.js` existed. `node --watch` did not restart when the file was added later.
- **Fix:** Restarted the server. The test helper was also changed to report connection failures.
- **Retest:** POST tests 1-8 pass.

### Bug 3: txHash missing from the API response

- **Symptom:** Approved records had no `txHash` field at all.
- **Root cause:** The `columns` constant in `database.js` was missing `tx_hash AS txHash`.
- **Fix:** Added the column alias.
- **Retest:** Test 32 passes.

### Bug 4: npm install failed on a fresh clone

- **Symptom:** `npm install` on a fresh clone failed with `node-gyp` errors ("Could not find any Visual Studio installation"), and `npm start` then failed with "Cannot find module 'express'".
- **Root cause:** `better-sqlite3@13.2.0` had no usable prebuilt Windows binary, so npm tried to compile it from source, which needs Visual Studio C++ tools.
- **Fix:** Pinned `better-sqlite3` to v12, which installs a prebuilt binary.
- **Retest:** A fresh clone from the pushed commit installs, starts and shows the 3 demo records.