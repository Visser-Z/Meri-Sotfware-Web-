// Small helpers for the frame look pages (home, Custom Software, AI Workforce).
(() => {
  // "Get in touch" style links take you to the first form's field, ready to type
  document.querySelectorAll('[data-to-form]').forEach((link) => link.addEventListener('click', () => {
    const input = document.querySelector('.lead-form .contact');
    if (input) input.focus({ preventScroll: true });
  }));

  // Hide the phone button while a form is on screen
  const stick = document.getElementById('stick');
  if (stick && 'IntersectionObserver' in window) {
    const onScreen = new Set();
    const watcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => { if (entry.isIntersecting) onScreen.add(entry.target); else onScreen.delete(entry.target); });
      stick.hidden = onScreen.size > 0;
    });
    document.querySelectorAll('.hero__main, .close').forEach((part) => watcher.observe(part));
  }

  // Mobile menu: the toggle opens the main nav as a panel under the top bar
  const toggle = document.querySelector('.top__toggle');
  const top = toggle && toggle.closest('.top');
  if (toggle && top) {
    const setOpen = (open) => {
      top.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    toggle.addEventListener('click', () => setOpen(!top.classList.contains('is-open')));
    top.querySelectorAll('nav a').forEach((link) => link.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && top.classList.contains('is-open')) { setOpen(false); toggle.focus(); }
    });
  }

  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
