(() => {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('[data-profile-wizard]').forEach(form => {
    const steps = [...form.querySelectorAll('[data-wizard-step]')];
    const stepItems = [...form.querySelectorAll('.wizard-step-list li')];
    const label = form.querySelector('[data-step-label]');
    const count = form.querySelector('[data-step-count]');
    const progressCount = form.querySelector('[data-progress-count]');
    const progressBar = form.querySelector('[data-progress-bar]');
    const errorBox = form.querySelector('[data-wizard-error]');
    const loadingBox = form.querySelector('[data-matching-loading]');
    const submitButton = form.querySelector('[data-submit-button]');
    const budget = form.querySelector('[data-summary-budget]');
    const subjectOther = form.querySelector('[data-summary-other-subject]');
    const languageOther = form.querySelector('[data-summary-other-language]');
    const labels = ['Study goals', 'Learning preferences', 'Schedule'];
    let active = 0;

    const checkedValues = selector => [...form.querySelectorAll(`${selector}:checked`)].map(input => input.value).filter(value => value !== 'Other');
    const setOutput = (selector, value, fallback) => {
      const output = document.querySelector(selector);
      if (output) output.textContent = value || fallback;
    };
    const showError = message => {
      errorBox.textContent = message;
      errorBox.hidden = false;
      errorBox.focus({preventScroll: true});
    };
    const clearError = () => { errorBox.hidden = true; errorBox.textContent = ''; };
    const setStep = (index, focus = true) => {
      active = Math.max(0, Math.min(index, steps.length - 1));
      steps.forEach((step, i) => {
        step.hidden = i !== active;
        step.classList.toggle('is-active', i === active);
      });
      stepItems.forEach((item, i) => {
        if (i === active) item.setAttribute('aria-current', 'step');
        else item.removeAttribute('aria-current');
        if (i < active) item.classList.add('wizard-complete');
        else item.classList.remove('wizard-complete');
      });
      if (label) label.textContent = labels[active];
      if (count) count.textContent = `Step ${active + 1} of ${steps.length}`;
      if (progressCount) progressCount.textContent = `${active + 1} / ${steps.length}`;
      if (progressBar) progressBar.style.width = `${((active + 1) / steps.length) * 100}%`;
      if (budget) budget.required = active === 0;
      clearError();
      if (focus) {
        steps[active].querySelector('h2')?.focus({preventScroll: true});
        steps[active].scrollIntoView({behavior: reduced ? 'auto' : 'smooth', block: 'start'});
      }
    };
    const updateSummary = () => {
      const subjects = checkedValues('[data-summary-subject]');
      const subjectText = [...subjects, ...(form.querySelector('[name="subjects"][value="Other"]:checked') && subjectOther?.value.trim() ? [subjectOther.value.trim()] : [])];
      setOutput('[data-summary-subjects]', subjectText.join(', '), 'Choose a subject');
      setOutput('[data-summary-level-output]', form.querySelector('[data-summary-level]')?.value, 'Choose a level');
      const budgetValue = Number(budget?.value || 0);
      setOutput('[data-summary-budget-output]', budgetValue > 0 ? `MUR ${budgetValue.toLocaleString()} / hour` : '', 'Add your budget');
      const languages = checkedValues('[data-summary-language]');
      if (form.querySelector('[name="languages"][value="Other"]:checked') && languageOther?.value.trim()) languages.push(languageOther.value.trim());
      setOutput('[data-summary-languages]', languages.join(', '), 'Any language');
      const gender = form.querySelector('[data-summary-gender]:checked')?.closest('label')?.innerText.trim() || 'No preference';
      const formats = checkedValues('[data-summary-format]');
      setOutput('[data-summary-vibe]', [gender, ...formats].join(' · '), 'Choose what feels right');
      const times = checkedValues('[data-summary-availability]');
      setOutput('[data-summary-availability-output]', times.length ? `${times.slice(0, 2).join(', ')}${times.length > 2 ? ` + ${times.length - 2} more` : ''}` : '', 'Choose your times');
      setOutput('[data-summary-goal-output]', form.querySelector('[data-summary-goal]')?.value, 'Choose a goal');
      form.querySelector('[data-other-subject-wrap]')?.classList.toggle('is-visible', Boolean(form.querySelector('[name="subjects"][value="Other"]:checked')));
      form.querySelector('[data-other-language-wrap]')?.classList.toggle('is-visible', Boolean(form.querySelector('[name="languages"][value="Other"]:checked')));
    };

    form.querySelectorAll('[data-wizard-next]').forEach(button => button.addEventListener('click', () => {
      if (active === 0) {
        if (!form.checkValidity()) { form.reportValidity(); return; }
        if (!form.querySelector('[name="subjects"]:checked')) { showError('Choose at least one subject so we can find relevant tutors.'); return; }
        if (form.querySelector('[name="subjects"][value="Other"]:checked') && !subjectOther?.value.trim()) { showError('Add the subject or topic you have in mind.'); subjectOther?.focus(); return; }
      }
      setStep(active + 1);
    }));
    form.querySelectorAll('[data-wizard-prev]').forEach(button => button.addEventListener('click', () => setStep(active - 1)));
    form.addEventListener('submit', event => {
      if (active < steps.length - 1) {
        event.preventDefault();
        if (active === 0) {
          if (!form.checkValidity()) { form.reportValidity(); return; }
          if (!form.querySelector('[name="subjects"]:checked')) { showError('Choose at least one subject so we can find relevant tutors.'); return; }
          if (form.querySelector('[name="subjects"][value="Other"]:checked') && !subjectOther?.value.trim()) { showError('Add the subject or topic you have in mind.'); subjectOther?.focus(); return; }
        }
        setStep(active + 1);
        return;
      }
      const missingSubjects = !form.querySelector('[name="subjects"]:checked');
      const invalidBudget = !budget?.value || Number(budget.value) <= 0;
      const missingOtherSubject = form.querySelector('[name="subjects"][value="Other"]:checked') && !subjectOther?.value.trim();
      const missingAvailability = !form.querySelector('[name="availability"]:checked');
      if (missingSubjects || invalidBudget || missingOtherSubject) {
        event.preventDefault();
        setStep(0);
        if (missingSubjects) showError('Choose at least one subject so we can find relevant tutors.');
        else if (missingOtherSubject) { showError('Add the subject or topic you have in mind.'); subjectOther?.focus(); }
        else { budget.required = true; budget?.reportValidity(); }
      } else if (missingAvailability) {
        event.preventDefault();
        setStep(2);
        showError('Choose at least one time that usually works for you.');
      } else {
        if (loadingBox) loadingBox.hidden = false;
        form.setAttribute('aria-busy', 'true');
        if (submitButton) {
          submitButton.disabled = true;
          submitButton.innerHTML = '<span class="button-spinner" aria-hidden="true"></span> Finding your tutors…';
        }
      }
    });
    form.addEventListener('input', updateSummary);
    form.addEventListener('change', updateSummary);
    const requestedStep = Number(new URLSearchParams(window.location.search).get('step'));
    setStep(Number.isInteger(requestedStep) && requestedStep >= 1 && requestedStep <= steps.length ? requestedStep - 1 : 0, false);
    updateSummary();
  });
  document.querySelectorAll('[data-motion-toggle]').forEach(button => button.addEventListener('click', () => {
    const canvas = button.closest('.home-canvas');
    const paused = canvas.classList.toggle('motion-paused');
    button.setAttribute('aria-pressed', String(paused));
    button.innerHTML = paused ? '<span aria-hidden="true">▶</span> Play animation' : '<span aria-hidden="true">Ⅱ</span> Pause animation';
  }));
  const cards = document.querySelectorAll('[data-reveal]');
  if (!reduced && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), {threshold: 0.08});
    cards.forEach(card => { card.classList.add('will-reveal'); observer.observe(card); });
  }
  let toastTimer;
  document.querySelectorAll('.save-tutor-form').forEach(form => form.addEventListener('submit', async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    if (button.disabled) return;
    button.disabled = true;
    try {
      const response = await fetch(form.action, {method: 'POST', headers: {'Accept': 'application/json'}, credentials: 'same-origin'});
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) throw new Error('save failed');
      const result = await response.json();
      button.classList.toggle('is-saved', result.saved);
      button.setAttribute('aria-pressed', String(result.saved));
      button.setAttribute('aria-label', `${result.saved ? 'Unsave' : 'Save'} ${button.dataset.name}`);
      button.querySelector('span').textContent = result.saved ? '♥' : '♡';
      button.classList.remove('heart-pop'); void button.offsetWidth; button.classList.add('heart-pop');
      const toast = document.querySelector('.save-toast');
      if (toast) { toast.textContent = result.saved ? '♥ Added to your saved tutors' : 'Removed from your saved tutors'; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600); }
    } catch { form.submit(); } finally { button.disabled = false; }
  }));
  const celebration = [...document.querySelectorAll('.flash-success')].some(el => /Booking request sent|Demo payment recorded/.test(el.textContent));
  if (celebration && !reduced) {
    const party = document.createElement('div'); party.className = 'celebration'; party.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 24; i++) { const piece = document.createElement('i'); piece.style.setProperty('--x', `${Math.random()*100}vw`); piece.style.setProperty('--delay', `${Math.random()*.6}s`); piece.style.setProperty('--colour', ['#f26922','#b5a0e6','#8dcbb5','#82bde1'][i%4]); party.appendChild(piece); }
    document.body.appendChild(party); setTimeout(() => party.remove(), 3400);
  }
})();
