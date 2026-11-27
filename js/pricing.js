// Home page prices, in one place. Change a value here and every price on the page follows.
// Each key fills the <span data-price="key"> with the same name in index.html.
(() => {
  const PRICES = {
    workerSetup: 'R[X]', // TODO: fill. Admin Worker set-up, "from"
    workerMonthly: 'R[X]', // TODO: fill. Admin Worker monthly, "from"
    customFrom: 'R[X]', // TODO: fill. Custom build, usual starting price
  };

  document.querySelectorAll('[data-price]').forEach((slot) => {
    const price = PRICES[slot.dataset.price];
    if (price === undefined) throw new Error(`No price set for "${slot.dataset.price}" in js/pricing.js`);
    slot.textContent = price;
  });
})();
