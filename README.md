# Client Deliverable Review Tracker

A small internal web app for a remote software team. Developers submit GitHub repository links for their project deliverables, and reviewers approve them or request changes with feedback. Everything is stored in SQLite, so nothing gets lost in chat.

## Problem

Deliverable links are shared in chat, and nobody can tell which ones are pending, approved, or need changes. This app keeps one shared record with a clear status for each submission.

## Features

- Developer page: submit a title, GitHub repository URL and summary, then see every submission with its status and reviewer feedback
- Reviewer page: see all submissions, open the repository, approve, or request changes (feedback is mandatory)
- New submissions start as Pending automatically
- Summary statistics (total, pending, approved, changes requested) calculated from database records
- Status filters on the reviewer page
- Client-side and server-side validation, including strict GitHub repository URL checks
- Loading, success, error and empty states
- Responsive layout for desktop, tablet and mobile
- Optional Web3 extension: when a submission is approved, a SHA-256 hash of it is recorded on a local Hardhat blockchain and the transaction ID is shown on both pages

## Tech stack

- Frontend: HTML5, CSS3, vanilla JavaScript
- Backend: Node.js, Express
- Database: SQLite (better-sqlite3)

## Project structure

```
client-deliverable-review-tracker/
├── database/
│   └── database.js        SQLite connection, table creation, queries
├── routes/
│   └── submissions.js     API routes and validation
├── public/
│   ├── index.html         Developer page
│   ├── reviewer.html      Reviewer page
│   ├── css/style.css
│   └── js/
│       ├── shared.js      Shared helpers (API calls, rendering)
│       ├── developer.js
│       └── reviewer.js
├── server.js
├── package.json
├── README.md
├── hardhat.config.js
├── blockchain.js
└── TEST_LOG.md
```

## Prerequisites

- Node.js 20 or newer
- npm
- Git

## Installation and running

```bash
git clone https://github.com/Sahilpatil2320/client-deliverable-review-tracker.git
cd client-deliverable-review-tracker
npm install
npm start
```

The database file (`database/tracker.db`) is created automatically on first start. For auto-restart while developing, use `npm run dev`.

On first start the database is created with three demo submissions. To reset it, stop the server and delete `database/tracker.db`.

## Application URLs

- Developer page: http://localhost:3000
- Reviewer page: http://localhost:3000/reviewer.html

## API

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/submissions` | Create a submission. Body: `projectTitle`, `githubUrl`, `summary`. Status is set to Pending. Returns 201. |
| GET | `/api/submissions` | List all submissions, newest first. |
| PATCH | `/api/submissions/:id/review` | Body: `status` (`Approved` or `Changes Requested`) and `feedback` (required for Changes Requested). Returns the updated record. |

Errors return JSON: 400 for validation failures (with per-field messages), 404 for unknown IDs, 500 for unexpected errors.

## Database

A single SQLite table, `submissions`, stored in `database/tracker.db` (ignored by Git).

| Column | Type |
|---|---|
| id | INTEGER PRIMARY KEY AUTOINCREMENT |
| project_title | TEXT NOT NULL |
| github_url | TEXT NOT NULL |
| summary | TEXT NOT NULL |
| status | TEXT NOT NULL DEFAULT 'Pending' (Pending, Approved or Changes Requested) |
| feedback | TEXT |
| created_at | TEXT (ISO timestamp) |
| updated_at | TEXT (ISO timestamp) |
| tx_hash | TEXT (transaction ID of the approval, optional) |

## How to test

**Developer workflow**
1. Open http://localhost:3000.
2. Submit title `Demo Project`, URL `https://github.com/expressjs/express`, and any summary.
3. The new item appears at the top with a Pending badge.
4. Try submitting an empty form or `https://gitlab.com/a/b` to see validation errors.

**Approved workflow**
1. Open http://localhost:3000/reviewer.html.
2. Click Approve on a Pending item.
3. The badge turns Approved, the stats update, and the developer page shows the same status.

**Changes Requested workflow**
1. On the reviewer page, click Request changes on an item.
2. Click Send feedback with the box empty: an error is shown and nothing changes.
3. Enter feedback and send it. The badge turns Changes Requested, and the feedback appears on both pages.

**Database persistence**
1. Stop the server with Ctrl+C and start it again with `npm start`.
2. Reload either page: all submissions, statuses and feedback are still there.

## Optional Web3 extension

Approving a submission records its SHA-256 hash as a transaction on a local Hardhat node, and the transaction ID is stored in the `tx_hash` column and shown on both pages.

To use it, run the local chain in a second terminal before approving:

```bash
npx hardhat node
```

If the node is not running, approvals still work, but no transaction ID is recorded. The app does not depend on the blockchain.

If approvals show no transaction ID, check that `npx hardhat node` is still running in its own terminal. Items approved before the node was started will not have an ID, so click Request changes and then Approve again to record one.

## Known limitations

- There is no login: anyone can use the developer and reviewer pages, and the developer page lists all submissions.
- The app checks that a URL has the form `github.com/owner/repository`, but does not check that the repository exists.
- A reviewer can change a previous decision, and the earlier feedback is overwritten (no review history).
- Submissions cannot be edited or deleted after they are created.
- The local Hardhat chain resets when the node restarts, so stored transaction IDs from earlier runs no longer exist on the chain.
- The demo submissions have no transaction ID until they are approved while the node is running.