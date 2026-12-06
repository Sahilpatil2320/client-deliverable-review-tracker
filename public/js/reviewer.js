const listContainer = document.getElementById('submission-list');
const filtersContainer = document.getElementById('filters');
const toast = document.getElementById('toast');

const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'Pending', label: 'Pending' },
    { key: 'Approved', label: 'Approved' },
    { key: 'Changes Requested', label: 'Changes requested' },
];

let submissions = [];
let activeFilter = 'all';
let toastTimer;

function countByStatus(status) {
    return submissions.filter((submission) => submission.status === status).length;
}

function renderStats() {
    document.getElementById('stat-total').textContent = submissions.length;
    document.getElementById('stat-pending').textContent = countByStatus('Pending');
    document.getElementById('stat-approved').textContent = countByStatus('Approved');
    document.getElementById('stat-changes').textContent = countByStatus('Changes Requested');
}

function renderFilters() {
    filtersContainer.replaceChildren(
        ...FILTERS.map(({ key, label }) => {
            const count = key === 'all' ? submissions.length : countByStatus(key);
            const button = createElement('button', 'filter-button', `${label} (${count})`);
            button.type = 'button';
            button.setAttribute('aria-pressed', String(activeFilter === key));
            button.addEventListener('click', () => {
                activeFilter = key;
                render();
            });
            return button;
        })
    );
}

function showToast(type, text) {
    clearTimeout(toastTimer);
    toast.className = `toast is-${type}`;
    toast.textContent = text;
    toast.hidden = false;
    toastTimer = setTimeout(() => {
        toast.hidden = true;
    }, 4000);
}

async function sendReview(id, status, feedback) {
    return apiRequest(`/api/submissions/${id}/review`, {
        method: 'PATCH',
        body: JSON.stringify({ status, feedback }),
    });
}

function applyReview(updated) {
    submissions = submissions.map((submission) =>
        submission.id === updated.id ? updated : submission
    );
    render();
}

