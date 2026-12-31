const contactModal = document.getElementById('contactModal');
const leadForm = document.getElementById('leadForm');
const submitEnquiry = leadForm.querySelector('button[type="submit"]');
const result = document.getElementById('contact-result');
const modalTitle = document.getElementById('modalTitle');
const defaultTitle = modalTitle.textContent;
let submissionId;
let returnTo;

const interest = leadForm.elements.interest;
const pilotOption = Array.from(interest.options).find(option => option.value.startsWith('ATREIN API Intelligence'));
let previousInterest;

function openPilot() {
  if (!leadForm.hidden && !submitEnquiry.disabled) {
    previousInterest = interest.value;
    interest.value = pilotOption.value;
    submissionId = undefined;
    modalTitle.textContent = 'Discuss an API Intelligence pilot';
  }
  openModal();
}
document.getElementById('api-pilot').addEventListener('click', event => {
  event.preventDefault();
  openPilot();
});
if (location.hash === '#api-pilot') {
  // Let the browser finish navigating to the fragment before focusing the form.
  window.addEventListener('pageshow', () => requestAnimationFrame(() => {
    history.replaceState(null, '', '#api-intelligence');
    document.getElementById('api-intelligence').scrollIntoView({behavior:'instant'});
    document.getElementById('api-pilot').focus({preventScroll:true});
    openPilot();
  }), {once:true});
}

function openModal() {
  returnTo = document.activeElement;
  contactModal.classList.add('open');
  contactModal.querySelector('.modalbox').scrollTop = 0;
  (leadForm.hidden ? result : leadForm.elements.name).focus({preventScroll:true});
}
function closeModal() {
  contactModal.classList.remove('open');
  if (previousInterest !== undefined) {
    if (!leadForm.hidden && interest.value === pilotOption.value) interest.value = previousInterest;
    previousInterest = undefined;
    modalTitle.textContent = defaultTitle;
  }
  if (leadForm.hidden) {
    leadForm.hidden = false;
    modalTitle.textContent = defaultTitle;
    result.textContent = '';
  }
  returnTo?.focus({preventScroll:true});
}
contactModal.addEventListener('click', event => {
  if (event.target === contactModal) closeModal();
});
contactModal.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeModal();
  if (event.key !== 'Tab') return;
  const first = contactModal.querySelector('.close');
  const last = contactModal.querySelector('a');
  if (event.shiftKey && (document.activeElement === first || document.activeElement === result)) {
    event.preventDefault();
    (document.activeElement === result && !leadForm.hidden ? submitEnquiry : last).focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
leadForm.addEventListener('input', () => {
  submissionId = undefined;
  result.textContent = '';
});
leadForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (submitEnquiry.disabled || leadForm.hidden) return;
  const fields = Object.fromEntries(new FormData(leadForm));
  const controls = Array.from(leadForm.elements);
  controls.forEach(el => el.disabled = true);
  submitEnquiry.textContent = 'Sending…';
  result.textContent = '';
  result.className = '';
  try {
    submissionId ||= crypto.randomUUID();
    const response = await fetch(leadForm.action, {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({...fields,id:submissionId}), signal:AbortSignal.timeout(15000)
    });
    if (response.ok && (await response.json()).saved === true) {
      leadForm.reset();
      submissionId = undefined;
      leadForm.hidden = true;
      modalTitle.textContent = 'Thank you for getting in touch.';
      result.textContent = 'Your enquiry has been received. Our team will reply to your email.';
    } else {
      if (response.status === 409) submissionId = undefined;
      result.className = 'error';
      result.textContent = response.status === 429 ? 'Too many attempts. Please try again later or email us directly.'
        : response.status === 400 ? 'Check your name and email address, then try again.'
        : 'We couldn’t save your enquiry. Please retry or email us directly.';
    }
  } catch {
    result.className = 'error';
    result.textContent = 'We couldn’t confirm receipt. Retry with the same details or email us directly.';
  } finally {
    controls.forEach(el => el.disabled = false);
    submitEnquiry.textContent = 'Send enquiry ↗';
    if (contactModal.classList.contains('open')) result.focus();
  }
});
