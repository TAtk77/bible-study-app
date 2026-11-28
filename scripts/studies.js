// One page, two views:
//   studies.html          -> list of every study
//   studies.html?id=xyz   -> one study, ready to share

const themeBtn = document.getElementById('themeToggle');
const studyId = new URLSearchParams(location.search).get('id');
const $ = (id) => document.getElementById(id);

// ===== Theme toggle (shared "theme" key with the rest of the suite) =====
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeBtn.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  try { localStorage.setItem('theme', theme); } catch (e) { /* storage blocked */ }
}
themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});
applyTheme(document.documentElement.dataset.theme || 'light');

// ===== Helpers =====
// "2026-11-29" -> "Nov 29, 2026" (parsed as local date, so it never shifts a day)
function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Hide a section entirely if there's nothing to put in it
function showBlock(id, hasContent) { $(id).hidden = !hasContent; }

function toast(message) {
  const t = $('toast');
  t.textContent = message;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, 2200);
}

// ===== Load everything =====
async function loadJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return res.json();
}

async function init() {
  let studies, books, timeline;
  try {
    [studies, books, timeline] = await Promise.all([
      loadJSON('data/study-log.json'),
      loadJSON('data/books.json'),
      loadJSON('data/timeline.json')
    ]);
  } catch (err) {
    $('notFound').hidden = false;
    $('notFound').textContent = 'Could not load the study data. If you opened this file directly, run it through Live Server instead.';
    console.error(err);
    return;
  }

  // Newest first
  studies.sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  if (studyId) {
    const study = studies.find(s => s.id === studyId);
    if (study) renderStudy(study, books, timeline);
    else $('notFound').hidden = false;
  } else {
    renderList(studies);
  }
}

// ===== LIST VIEW =====
function renderList(studies) {
  $('listView').hidden = false;
  const list = $('studyList');
  const search = $('search');

  function draw() {
    const q = search.value.trim().toLowerCase();
    const visible = studies.filter(s =>
      !q || [s.title, s.passage, s.book, s.summary, ...(s.people || [])].join(' ').toLowerCase().includes(q)
    );
    $('stats').textContent = `${visible.length} of ${studies.length} ${studies.length === 1 ? 'study' : 'studies'}`;
    $('empty').hidden = visible.length > 0;

    list.replaceChildren(...visible.map(s => {
      const card = el('a', 'card');
      card.href = `studies.html?id=${encodeURIComponent(s.id)}`;
      card.dataset.genre = 'gospels';
      card.append(
        el('span', 'study-date', formatDate(s.date)),
        el('h2', '', s.title),
        el('span', 'passage', s.passage),
        el('p', '', s.summary || '')
      );
      return card;
    }));
  }

  search.addEventListener('input', draw);
  draw();
}

// ===== SINGLE STUDY VIEW =====
function renderStudy(study, books, timeline) {
  $('studyView').hidden = false;
  document.title = `${study.title} · ${study.passage}`;
  $('pageTitle').textContent = study.title;
  $('pageTagline').textContent = study.passage;
  $('sMeta').textContent = [study.passage, formatDate(study.date)].filter(Boolean).join(' · ');
  $('sSummary').textContent = study.summary || '';

  // Quick facts
  const facts = study.quickFacts || [];
  $('sFacts').replaceChildren(...facts.map(f => el('li', '', f)));
  showBlock('factsBlock', facts.length);

  // Book at a glance (pulled from books.json)
  const book = books.find(b => b.name === study.book);
  if (book) {
    const row = el('dl', 'glance-row');
    [['Testament', `${book.testament} Testament`], ['Genre', book.genre], ['Author', book.author], ['Written', book.date], ['Chapters', book.chapters]]
      .forEach(([label, value]) => {
        const div = el('div');
        div.append(el('dt', '', label), el('dd', '', String(value)));
        row.append(div);
      });
    const link = el('a', '', `More about ${book.name} →`);
    link.href = `books.html?book=${encodeURIComponent(book.name)}`;
    $('sBook').replaceChildren(el('p', '', book.summary), row, link);
  }
  showBlock('bookBlock', !!book);

  // Where this fits (pulled from timeline.json):
  // use the events listed in relatedEvents; if none are listed, use every event from the same book
  const wanted = new Set(study.relatedEvents || []);
  const events = timeline.events
    .filter(ev => wanted.size ? wanted.has(ev.title) : (study.book && ev.book === study.book))
    .sort((a, b) => a.year - b.year);
  const eraName = (id) => (timeline.eras.find(e => e.id === id) || {}).name || '';
  $('sTimeline').replaceChildren(...events.map(ev => {
    const li = el('li');
    li.append(
      el('span', 'when', `${ev.date} · ${eraName(ev.era)}`),
      el('strong', '', ev.title),
      el('span', 'desc', ev.summary)
    );
    return li;
  }));
  if (events.length) {
    const li = el('li');
    const a = el('a', '', 'See the full timeline →');
    a.href = 'timeline.html';
    li.append(a);
    $('sTimeline').append(li);
  }
  showBlock('timelineBlock', events.length);

  // Key verses
  const verses = study.keyVerses || [];
  $('sVerses').replaceChildren(...verses.map(v => {
    const q = el('blockquote', 'verse');
    if (v.text) q.append(el('p', '', v.text));
    q.append(el('cite', '', [v.ref, v.translation].filter(Boolean).join(' · ')));
    return q;
  }));
  showBlock('versesBlock', verses.length);

  // Questions
  const questions = study.questions || [];
  $('sQuestions').replaceChildren(...questions.map(q => el('li', '', q)));
  showBlock('questionsBlock', questions.length);

  // People
  const people = study.people || [];
  $('sPeople').replaceChildren(...people.map(p => el('li', '', p)));
  showBlock('peopleBlock', people.length);

  // Notes
  $('sNotes').textContent = study.notes || '';
  showBlock('notesBlock', !!study.notes);

  // Share: phone share sheet if available, otherwise copy the link
  $('shareBtn').addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share) {
      try { await navigator.share({ title: study.title, text: study.passage, url }); } catch (e) { /* user cancelled */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied!');
    } catch (e) {
      prompt('Copy this link:', url);
    }
  });
}

init();
