import './reveal.js';

// Old links like /?job=driveway (shared before the quote maker moved to /quote/)
// still open that job.
if (new URLSearchParams(location.search).has('job')) {
  location.replace(`${import.meta.env.BASE_URL}quote/${location.search}`);
}

playWalkthrough(document.getElementById('walkthrough'));

/**
 * The hero walkthrough: the app prices one quote by itself, on a loop.
 * The markup shows the finished PDF (what people who ask for less motion
 * see); when it plays, it starts from an empty Jobs screen and builds it. It stays still for people who ask for less motion, and pauses
 * while it is off screen or the tab is hidden.
 */
function playWalkthrough(fig) {
  if (!fig || matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const q = (sel) => fig.querySelector(sel);
  const win = q('.wt-window');
  const tap = q('.wt-tap');
  const edit = q('.wt-edit');
  const btn = q('.wt-btn');
  const counters = { job: q('[data-count="job"]'), total: q('[data-count="total"]') };
  const shown = { job: 314, total: 899 };

  const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
  function count(which, to, ms = 480) {
    const el = counters[which];
    const from = shown[which];
    shown[which] = to;
    if (ms === 0) {
      el.textContent = money(to);
      return;
    }
    const begin = performance.now();
    const step = (now) => {
      if (shown[which] !== to) return; // a newer count took over
      const t = Math.min(1, (now - begin) / ms);
      el.textContent = money(from + (to - from) * (1 - (1 - t) ** 3));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function moveTap(target) {
    const a = win.getBoundingClientRect();
    const b = q(`[data-tap="${target}"]`).getBoundingClientRect();
    // The translate property, not transform: the press animation scales the dot,
    // and a scale would also shrink a translate() inside transform, pulling
    // the dot toward the corner on every tap.
    tap.style.translate = `${b.left - a.left + b.width / 2}px ${b.top - a.top + b.height / 2}px`;
    tap.classList.add('is-on');
  }
  function press() {
    tap.classList.remove('is-press');
    void tap.offsetWidth; // restart the press animation
    tap.classList.add('is-press');
  }
  const on = (sel, yes = true) => q(sel).classList.toggle('is-on', yes);
  const row = (n, yes = true) => q(`[data-row="${n}"]`).classList.toggle('is-in', yes);
  function scene(n) {
    fig.dataset.s = String(n);
    const cap = String(n <= 2 ? 1 : n - 1); // jobs, customer, review, send
    fig.querySelectorAll('.wt-cap').forEach((c) => c.classList.toggle('is-on', c.dataset.cap === cap));
  }

  // Customer fields: focus one, then type its text in a letter at a time.
  const fields = ['name', 'phone', 'address'];
  const typed = (name) => q(`[data-type="${name}"]`);
  const focus = (name) => fields.forEach((f) => on(`[data-field="${f}"]`, f === name));
  function typeAt(start, name, ms) {
    const full = typed(name).dataset.full;
    return [...full].map((_, i) => [start + Math.round((ms / full.length) * i), () => {
      typed(name).textContent = full.slice(0, i + 1);
    }]);
  }

  // Every part either empty (the start) or finished (the PDF).
  function setAll(done) {
    on('[data-tap="tile"]', done);
    on('[data-on="size"]', done);
    on('[data-on="dirt"]', done);
    edit.classList.toggle('has-size', done);
    edit.classList.toggle('has-addon', done);
    [1, 2, 3, 4].forEach((n) => row(n, done));
    q('.wt-fee').classList.toggle('has-fee', done);
    fields.forEach((f) => { typed(f).textContent = done ? typed(f).dataset.full : ''; });
    focus(null);
    btn.classList.remove('is-press');
    tap.classList.remove('is-on', 'is-press');
    count('job', done ? 314 : 0, 0);
    count('total', done ? 899 : 0, 0);
    on('[data-tap="text"]', false);
    scene(done ? 5 : 0);
  }

  // Clear back to an empty Jobs screen. Transitions are off for this, so the
  // PDF and screens jump out of sight instead of sliding away.
  const RESET_AT = 2650;
  function reset() {
    fig.classList.add('is-resetting');
    setAll(false);
    fig.classList.add('is-playing');
    void fig.offsetWidth;
    fig.classList.remove('is-resetting');
    fig.classList.remove('is-fading');
  }

  // [time in ms, step]. Each loop after the first starts on the finished quote: the dot taps
  // New quote, the screen inside the window clears (the window itself stays),
  // and the quote is built again from the start.
  const LOOP = 22600;
  const timeline = [
    [1300, () => moveTap('pdf')],
    [1800, () => { press(); btn.classList.add('is-press'); count('total', 0, 400); }],
    [2000, () => { btn.classList.remove('is-press'); fig.classList.add('is-fading'); }],
    [RESET_AT, () => reset()],
    [3300, () => moveTap('tile')],
    [3850, () => { press(); on('[data-tap="tile"]'); }],
    [4300, () => { scene(1); moveTap('size'); }],
    [4900, () => {
      press();
      on('[data-on="size"]');
      edit.classList.add('has-size');
      count('job', 180);
      count('total', 180);
    }],
    [5500, () => moveTap('dirt')],
    [6000, () => { press(); on('[data-on="dirt"]'); count('job', 234); count('total', 234); }],
    [6600, () => moveTap('addon')],
    [7100, () => { press(); edit.classList.add('has-addon'); count('job', 314); count('total', 314); }],
    [7800, () => { tap.classList.remove('is-on'); scene(2); row(1); }],
    [8300, () => { row(2); count('total', 704); }],
    [8800, () => { row(3); count('total', 734); }],
    [9300, () => { row(4); count('total', 874); }],
    // Customer Details, then the customer's name, phone and address.
    [10000, () => moveTap('pdf')],
    [10500, () => { press(); btn.classList.add('is-press'); }],
    [10700, () => { btn.classList.remove('is-press'); scene(3); }],
    [11000, () => moveTap('name')],
    [11450, () => { press(); focus('name'); }],
    ...typeAt(11600, 'name', 650),
    [12350, () => moveTap('phone')],
    [12800, () => { press(); focus('phone'); }],
    ...typeAt(12950, 'phone', 700),
    [13750, () => moveTap('address')],
    [14200, () => { press(); focus('address'); }],
    ...typeAt(14350, 'address', 600),
    // The travel fee, added under the address.
    [15100, () => { focus(null); moveTap('fee'); }],
    [15600, () => { press(); q('.wt-fee').classList.add('has-fee'); count('total', 899); }],
    // Review: every detail to check.
    [16100, () => moveTap('pdf')],
    [16600, () => { press(); btn.classList.add('is-press'); }],
    [16800, () => { btn.classList.remove('is-press'); scene(4); }],
    // Generate PDF: the ways to send, and the PDF slides up under them.
    [17900, () => moveTap('pdf')],
    [18400, () => { press(); btn.classList.add('is-press'); }],
    [18600, () => { btn.classList.remove('is-press'); scene(5); }],
    [19500, () => moveTap('text')],
    [20000, () => { press(); on('[data-tap="text"]'); }],
    [20600, () => tap.classList.remove('is-on')],
  ];

  let timers = [];
  let running = false;
  function start() {
    if (running) return;
    running = true;
    // The first pass starts on an empty Jobs screen, skipping the New quote
    // reset; every pass after that ends the quote with New quote first.
    const loop = (from = 0) => {
      const lead = from ? 600 : 0;
      timers = timeline.filter(([t]) => t > from).map(([t, fn]) => setTimeout(fn, t - from + lead));
      timers.push(setTimeout(() => loop(), LOOP - from + lead));
    };
    reset();
    loop(RESET_AT);
  }
  function stop() {
    if (!running) return;
    running = false;
    timers.forEach(clearTimeout);
    timers = [];
    reset(); // rest on the empty Jobs screen, never half built
  }

  reset(); // start on Jobs, not on the finished quote
  let visible = false;
  const sync = () => (visible && !document.hidden ? start() : stop());
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    sync();
  }, { threshold: 0.35 }).observe(fig);
  document.addEventListener('visibilitychange', sync);
}
