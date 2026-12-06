const form = document.getElementById('submission-form');
const submitButton = document.getElementById('submit-button');
const formMessage = document.getElementById('form-message');
const summaryCount = document.getElementById('summary-count');
const listContainer = document.getElementById('submission-list');
const countLabel = document.getElementById('submission-count');

const FIELD_LABELS = { projectTitle: 'Project title', githubUrl: 'GitHub URL', summary: 'Summary' };
const FIELD_LIMITS = { projectTitle: 120, githubUrl: 200, summary: 500 };
const GITHUB_REPO_PATTERN = /^https:\/\/(www\.)?github\.com\/[\w.-]+\/[\w.-]+\/?$/i;

let submissions = [];
let listLoaded = false;
let isSubmitting = false;

function getFormValues() {
  return {
    projectTitle: form.elements.projectTitle.value.trim(),
    githubUrl: form.elements.githubUrl.value.trim(),
    summary: form.elements.summary.value.trim(),
  };
}

function validateForm(values) {
  const errors = {};

  for (const [field, label] of Object.entries(FIELD_LABELS)) {
    if (!values[field]) {
      errors[field] = `${label} is required.`;
    } else if (values[field].length > FIELD_LIMITS[field]) {
      errors[field] = `${label} must be ${FIELD_LIMITS[field]} characters or fewer.`;
    }
  }

  if (!errors.githubUrl && !GITHUB_REPO_PATTERN.test(values.githubUrl)) {
    errors.githubUrl = 'Enter a valid GitHub repository URL, e.g. https://github.com/owner/repository.';
  }

  return errors;
}

function setFieldError(field, message) {
  const input = form.elements[field];
  input.closest('.field').classList.toggle('has-error', Boolean(message));
  input.setAttribute('aria-invalid', message ? 'true' : 'false');
  document.getElementById(`${field}-error`).textContent = message || '';
}

function showFieldErrors(errors) {
  const fields = Object.keys(FIELD_LABELS);
  fields.forEach((field) => setFieldError(field, errors[field]));

  const firstInvalid = fields.find((field) => errors[field]);
  if (firstInvalid) form.elements[firstInvalid].focus();
}

function showFormMessage(type, text) {
  formMessage.className = `form-message is-${type}`;
  formMessage.textContent = text;
  formMessage.hidden = false;
}

function hideFormMessage() {
  formMessage.hidden = true;
  formMessage.textContent = '';
}

function setSubmitting(submitting) {
  isSubmitting = submitting;
  submitButton.disabled = submitting;
  submitButton.classList.toggle('is-loading', submitting);
  submitButton.textContent = submitting ? 'Submitting…' : 'Submit for review';
  form.setAttribute('aria-busy', String(submitting));
}

function updateSummaryCount() {
  const length = form.elements.summary.value.length;
  summaryCount.textContent = `${length} / ${FIELD_LIMITS.summary}`;
  summaryCount.classList.toggle('is-near-limit', length >= FIELD_LIMITS.summary * 0.9);
}

function renderSubmissions() {
  countLabel.textContent = submissions.length ? `${submissions.length} total` : '';

  if (submissions.length === 0) {
    renderListStatus(listContainer, {
      title: 'No submissions yet',
      message: 'Projects you submit will appear here along with their review status.',
    });
    return;
  }

  const list = createElement('ul', 'submission-list');
  list.append(...submissions.map((submission) => createSubmissionItem(submission)));
  listContainer.replaceChildren(list);
}

async function loadSubmissions({ silent = false } = {}) {
  if (!silent) renderListStatus(listContainer, { message: 'Loading submissions…' });

  try {
    submissions = await apiRequest('/api/submissions');
    listLoaded = true;
    renderSubmissions();
  } catch (error) {
    if (silent && listLoaded) return;

    countLabel.textContent = '';
    renderListStatus(listContainer, {
      title: "Couldn't load submissions",
      message: error.message,
      isError: true,
      onRetry: () => loadSubmissions(),
    });
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (isSubmitting) return;

  hideFormMessage();
  const values = getFormValues();
  const errors = validateForm(values);
  showFieldErrors(errors);
  if (Object.keys(errors).length > 0) return;

  setSubmitting(true);

  try {
    const created = await apiRequest('/api/submissions', {
      method: 'POST',
      body: JSON.stringify(values),
    });

    form.reset();
    updateSummaryCount();
    showFormMessage('success', `"${created.projectTitle}" was submitted and is pending review.`);

    if (listLoaded) {
      submissions.unshift(created);
      renderSubmissions();
    } else {
      loadSubmissions();
    }
  } catch (error) {
    if (error.fields) showFieldErrors(error.fields);
    showFormMessage('error', error.message);
  } finally {
    setSubmitting(false);
  }
});

form.addEventListener('input', (event) => {
  const field = event.target.name;
  if (field in FIELD_LABELS) setFieldError(field, null);
  if (field === 'summary') updateSummaryCount();
});

// Pick up reviews made in another tab when the developer switches back.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') loadSubmissions({ silent: true });
});

loadSubmissions();