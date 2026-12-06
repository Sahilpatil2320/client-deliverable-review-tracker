const path = require('path');
const Database = require('better-sqlite3');

const db = new Database(path.join(__dirname, 'tracker.db'));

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

const columns = `
  id,
  project_title AS projectTitle,
  github_url    AS githubUrl,
  summary,
  status,
  feedback,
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

const deleteStatement = db.prepare('DELETE FROM submissions WHERE id = ?');

const updateReviewStatement = db.prepare(`
  UPDATE submissions SET status = ?, feedback = ?, updated_at = ? WHERE id = ?
`);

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

function deleteSubmission(id) {
  return deleteStatement.run(id).changes > 0;
}

function reviewSubmission(id, { status, feedback }) {
  const result = updateReviewStatement.run(status, feedback, new Date().toISOString(), id);
  return result.changes === 0 ? null : getSubmissionById(id);
}

module.exports = {
  getAllSubmissions,
  getSubmissionById,
  createSubmission,
  reviewSubmission,
  deleteSubmission,
};