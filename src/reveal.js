/**
 * Home page and guides: each block below the first screen fades up the first
 * time it scrolls into view, then stays (.reveal in app.css). Blocks already
 * on screen when the page opens are left alone, and nothing is hidden for
 * people who ask for less motion or whose browser can't watch scrolling.
 */
const BLOCKS = [
  'main > section:not(:first-child) > div', // home page sections (their content, not the band behind it)
  '.prose > *', // guide articles
].join(',');
const STAGGER = '#how-h + ol > li'; // the four steps arrive one after another

function reveal() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const below = (el) => el.getBoundingClientRect().top > innerHeight * 0.92;
  const els = [...document.querySelectorAll(BLOCKS)].filter(below);
  document.querySelectorAll(STAGGER).forEach((el, i) => {
    if (!below(el)) return;
    el.style.transitionDelay = `${i * 70}ms`;
    els.push(el);
  });
  if (!els.length) return;

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('is-shown');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px' });
  for (const el of els) {
    el.classList.add('reveal');
    io.observe(el);
  }
}

reveal();
