const express = require('express');
const {
    createSubmission,
    getAllSubmissions,
    reviewSubmission,
    deleteSubmission,
} = require('../database/database');

const router = express.Router();

const TITLE_MAX_LENGTH = 120;
const SUMMARY_MAX_LENGTH = 500;
const URL_MAX_LENGTH = 200;
const FEEDBACK_MAX_LENGTH = 1000;

const REVIEW_STATUSES = ['Approved', 'Changes Requested'];

const GITHUB_HOSTS = ['github.com', 'www.github.com'];
const OWNER_PATTERN = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38}$/i;
const REPO_PATTERN = /^[a-z0-9._-]{1,100}$/i;

// Top-level GitHub pages that look like /owner/repo but are not repositories.
const RESERVED_OWNERS = new Set([
    'about', 'apps', 'codespaces', 'collections', 'enterprise', 'explore',
    'features', 'issues', 'login', 'marketplace', 'new', 'notifications',
    'orgs', 'organizations', 'pricing', 'pulls', 'search', 'settings',
    'sponsors', 'topics', 'trending',
]);

function validateText(value, label, maxLength) {
    if (typeof value !== 'string' || value.trim() === '') {
        return `${label} is required.`;
    }
    if (value.trim().length > maxLength) {
        return `${label} must be ${maxLength} characters or fewer.`;
    }
    return null;
}

function normalizeGithubRepoUrl(input) {
    let url;
    try {
        url = new URL(input);
    } catch {
        return null;
    }

    if (url.protocol !== 'https:' || !GITHUB_HOSTS.includes(url.hostname)) return null;
    if (url.port || url.username || url.password || url.search || url.hash) return null;

    const segments = url.pathname.replace(/\/$/, '').split('/').slice(1);
    if (segments.length !== 2) return null;

    const [owner, rawRepo] = segments;
    const repo = rawRepo.replace(/\.git$/i, '');

    if (!OWNER_PATTERN.test(owner) || RESERVED_OWNERS.has(owner.toLowerCase())) return null;
    if (!REPO_PATTERN.test(repo) || repo === '.' || repo === '..') return null;

    return `https://github.com/${owner}/${repo}`;
}

function validateSubmission(body) {
    const errors = {};

    const titleError = validateText(body.projectTitle, 'Project title', TITLE_MAX_LENGTH);
    if (titleError) errors.projectTitle = titleError;

    const summaryError = validateText(body.summary, 'Summary', SUMMARY_MAX_LENGTH);
    if (summaryError) errors.summary = summaryError;

    let githubUrl = null;
    const urlError = validateText(body.githubUrl, 'GitHub URL', URL_MAX_LENGTH);
    if (urlError) {
        errors.githubUrl = urlError;
    } else {
        githubUrl = normalizeGithubRepoUrl(body.githubUrl.trim());
        if (!githubUrl) {
            errors.githubUrl = 'Enter a valid GitHub repository URL, e.g. https://github.com/owner/repository.';
        }
    }

    if (Object.keys(errors).length > 0) return { errors };

    return {
        values: {
            projectTitle: body.projectTitle.trim(),
            githubUrl,
            summary: body.summary.trim(),
        },
    };
}

function parseId(value) {
    if (!/^[1-9]\d*$/.test(value)) return null;
    const id = Number(value);
    return Number.isSafeInteger(id) ? id : null;
}

function validateReview(body) {
    const errors = {};
    const { status, feedback } = body;

    if (!REVIEW_STATUSES.includes(status)) {
        errors.status = 'Status must be either "Approved" or "Changes Requested".';
    }

    let cleanFeedback = null;
    if (feedback !== undefined && feedback !== null && typeof feedback !== 'string') {
        errors.feedback = 'Feedback must be text.';
    } else if (typeof feedback === 'string') {
        cleanFeedback = feedback.trim() || null;
        if (cleanFeedback && cleanFeedback.length > FEEDBACK_MAX_LENGTH) {
            errors.feedback = `Feedback must be ${FEEDBACK_MAX_LENGTH} characters or fewer.`;
        }
    }

    if (status === 'Changes Requested' && !cleanFeedback && !errors.feedback) {
        errors.feedback = 'Feedback is required when requesting changes.';
    }

    if (Object.keys(errors).length > 0) return { errors };

    return { values: { status, feedback: cleanFeedback } };
}

router.get('/', (req, res) => {
    res.json(getAllSubmissions());
});

router.post('/', (req, res) => {
    const { errors, values } = validateSubmission(req.body ?? {});

    if (errors) {
        return res.status(400).json({ error: 'Please correct the highlighted fields.', fields: errors });
    }

    const submission = createSubmission(values);
    res.status(201).json(submission);
});

router.patch('/:id/review', (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
        return res.status(400).json({ error: 'Submission ID must be a positive whole number.' });
    }

    const { errors, values } = validateReview(req.body ?? {});
    if (errors) {
        return res.status(400).json({ error: 'Please correct the highlighted fields.', fields: errors });
    }

    const updated = reviewSubmission(id, values);
    if (!updated) {
        return res.status(404).json({ error: `Submission ${id} was not found.` });
    }

    res.json(updated);
});

router.delete('/:id', (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'Submission ID must be a positive whole number.' });
  }

  if (!deleteSubmission(id)) {
    return res.status(404).json({ error: `Submission ${id} was not found.` });
  }

  res.status(204).end();
});

module.exports = router;