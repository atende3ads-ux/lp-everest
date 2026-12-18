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

  /* ---------- Formulário em etapas ---------- */
  const form = document.getElementById('lead-form');
  if (document.body.hasAttribute('data-production-pending')) {
    form.querySelector('[data-form-pending]').hidden = false;
    return;
  }
  const leadEndpoint = form.dataset.endpoint || '';
  if (leadEndpoint) {
    form.querySelector('[data-preview-note]').hidden = true;
    form.querySelector('[data-production-note]').hidden = false;
  }
  const submitStatus = form.querySelector('[data-submit-status]');
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = false;
  const steps = [...form.querySelectorAll('.form-step')];
  const total = steps.length;
  const statusEl = form.querySelector('[data-climb-status]');
  const fill = form.querySelector('[data-climb-fill]');
  const peakFill = form.querySelector('[data-peak-fill]');
  /* Progresso mostrado: já começa andado e acelera no início, sem revelar quantas etapas faltam */
  const progress = [0.2, 0.5, 0.68, 0.84, 0.94];
  const cheers = ['', '', '', 'Quase lá', 'Falta só isto'];
  const greet = form.querySelector('[data-greet]');
  let current = 0;
  let submitting = false;
  let leadId = null;
  let revision = 0;
  let saveTimer = null;
  let completed = false;

  const phone = document.getElementById('telefone');
  const limits = { nome: 120, empresa: 180, email: 254, telefone: 32, cargo: 120, cenario: 2000 };
  const encoder = new TextEncoder();
  const normalize = (value) => value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ' ').trim();

  const validPhone = (value) => {
    if (!/^\+?[0-9() -]+$/.test(value)) return false;
    let digits = value.replace(/\D/g, '');
    if (digits.length > 11 && digits.startsWith('55')) digits = digits.slice(2);
    else if (value.startsWith('+')) return false;
    return /^(?:1[1-9]|[2-9]\d)9?\d{8}$/.test(digits) && !/^(\d)\1+$/.test(digits);
  };

  const validEmail = (value) => {
    const [user, domain, ...extra] = value.split('@');
    return !extra.length && user.length <= 64 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(user)
      && !/^\.|\.\.|\.$/.test(user)
      && /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain || '');
  };

  const fieldError = (name, value) => {
    if (!value) return name === 'cenario' ? '' : 'Preencha este campo.';
    if (encoder.encode(value).length > limits[name]) return 'Reduza o tamanho deste campo.';
    if (name === 'nome' && !/\p{L}.*\p{L}/su.test(value)) return 'Informe um nome com pelo menos duas letras.';
    if (['empresa', 'cargo'].includes(name) && ([...value].length < 2 || !/[\p{L}\p{N}]/u.test(value))) {
      return 'Use pelo menos dois caracteres, incluindo uma letra ou número.';
    }
    if (name === 'telefone' && !validPhone(value)) return 'Informe um telefone válido com DDD.';
    if (name === 'email' && !validEmail(value)) return 'Informe um e-mail válido com @.';
    return '';
  };

  const snapshot = (status) => {
    const fd = new FormData(form);
    const data = { faturamento: normalize(fd.get('faturamento') || '') };
    for (const key of ['frente', 'ambiente', 'motivo']) {
      data[key] = fd.getAll(key).map(normalize).filter(Boolean);
    }
    for (const name of Object.keys(limits)) {
      const value = normalize(fd.get(name) || '');
      data[name] = fieldError(name, value) ? '' : value;
    }
    /* Guarda o primeiro campo válido, mesmo antes de haver um contato completo. */
    const hasData = Object.values(data).some((value) => Array.isArray(value) ? value.length > 0 : value !== '');
    if (status === 'Em andamento' && !hasData) return null;
    if (!leadId) leadId = crypto.randomUUID();
    return { lead: { id: leadId, ...data }, status, etapa: current + 1, revision: ++revision, website: form.elements.website.value };
  };

  const postSnapshot = async (payload) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(leadEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify(payload),
        cache: 'no-store',
        credentials: 'same-origin',
        signal: controller.signal
      });
      const result = await response.json();
      if (!response.ok || !result.ok || result.id !== leadId) throw new Error('unconfirmed');
    } finally {
      clearTimeout(timeout);
    }
  };

  const save = (status = 'Em andamento') => {
    if (!leadEndpoint || completed || !leadId) return Promise.resolve();
    clearTimeout(saveTimer);
    const payload = snapshot(status);
    return payload ? postSnapshot(payload) : Promise.resolve();
  };

  const scheduleSave = () => {
    if (!leadEndpoint || completed || form.elements.website.value) return;
    if (!leadId) leadId = crypto.randomUUID();
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { save().catch(() => {}); }, 700);
  };

  form.addEventListener('input', scheduleSave);
  form.addEventListener('change', (event) => {
    if (!event.target.matches('input[type="checkbox"], input[type="radio"], select')) return;
    scheduleSave();
    clearTimeout(saveTimer);
    save().catch(() => {});
  });
  const flushOnLeave = () => {
    if (!leadEndpoint || !leadId || completed || form.elements.website.value) return;
    clearTimeout(saveTimer);
    const payload = snapshot(submitting ? 'Concluído' : 'Em andamento');
    if (!payload) return;
    navigator.sendBeacon(leadEndpoint, new Blob([JSON.stringify(payload)], { type: 'text/plain;charset=UTF-8' }));
  };
  window.addEventListener('pagehide', flushOnLeave);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushOnLeave(); });

  /* Eventos de progresso para o GTM, sem dados pessoais no dataLayer. */
  const pushStep = (event, etapa) => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event, etapa, nome_etapa: steps[etapa - 1] ? steps[etapa - 1].dataset.label : '' });
  };

  /* A trilha e a montanha enchem juntas conforme a pessoa sobe */
  const render = () => {
    steps.forEach((s, i) => s.classList.toggle('is-current', i === current));
    const p = progress[current] ?? 1;
    fill.style.width = `${p * 100}%`;
    peakFill.style.clipPath = `inset(${100 - p * 100}% 0 0 0)`;
    statusEl.textContent = cheers[current] || '';
  };

  const go = (n) => {
    const back = n < current;
    const step = steps[n];
    current = n;
    render();
    if (!reduce) {
      step.classList.remove('is-entering', 'from-left');
      void step.offsetWidth;
      step.classList.add('is-entering');
      if (back) step.classList.add('from-left');
    }
    step.querySelector('.step-title').focus({ preventScroll: true });
    const offset = (header ? header.offsetHeight : 0) + 16;
    const top = form.getBoundingClientRect().top;
    if (top < offset) window.scrollTo({ top: window.scrollY + top - offset, behavior: reduce ? 'auto' : 'smooth' });
  };
  steps.forEach((s) => s.addEventListener('animationend', (e) => {
    if (e.target === s) s.classList.remove('is-entering', 'from-left');
  }));

  /* Validação */
  /* Não descartar letras ou dígitos excedentes que tornariam o número inválido. */
  phone.addEventListener('input', () => {
    const value = phone.value.trim();
    if (!/^\+?[0-9() -]*$/.test(value)) return;
    const digits = value.replace(/\D/g, '');
    const country = digits.startsWith('55') && (digits.length > 11 || value.startsWith('+'));
    if (value.startsWith('+') && !country) return;
    const d = country ? digits.slice(2) : digits;
    if (d.length > 11) return;
    let out = d;
    if (d.length > 2) out = `(${d.slice(0, 2)}) ${d.slice(2)}`;
    if (d.length > 6) out = `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}`;
    phone.value = ((country ? '+55 ' : '') + out).trim();
  });

  const showError = (input) => {
    const field = input.closest('.field');
    if (!field) return;
    input.setCustomValidity(fieldError(input.name, normalize(input.value)));
    let msg = field.querySelector('.field-error');
    if (input.validity.valid) {
      field.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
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
    msg.textContent = input.validationMessage;
  };

  const checkGroup = (group) => {
    const ok = !!group.querySelector('input:checked');
    const id = `${group.dataset.group}-erro`;
    let msg = document.getElementById(id);
    group.classList.toggle('is-invalid', !ok);
    if (ok) {
      if (msg) msg.remove();
      group.removeAttribute('aria-describedby');
      return true;
    }
    if (!msg) {
      msg = document.createElement('p');
      msg.className = 'step-error';
      msg.id = id;
      msg.setAttribute('role', 'alert');
      group.after(msg);
      group.setAttribute('aria-describedby', id);
    }
    msg.textContent = group.querySelector('input[type="radio"]') ? 'Escolha uma faixa.' : 'Escolha pelo menos uma opção.';
    return false;
  };

  const validateStep = (step) => {
    let firstBad = null;
    step.querySelectorAll('input[required], textarea').forEach((input) => {
      input.value = normalize(input.value);
      showError(input);
      if (!input.validity.valid && !firstBad) firstBad = input;
    });
    step.querySelectorAll('[data-group]').forEach((group) => {
      if (!checkGroup(group) && !firstBad) firstBad = group.querySelector('input');
    });
    return firstBad;
  };

  form.querySelectorAll('input[required], textarea').forEach((input) => {
    input.addEventListener('blur', () => { if (input.value) showError(input); });
    input.addEventListener('input', () => { if (input.closest('.field').classList.contains('is-invalid')) showError(input); });
  });
  form.querySelectorAll('[data-group]').forEach((group) => {
    group.addEventListener('change', () => { if (group.classList.contains('is-invalid')) checkGroup(group); });
  });

  const greetContact = () => {
    const first = form.elements.nome.value.trim().split(/\s+/)[0];
    if (greet && first) greet.textContent = `Obrigado, ${first}. Pode marcar mais de uma.`;
  };

  const next = () => {
    const bad = validateStep(steps[current]);
    if (bad) { bad.focus(); return; }
    if (leadId) save().catch(() => {});
    if (current === 0) greetContact();
    pushStep('lead_etapa', current + 1);
    if (current < total - 1) go(current + 1);
  };

  form.querySelectorAll('[data-next]').forEach((b) => b.addEventListener('click', next));
  form.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => go(Math.max(0, current - 1))));
  form.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || ['TEXTAREA', 'BUTTON'].includes(e.target.tagName)) return;
    if (current < total - 1) { e.preventDefault(); next(); }
  });

  /* CTAs das soluções pré-marcam a frente; os de diagnóstico levam ao campo certo */
  document.querySelectorAll('[data-frente]').forEach((link) => {
    link.addEventListener('click', () => {
      const box = form.querySelector(`input[name="frente"][value="${link.getAttribute('data-frente')}"]`);
      if (box) box.checked = true;
    });
  });
  document.querySelectorAll('[data-focus-field]').forEach((link) => {
    link.addEventListener('click', () => {
      const target = current === 0 ? document.getElementById(link.getAttribute('data-focus-field')) : steps[current].querySelector('.step-title');
      if (target) setTimeout(() => target.focus({ preventScroll: true }), reduce ? 0 : 650);
    });
  });

  /* A produção confirma a gravação antes de mostrar sucesso. A prévia não envia. */
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (current < total - 1) { next(); return; }
    for (const [index, step] of steps.entries()) {
      const bad = validateStep(step);
      if (bad) {
        if (index !== current) go(index);
        bad.focus();
        return;
      }
    }
    if (!leadEndpoint) {
      submitStatus.textContent = 'Esta é uma prévia do formulário. Nenhuma solicitação foi enviada.';
      submitStatus.classList.add('is-error');
      return;
    }
    if (!leadId) leadId = crypto.randomUUID();
    submitting = true;
    submitButton.disabled = true;
    submitStatus.classList.remove('is-error');
    submitStatus.textContent = 'Enviando sua solicitação…';
    try {
      await save('Concluído');
      completed = true;
      pushStep('lead_enviado', total);
      form.querySelector('[data-form-fields]').hidden = true;
      const ok = form.querySelector('[data-form-success]');
      ok.hidden = false;
      ok.focus();
    } catch (_) {
      submitStatus.textContent = 'Não foi possível confirmar o envio. Tente novamente ou fale conosco por telefone ou e-mail.';
      submitStatus.classList.add('is-error');
      submitStatus.focus();
    } finally {
      submitting = false;
      submitButton.disabled = false;
    }
  });

  render();
})();