function createReviewControls(submission) {
    const wrapper = createElement('div', 'review-controls');

    const approveButton = createElement('button', 'button button-approve', 'Approve');
    approveButton.type = 'button';

    const changesLabel = submission.status === 'Changes Requested' ? 'Update feedback' : 'Request changes';
    const changesButton = createElement('button', 'button button-changes', changesLabel);
    changesButton.type = 'button';

    const actions = createElement('div', 'review-actions');
    if (submission.status !== 'Approved') actions.append(approveButton);
    actions.append(changesButton);

    const errorLine = createElement('p', 'review-error');
    errorLine.hidden = true;

    const form = createElement('form', 'review-form');
    form.noValidate = true;
    form.hidden = true;

    const textareaId = `feedback-${submission.id}`;
    const label = createElement('label', '', 'Feedback for the developer');
    label.htmlFor = textareaId;

    const textarea = createElement('textarea');
    textarea.id = textareaId;
    textarea.maxLength = 1000;
    const initialFeedback = submission.status === 'Changes Requested' ? submission.feedback || '' : '';
    textarea.value = initialFeedback;

    const fieldError = createElement('p', 'field-error');
    fieldError.id = `${textareaId}-error`;

    const sendButton = createElement('button', 'button button-primary', 'Send feedback');
    sendButton.type = 'submit';

    const cancelButton = createElement('button', 'button button-secondary', 'Cancel');
    cancelButton.type = 'button';

    const formActions = createElement('div', 'review-form-actions');
    formActions.append(sendButton, cancelButton);
    form.append(label, textarea, fieldError, formActions);

    const allButtons = [approveButton, changesButton, sendButton, cancelButton];

    function setBusy(busy, activeButton, busyText, idleText) {
        allButtons.forEach((button) => {
            button.disabled = busy;
        });
        activeButton.classList.toggle('is-loading', busy);
        activeButton.textContent = busy ? busyText : idleText;
    }

    function setFeedbackError(message) {
        form.classList.toggle('has-error', Boolean(message));
        fieldError.textContent = message || '';
    }

    function showError(message) {
        errorLine.textContent = message;
        errorLine.hidden = false;
    }

    approveButton.addEventListener('click', async () => {
        errorLine.hidden = true;
        setBusy(true, approveButton, 'Approving…', 'Approve');
        try {
            const updated = await sendReview(submission.id, 'Approved', '');
            applyReview(updated);
            showToast('success', `"${updated.projectTitle}" was approved.`);
        } catch (error) {
            setBusy(false, approveButton, '', 'Approve');
            showError(error.message);
        }
    });

    changesButton.addEventListener('click', () => {
        errorLine.hidden = true;
        form.hidden = false;
        textarea.focus();
    });

    cancelButton.addEventListener('click', () => {
        form.hidden = true;
        textarea.value = initialFeedback;
        setFeedbackError(null);
    });

    textarea.addEventListener('input', () => setFeedbackError(null));

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const feedback = textarea.value.trim();

        if (!feedback) {
            setFeedbackError('Feedback is required when requesting changes.');
            textarea.focus();
            return;
        }

        setBusy(true, sendButton, 'Sending…', 'Send feedback');
        try {
            const updated = await sendReview(submission.id, 'Changes Requested', feedback);
            applyReview(updated);
            showToast('success', `Changes requested for "${updated.projectTitle}".`);
        } catch (error) {
            setBusy(false, sendButton, '', 'Send feedback');
            if (error.fields?.feedback) setFeedbackError(error.fields.feedback);
            else showError(error.message);
        }
    });

    const deleteButton = createElement('button', 'button button-delete', 'Delete');
    deleteButton.type = 'button';
    actions.append(deleteButton);

    const confirmRow = createElement('div', 'delete-confirm');
    confirmRow.hidden = true;
    const confirmDelete = createElement('button', 'button button-danger', 'Yes, delete');
    confirmDelete.type = 'button';
    const keepButton = createElement('button', 'button button-secondary', 'Keep');
    keepButton.type = 'button';
    confirmRow.append(
        createElement('span', 'delete-confirm-text', 'Delete this submission permanently?'),
        confirmDelete,
        keepButton
    );

    deleteButton.addEventListener('click', () => {
        errorLine.hidden = true;
        form.hidden = true;
        actions.hidden = true;
        confirmRow.hidden = false;
    });

    keepButton.addEventListener('click', () => {
        confirmRow.hidden = true;
        actions.hidden = false;
    });

    confirmDelete.addEventListener('click', async () => {
        confirmDelete.disabled = true;
        keepButton.disabled = true;
        confirmDelete.classList.add('is-loading');
        try {
            await apiRequest(`/api/submissions/${submission.id}`, { method: 'DELETE' });
            submissions = submissions.filter((item) => item.id !== submission.id);
            render();
            showToast('success', `"${submission.projectTitle}" was deleted.`);
        } catch (error) {
            confirmDelete.disabled = false;
            keepButton.disabled = false;
            confirmDelete.classList.remove('is-loading');
            showError(error.message);
        }
    });

    wrapper.append(actions, confirmRow, form, errorLine);
    return wrapper;
}

function render() {
    renderStats();
    renderFilters();

    if (submissions.length === 0) {
        renderListStatus(listContainer, {
            title: 'No submissions yet',
            message: 'Submitted projects will appear here for review.',
        });
        return;
    }

    const visible =
        activeFilter === 'all'
            ? submissions
            : submissions.filter((submission) => submission.status === activeFilter);

    if (visible.length === 0) {
        renderListStatus(listContainer, {
            title: 'Nothing in this view',
            message: 'No submissions match the selected filter.',
        });
        return;
    }

    const list = createElement('ul', 'submission-list');
    list.append(
        ...visible.map((submission) => {
            const item = createSubmissionItem(submission);
            item.append(createReviewControls(submission));
            return item;
        })
    );
    listContainer.replaceChildren(list);
}

async function loadSubmissions() {
    renderListStatus(listContainer, { message: 'Loading submissions…' });
    try {
        submissions = await apiRequest('/api/submissions');
        render();
    } catch (error) {
        renderListStatus(listContainer, {
            title: "Couldn't load submissions",
            message: error.message,
            isError: true,
            onRetry: loadSubmissions,
        });
    }
}

loadSubmissions();