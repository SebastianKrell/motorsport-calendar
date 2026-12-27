// Loaded synchronously in each page's <head>, before the first paint.
(() => {
  const system = window.matchMedia('(prefers-color-scheme: dark)');
  const subscribers = new Set();
  const normalize = (value) => value === 'light' || value === 'dark' ? value : 'system';
  let preference = 'system';

  function apply() {
    const theme = preference === 'system' ? (system.matches ? 'dark' : 'light') : preference;
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }

  function update(value) {
    preference = normalize(value);
    apply();
    subscribers.forEach((notify) => notify());
  }

  function storageWarning(error) {
    if (!(error instanceof DOMException) || !['SecurityError', 'QuotaExceededError'].includes(error.name)) throw error;
    console.warn('Die Darstellung kann nicht lokal gespeichert oder gelesen werden.', error);
  }

  function restore() {
    try {
      update(localStorage.getItem('theme'));
    } catch (error) {
      storageWarning(error);
      apply();
    }
  }

  restore();
  system.addEventListener('change', apply);
  window.addEventListener('storage', (event) => {
    if (event.storageArea === localStorage && (event.key === 'theme' || event.key === null)) restore();
  });
  window.addEventListener('pageshow', (event) => { if (event.persisted) restore(); });

  window.calendarAppearance = {
    getPreference: () => preference,
    setPreference(value) {
      update(value);
      try {
        localStorage.setItem('theme', preference);
      } catch (error) {
        storageWarning(error);
      }
    },
    subscribe(notify) {
      subscribers.add(notify);
      return () => subscribers.delete(notify);
    },
  };
})();
