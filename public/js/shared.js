class ApiError extends Error {
    constructor(message, status = 0, fields = null) {
        super(message);
        this.status = status;
        this.fields = fields;
    }
}

async function apiRequest(path, options = {}) {
    let response;
    try {
        response = await fetch(path, {
            ...options,
            headers: { 'Content-Type': 'application/json', ...options.headers },
        });
    } catch {
        throw new ApiError('Could not reach the server. Check that it is running and try again.');
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new ApiError(
            data?.error || `Request failed with status ${response.status}.`,
            response.status,
            data?.fields || null
        );
    }

    return data;
}

const STATUS_CLASSES = {
    'Pending': 'status-pending',
    'Approved': 'status-approved',
    'Changes Requested': 'status-changes',
};

const EXTERNAL_LINK_ICON =
    '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">' +
    '<path d="M9 3h4v4M13 3 7 9M11 9.5V13H3V5h3.5"/></svg>';

const dateFormatter = new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
});

function formatDate(isoString) {
    return dateFormatter.format(new Date(isoString));
}

function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
}

function createStatusBadge(status) {
    return createElement('span', `status-badge ${STATUS_CLASSES[status] || ''}`, status);
}

function createRepoLink(url) {
    const link = createElement('a', 'repo-link', url.replace(/^https:\/\//, ''));
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.insertAdjacentHTML('beforeend', EXTERNAL_LINK_ICON);
    link.append(createElement('span', 'sr-only', '(opens in a new tab)'));
    return link;
}

function createSubmissionItem(submission) {
    const item = createElement('li', 'submission');
    item.dataset.id = submission.id;

    const header = createElement('div', 'submission-header');
    header.append(
        createElement('h3', 'submission-title', submission.projectTitle),
        createStatusBadge(submission.status)
    );

    item.append(
        header,
        createRepoLink(submission.githubUrl),
        createElement('p', 'submission-summary', submission.summary)
    );

    if (submission.feedback) {
        const isChanges = submission.status === 'Changes Requested';
        const feedback = createElement('div', isChanges ? 'feedback is-changes' : 'feedback');
        feedback.append(
            createElement('p', 'feedback-label', 'Reviewer feedback'),
            createElement('p', 'feedback-text', submission.feedback)
        );
        item.append(feedback);
    }

    if (submission.txHash) {
        const chain = createElement('div', 'feedback');
        chain.append(
            createElement('p', 'feedback-label', 'Blockchain transaction ID'),
            createElement('p', 'feedback-text tx-hash', submission.txHash)
        );
        item.append(chain);
    }

    let meta = `Submitted ${formatDate(submission.createdAt)}`;
    if (submission.updatedAt !== submission.createdAt) {
        meta += ` · Reviewed ${formatDate(submission.updatedAt)}`;
    }
    item.append(createElement('p', 'submission-meta', meta));

    return item;
}

function renderListStatus(container, { title, message, isError = false, onRetry = null }) {
    const box = createElement('div', isError ? 'list-status is-error' : 'list-status');
    if (title) box.append(createElement('p', 'list-status-title', title));
    if (message) box.append(createElement('p', '', message));

    if (onRetry) {
        const retryButton = createElement('button', 'button button-secondary', 'Try again');
        retryButton.type = 'button';
        retryButton.addEventListener('click', onRetry);
        box.append(retryButton);
    }

    container.replaceChildren(box);
}