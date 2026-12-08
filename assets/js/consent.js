(() => {
  'use strict';

  const containerId = 'GTM-NZBTZ42G';
  const storageKey = 'everest_cloud_consent_v1';
  const maxAge = 180 * 24 * 60 * 60 * 1000;
  const banner = document.querySelector('[data-cookie-banner]');
  const dialog = document.querySelector('[data-consent-dialog]');
  const analyticsInput = dialog.querySelector('[data-consent-analytics]');
  const marketingInput = dialog.querySelector('[data-consent-marketing]');
  let loaded = false;
  let current = null;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
    analytics_storage: 'denied',
    personalization_storage: 'denied',
    functionality_storage: 'granted',
    security_storage: 'granted'
  });

  const readChoice = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && saved.version === 1 &&
          typeof saved.analytics === 'boolean' &&
          typeof saved.marketing === 'boolean' &&
          Number.isFinite(saved.savedAt) &&
          saved.savedAt <= Date.now() && Date.now() - saved.savedAt < maxAge) {
        return { analytics: saved.analytics, marketing: saved.marketing };
      }
    } catch (_) { /* Sem armazenamento disponível: solicitar a escolha nesta visita. */ }
    return null;
  };

  const updateGoogleConsent = (choice) => {
    const marketing = choice.marketing ? 'granted' : 'denied';
    window.gtag('consent', 'update', {
      analytics_storage: choice.analytics ? 'granted' : 'denied',
      ad_storage: marketing,
      ad_user_data: marketing,
      ad_personalization: marketing,
      personalization_storage: marketing
    });
  };

  const loadContainer = () => {
    if (loaded) return;
    loaded = true;
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${containerId}`;
    document.head.appendChild(script);
  };

  const applyChoice = (choice) => {
    updateGoogleConsent(choice);
    if (choice.analytics || choice.marketing) loadContainer();
  };

  const saveChoice = (choice) => {
    const revoked = loaded && current &&
      ((current.analytics && !choice.analytics) || (current.marketing && !choice.marketing));
    try {
      localStorage.setItem(storageKey, JSON.stringify({
        version: 1,
        analytics: choice.analytics,
        marketing: choice.marketing,
        savedAt: Date.now()
      }));
    } catch (_) { /* A escolha ainda vale até a próxima navegação. */ }
    current = choice;
    applyChoice(choice);
    banner.hidden = true;
    if (dialog.open) dialog.close();
    if (revoked) window.location.reload();
  };

  const openSettings = () => {
    analyticsInput.checked = !!current?.analytics;
    marketingInput.checked = !!current?.marketing;
    dialog.showModal();
  };

  document.querySelectorAll('[data-consent-accept]').forEach((button) => {
    button.addEventListener('click', () => saveChoice({ analytics: true, marketing: true }));
  });
  document.querySelectorAll('[data-consent-reject]').forEach((button) => {
    button.addEventListener('click', () => saveChoice({ analytics: false, marketing: false }));
  });
  document.querySelectorAll('[data-consent-settings], [data-consent-open]').forEach((button) => {
    button.addEventListener('click', openSettings);
  });
  dialog.querySelector('[data-consent-save]').addEventListener('click', () => {
    saveChoice({ analytics: analyticsInput.checked, marketing: marketingInput.checked });
  });
  dialog.querySelector('[data-consent-close]').addEventListener('click', () => dialog.close());

  current = readChoice();
  if (current) applyChoice(current);
  else banner.hidden = false;
})();
