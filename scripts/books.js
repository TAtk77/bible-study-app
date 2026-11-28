// ===== State =====
// One object holds every filter. Change it, then call render().
const state = {
  books: [],
  testament: 'All',
  genre: 'All',
  query: ''
};

// ===== Element refs =====
const grid = document.getElementById('grid');
const searchInput = document.getElementById('search');
const chipBox = document.getElementById('genreChips');
const stats = document.getElementById('stats');
const empty = document.getElementById('empty');
const dialog = document.getElementById('detail');
const themeBtn = document.getElementById('themeToggle');

// "Poetry & Wisdom" -> "poetry-wisdom" (used for CSS color hooks)
const slug = (text) => text.toLowerCase().replace(/&/g, '').replace(/\s+/g, '-').replace(/-+/g, '-');

// ===== Theme toggle =====
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const next = theme === 'dark' ? 'light' : 'dark';
  themeBtn.setAttribute('aria-label', `Switch to ${next} theme`);
  try { localStorage.setItem('theme', theme); } catch (e) { /* storage blocked; toggle still works */ }
}

themeBtn.addEventListener('click', () => {
  const current = document.documentElement.dataset.theme;
  applyTheme(current === 'dark' ? 'light' : 'dark');
});
applyTheme(document.documentElement.dataset.theme || 'light');

// ===== Load data =====
async function init() {
  try {
    const res = await fetch('data/books.json');
    state.books = await res.json();
  } catch (err) {
    grid.textContent = 'Could not load books.json. If you opened this file directly, run it through Live Server instead.';
    console.error(err);
    return;
  }
  buildGenreChips();
  render();
  openFromLink();
}

// If the URL looks like books.html?book=Genesis, open that book's popup
function openFromLink() {
  const name = new URLSearchParams(location.search).get('book');
  if (!name) return;
  const book = state.books.find(b => b.name.toLowerCase() === name.toLowerCase());
  if (book) openDetail(book);
}

// ===== Genre chips (built from the data, so new genres appear automatically) =====
function buildGenreChips() {
  const genres = ['All', ...new Set(state.books.map(b => b.genre))];
  genres.forEach(genre => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'chip' + (genre === 'All' ? ' active' : '');
    btn.textContent = genre;
    btn.dataset.value = genre;
    if (genre !== 'All') btn.dataset.genre = slug(genre);
    btn.addEventListener('click', () => {
      state.genre = genre;
      chipBox.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c === btn));
      render();
    });
    chipBox.appendChild(btn);
  });
}

// Only show genres that exist in the chosen testament
function updateChipVisibility() {
  const available = new Set(
    state.books
      .filter(b => state.testament === 'All' || b.testament === state.testament)
      .map(b => b.genre)
  );
  chipBox.querySelectorAll('.chip').forEach(chip => {
    const v = chip.dataset.value;
    chip.hidden = v !== 'All' && !available.has(v);
  });
  // If the active genre just got hidden, reset to All
  if (state.genre !== 'All' && !available.has(state.genre)) {
    state.genre = 'All';
    chipBox.querySelectorAll('.chip').forEach(c => c.classList.toggle('active', c.dataset.value === 'All'));
  }
}

// ===== Testament buttons =====
document.querySelectorAll('.seg').forEach(btn => {
  btn.addEventListener('click', () => {
    state.testament = btn.dataset.testament;
    document.querySelectorAll('.seg').forEach(b => b.classList.toggle('active', b === btn));
    render();
  });
});

// ===== Search =====
searchInput.addEventListener('input', (e) => {
  state.query = e.target.value.trim().toLowerCase();
  render();
});

function matches(book) {
  if (state.testament !== 'All' && book.testament !== state.testament) return false;
  if (state.genre !== 'All' && book.genre !== state.genre) return false;
  if (!state.query) return true;
  const haystack = [book.name, book.author, book.genre, book.summary, ...book.themes]
    .join(' ')
    .toLowerCase();
  return haystack.includes(state.query);
}

// ===== Render =====
function render() {
  updateChipVisibility();
  const visible = state.books.filter(matches);
  const chapterTotal = visible.reduce((sum, b) => sum + b.chapters, 0);

  stats.textContent = `Showing ${visible.length} of ${state.books.length} books · ${chapterTotal.toLocaleString()} chapters`;
  empty.hidden = visible.length > 0;

  grid.replaceChildren(...visible.map(makeCard));
}

function makeCard(book) {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'card';
  card.dataset.genre = slug(book.genre);
  card.setAttribute('aria-label', `${book.name}, ${book.genre}. Open details.`);

  card.innerHTML = `
    <div class="card-top">
      <span class="badge"></span>
      <span class="num"></span>
    </div>
    <h2></h2>
    <p></p>
    <span class="chapters"></span>
  `;
  // textContent (not innerHTML) for data = safe from stray HTML in the JSON
  card.querySelector('.badge').textContent = book.genre;
  card.querySelector('.num').textContent = `#${book.id}`;
  card.querySelector('h2').textContent = book.name;
  card.querySelector('p').textContent = book.summary;
  card.querySelector('.chapters').textContent = `${book.chapters} chapter${book.chapters === 1 ? '' : 's'}`;

  card.addEventListener('click', () => openDetail(book));
  return card;
}

// ===== Detail dialog =====
function openDetail(book) {
  dialog.dataset.genre = slug(book.genre);
  document.getElementById('dMeta').textContent = `${book.testament} Testament · ${book.genre} · Book ${book.id} of 66`;
  document.getElementById('dName').textContent = book.name;
  document.getElementById('dSummary').textContent = book.summary;
  document.getElementById('dAuthor').textContent = book.author;
  document.getElementById('dDate').textContent = book.date;
  document.getElementById('dChapters').textContent = book.chapters;
  document.getElementById('dVerse').textContent = book.keyVerse;
  document.getElementById('dStart').textContent = book.startHere;

  const themeList = document.getElementById('dThemes');
  themeList.replaceChildren(...book.themes.map(t => {
    const li = document.createElement('li');
    li.textContent = t;
    return li;
  }));

  dialog.showModal();
}

dialog.querySelector('.close').addEventListener('click', () => dialog.close());
// Click the dark backdrop to close
dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });

init();
