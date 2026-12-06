const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.join(__dirname, 'tracker.db');
const isNewDatabase = !fs.existsSync(dbPath);
const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS submissions (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    project_title TEXT NOT NULL,
    github_url    TEXT NOT NULL,
    summary       TEXT NOT NULL,
    status        TEXT NOT NULL DEFAULT 'Pending'
                  CHECK (status IN ('Pending', 'Approved', 'Changes Requested')),
    feedback      TEXT,
    created_at    TEXT NOT NULL,
    updated_at    TEXT NOT NULL
  )
`);

const existingColumns = db.prepare('PRAGMA table_info(submissions)').all().map((c) => c.name);
if (!existingColumns.includes('tx_hash')) {
  db.exec('ALTER TABLE submissions ADD COLUMN tx_hash TEXT');
}

if (isNewDatabase) {
  const daysAgo = (days) => new Date(Date.now() - days * 86400000).toISOString();
  const insertDemo = db.prepare(`
    INSERT INTO submissions
      (project_title, github_url, summary, status, feedback, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const demoData = [
    ['Inventory Dashboard', 'https://github.com/nodejs/node', 'Stock tracking dashboard with low-stock alerts.', 'Pending', null, daysAgo(1), daysAgo(1)],
    ['Customer Portal', 'https://github.com/expressjs/cors', 'Login and account pages for the customer portal.', 'Approved', null, daysAgo(3), daysAgo(2)],
    ['Order API', 'https://github.com/expressjs/express', 'REST API for order processing.', 'Changes Requested', 'Add setup instructions to the README and handle empty form input.', daysAgo(4), daysAgo(3)],
  ];

  db.transaction((rows) => rows.forEach((row) => insertDemo.run(...row)))(demoData);
}

const columns = `
  id,
  project_title AS projectTitle,
  github_url    AS githubUrl,
  summary,
  status,
  feedback,
  tx_hash       AS txHash,
  created_at    AS createdAt,
  updated_at    AS updatedAt
`;

const insertStatement = db.prepare(`
  INSERT INTO submissions (project_title, github_url, summary, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?)
`);

const selectAllStatement = db.prepare(`
  SELECT ${columns} FROM submissions ORDER BY created_at DESC, id DESC
`);

const selectByIdStatement = db.prepare(`
  SELECT ${columns} FROM submissions WHERE id = ?
`);

const updateReviewStatement = db.prepare(`
  UPDATE submissions SET status = ?, feedback = ?, updated_at = ?, tx_hash = NULL WHERE id = ?
`);

const updateTxStatement = db.prepare('UPDATE submissions SET tx_hash = ? WHERE id = ?');

function getSubmissionById(id) {
  return selectByIdStatement.get(id) ?? null;
}

function getAllSubmissions() {
  return selectAllStatement.all();
}

function createSubmission({ projectTitle, githubUrl, summary }) {
  const now = new Date().toISOString();
  const result = insertStatement.run(projectTitle, githubUrl, summary, now, now);
  return getSubmissionById(result.lastInsertRowid);
}

function reviewSubmission(id, { status, feedback }) {
  const result = updateReviewStatement.run(status, feedback, new Date().toISOString(), id);
  return result.changes === 0 ? null : getSubmissionById(id);
}

function saveTxHash(id, txHash) {
  updateTxStatement.run(txHash, id);
  return getSubmissionById(id);
}

module.exports = {
  getAllSubmissions,
  getSubmissionById,
  createSubmission,
  reviewSubmission,
  saveTxHash,
};