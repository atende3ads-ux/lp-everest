(() => {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Header sólido ao rolar */
  const header = document.querySelector('[data-header]');
  const setHeader = () => header.classList.toggle('is-solid', window.scrollY > 40);
  setHeader();
  window.addEventListener('scroll', setHeader, { passive: true });

  /* Entrada das partes de cada seção, em cascata */
  const items = [...document.querySelectorAll('.reveal')];
  if (!('IntersectionObserver' in window) || reduce) {
    items.forEach((el) => el.classList.add('is-in'));
  } else {
    const groups = new Map();
    items.forEach((el) => {
      const parent = el.parentElement;
      const idx = groups.get(parent) || 0;
      el.style.setProperty('--d', `${Math.min(idx, 6) * 80}ms`);
      groups.set(parent, idx + 1);
    });
    const show = (el) => { el.classList.add('is-in'); io.unobserve(el); };
    const io = new IntersectionObserver((entries) => {
      let any = false;
      entries.forEach((entry) => {
        if (entry.isIntersecting) { show(entry.target); any = true; }
      });
      /* Saltos por âncora pulam itens: o que já ficou acima da tela aparece sem animar */
      if (any) items.forEach((el) => {
        if (!el.classList.contains('is-in') && el.getBoundingClientRect().bottom < 0) show(el);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach((el) => io.observe(el));
  }

  /* FAQ: um item aberto por vez */
  const faqItems = [...document.querySelectorAll('.faq details')];
  faqItems.forEach((d) => {
    d.addEventListener('toggle', () => {
      if (d.open) faqItems.forEach((o) => { if (o !== d) o.open = false; });
    });
  });

  /* CTAs das soluções pré-marcam a frente no formulário */
  const form = document.getElementById('lead-form');
  document.querySelectorAll('[data-frente]').forEach((link) => {
    link.addEventListener('click', () => {
      const value = link.getAttribute('data-frente');
      const box = form.querySelector(`input[name="frente"][value="${value}"]`);
      if (box) box.checked = true;
    });
  });
  document.querySelectorAll('[data-focus-field]').forEach((link) => {
    link.addEventListener('click', () => {
      const field = document.getElementById(link.getAttribute('data-focus-field'));
      if (field) setTimeout(() => field.focus({ preventScroll: true }), reduce ? 0 : 650);
    });
  });

  /* Máscara simples de telefone */
  const phone = document.getElementById('telefone');
  phone.addEventListener('input', () => {
    const d = phone.value.replace(/\D/g, '').slice(0, 11);
    let out = d;
    if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 6) out = `(${d.slice(0, 2)}) ${d.slice(2, d.length - 4)}-${d.slice(-4)}`;
    if (d.startsWith('0800')) out = d.replace(/^(\d{4})(\d{3})(\d{0,4}).*/, '$1 $2 $3').trim();
    phone.value = out;
  });

  /* Validação e envio (protótipo: sem integração; ver README) */
  const messages = {
    valueMissing: 'Preencha este campo.',
    typeMismatch: 'Informe um e-mail válido.',
  };
  const showError = (input) => {
    const field = input.closest('.field');
    if (!field) return;
    let msg = field.querySelector('.field-error');
    if (input.validity.valid) {
      field.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      if (msg) msg.remove();
      return;
    }
    field.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    if (!msg) {
      msg = document.createElement('span');
      msg.className = 'field-error';
      msg.id = `${input.id}-erro`;
      field.appendChild(msg);
      input.setAttribute('aria-describedby', msg.id);
    }
    msg.textContent = input.validity.typeMismatch ? messages.typeMismatch : messages.valueMissing;
  };
  form.querySelectorAll('input[required], select[required]').forEach((input) => {
    input.addEventListener('blur', () => showError(input));
    input.addEventListener('input', () => { if (input.closest('.field').classList.contains('is-invalid')) showError(input); });
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const required = [...form.querySelectorAll('input[required], select[required]')];
    required.forEach(showError);
    const firstInvalid = required.find((i) => !i.validity.valid);
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }
    const data = Object.fromEntries(new FormData(form).entries());
    ['frente', 'ambiente', 'motivo'].forEach((k) => { data[k] = new FormData(form).getAll(k); });
    window.dispatchEvent(new CustomEvent('everest:lead', { detail: data }));
    form.querySelector('[data-form-fields]').hidden = true;
    const ok = form.querySelector('[data-form-success]');
    ok.hidden = false;
    ok.focus();
  });
})();
