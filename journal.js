// Without scripting all three entries remain readable in document order.
(() => {
  const index = document.querySelector('.revision-index');
  if (!index) return;
  const tabs = Array.from(index.querySelectorAll('button'));
  const pages = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  if (!tabs.length || pages.some(page => !page)) return;
  const narrow = matchMedia('(max-width:760px)');
  function orient() {
    index.setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
  }
  function select(active) {
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(active === i));
      tab.tabIndex = active === i ? 0 : -1;
      pages[i].hidden = active !== i;
    });
  }
  index.setAttribute('role', 'tablist');
  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    pages[i].setAttribute('role', 'tabpanel');
    pages[i].setAttribute('aria-labelledby', tab.id);
    pages[i].tabIndex = 0;
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      const [back, next] = narrow.matches ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
      let active;
      if (event.key === back) active = (i + tabs.length - 1) % tabs.length;
      else if (event.key === next) active = (i + 1) % tabs.length;
      else if (event.key === 'Home') active = 0;
      else if (event.key === 'End') active = tabs.length - 1;
      else return;
      event.preventDefault();
      select(active);
      tabs[active].focus();
    });
  });
  orient();
  narrow.addEventListener?.('change', orient);
  select(0);
  pages[0].parentElement.classList.add('is-bound');
  index.hidden = false;
})();
