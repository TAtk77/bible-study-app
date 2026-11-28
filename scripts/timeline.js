// ===== State =====
const state = { eras: [], events: [], era: 'All', query: '' };

const timeline = document.getElementById('timeline');
const chipBox = document.getElementById('eraChips');
const stats = document.getElementById('stats');
const empty = document.getElementById('empty');
const themeBtn = document.getElementById('themeToggle');

// ===== Theme toggle (same localStorage key as the books page, so they stay in sync) =====
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  try { localStorage.setItem('theme', theme); } catch (e) { /* storage blocked */ }
}
themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});
applyTheme(document.documentElement.dataset.theme || 'light');

// ===== Load data =====
async function init() {
  try {
    const res = await fetch('data/timeline.json');
    const data = await res.json();
    state.eras = data.eras;
    state.events = data.events.sort((a, b) => a.year - b.year);
  } catch (err) {
    timeline.textContent = 'Could not load timeline.json. If you opened this file directly, run it through Live Server instead.';
    console.error(err);
    return;
  }
  buildEraChips();
  render();
}

// ===== Era chips =====
function buildEraChips() {
  const all = [{ id: 'All', name: 'All eras' }, ...state.eras];
  all.forEach(era => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (era.id === 'All' ? ' active' : '');
    btn.textContent = era.name;
    if (era.color) btn.dataset.color = era.color;
    btn.addEventListener('click', () => {
      state.era = era.id;
      chipBox.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === btn));
      render();
    });
    chipBox.appendChild(btn);
  });
}

// ===== Search =====
document.getElementById('search').addEventListener('input', (e) => {
  state.query = e.target.value.trim().toLowerCase();
  render();
});

function matches(ev) {
  if (state.era !== 'All' && ev.era !== state.era) return false;
  if (!state.query) return true;
  return [ev.title, ev.summary, ev.ref, ev.book, ev.date, ...ev.people]
    .join(' ').toLowerCase().includes(state.query);
}

// ===== Render: one section per era, events inside =====
function render() {
  const visible = state.events.filter(matches);
  stats.textContent = `Showing ${visible.length} of ${state.events.length} events`;
  empty.hidden = visible.length > 0;

  const sections = state.eras
    .map(era => ({ era, events: visible.filter(ev => ev.era === era.id) }))
    .filter(group => group.events.length > 0)
    .map(({ era, events }) => makeEraSection(era, events));

  timeline.replaceChildren(...sections);
}

function makeEraSection(era, events) {
  const section = document.createElement('section');
  section.className = 'era';
  section.dataset.color = era.color;

  const header = document.createElement('div');
  header.className = 'era-header';
  const h2 = document.createElement('h2');
  h2.textContent = era.name;
  const span = document.createElement('span');
  span.className = 'era-span';
  span.textContent = era.span;
  const blurb = document.createElement('p');
  blurb.className = 'era-blurb';
  blurb.textContent = era.blurb;
  header.append(h2, span, blurb);

  const list = document.createElement('ol');
  list.className = 'events';
  list.append(...events.map(makeEvent));

  section.append(header, list);
  return section;
}

function makeEvent(ev) {
  const li = document.createElement('li');
  li.className = 'event';
  li.innerHTML = `
    <span class="event-date"></span>
    <div class="event-card">
      <h3></h3>
      <p></p>
      <div class="event-foot">
        <span class="ref"></span>
        <div class="people"></div>
      </div>
    </div>
  `;
  li.querySelector('.event-date').textContent = ev.date;
  li.querySelector('h3').textContent = ev.title;
  li.querySelector('p').textContent = ev.summary;
  li.querySelector('.ref').textContent = ev.ref;

  // Link to the book's card on the Books page
  if (ev.book) {
    const a = document.createElement('a');
    a.className = 'book-link';
    a.href = `books.html?book=${encodeURIComponent(ev.book)}`;
    a.textContent = `About ${ev.book} →`;
    li.querySelector('.ref').after(a);
  }

  li.querySelector('.people').append(...ev.people.map(name => {
    const s = document.createElement('span');
    s.textContent = name;
    return s;
  }));
  return li;
}

init();
