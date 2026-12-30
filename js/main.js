import { app, credit, goHome, esc, lights, sky, store, $ } from './ui.js';
import { ILE, ileArtykulow } from './czytelnia.js';
import { cleanCode, timeLeft } from './logic.js';

sky();
// Po aktualizacji gry telefon sam przechodzi na nową wersję (stan gry jest zapisany, więc nic nie ginie).
const VERSION = new URL(import.meta.url).searchParams.get('v');
async function checkVersion() {
  try {
    const html = await (await fetch(location.pathname, { cache: 'no-store' })).text();
    const latest = html.match(/main\.js\?v=(\d+)/)?.[1];
    if (latest && latest !== VERSION && sessionStorage.getItem('hp-updated') !== latest) {
      sessionStorage.setItem('hp-updated', latest); // najwyżej jedna próba, bez pętli odświeżania
      location.reload();
    }
  } catch { /* brak sieci – gramy na tym, co jest */ }
}
checkVersion();
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });

const fan = '<p class="fan">Nieoficjalna strona fanowska. Nie jest związana z J.K. Rowling, Warner Bros. ani wydawcami.</p>';
const params = new URLSearchParams(location.search);
const adres = (changes) => {
  const p = new URLSearchParams(location.search);
  p.delete('gra');
  for (const [k, v] of Object.entries(changes)) p.set(k, v);
  return '?' + p;
};
const go = (changes) => { location.search = adres(changes); };

// bez „await” na najwyższym poziomie, bo starsze telewizory go nie znają
const code = (key) => { const c = cleanCode(params.get(key)); return c.length === 6 && c; };
if (params.has('host')) import('./host.js').then((m) => m.startHost());
else if (code('tv')) import('./tv.js').then((m) => m.startTv(code('tv')));
else if (code('g')) import('./player.js').then((m) => m.startPlayer(code('g')));
else if (params.has('sprawdz')) import('./sprawdz.js').then((m) => m.startSprawdz());
else {
  const saved = store('hp-game'), running = saved && timeLeft(saved);
  const last = store('hp-last'), back = last && Date.now() - last.at < 24 * 3600e3 ? cleanCode(last.code) : '';
  if (params.has('gra')) rodzina(back, running); else glowna(back, running);
}

function glowna(back, running) {
  const kafel = (id, href, ikona, tytul, opis) => `<a class="tile" id="${id}" href="${href}"><span aria-hidden="true">${ikona}</span><b>${tytul}<small>${opis}</small></b></a>`;
  app.innerHTML = `${lights()}<main class="card home">
    <h1>Quiz o Harrym Potterze</h1>
    <p>800 pytań o książkach, filmach, serialu, zwierzętach i kulisach.</p>
    ${back ? `<button class="btn gold big" id="comeback">Wróć do gry ${back}</button>` : ''}
    ${running ? `<button class="btn gold big" id="host">Wróć do swojej gry</button>` : ''}
    <nav class="tiles">
    ${kafel('rodzina', esc(adres({ gra: 1 })), '👨‍👩‍👧‍👦', 'Quiz z rodziną i przyjaciółmi', 'Każdy odpowiada na swoim telefonie')}
    ${kafel('sprawdz', esc(adres({ sprawdz: 1 })), '🏆', 'Sprawdź się', '15 pytań, 20 sekund na każde i ranking najlepszych')}
    ${ILE ? kafel('czytelnia', 'czytelnia/', '📖', 'Zakazana Czytelnia', `Historie z całego świata magii · ${ileArtykulow}`) : ''}
    </nav>${credit}${fan}</main>`;
  if (back) $('#comeback').onclick = () => go({ g: back });
  if (running) $('#host').onclick = () => go({ host: 1 });
}

function rodzina(back, running) {
  app.innerHTML = `${lights()}<main class="card home">
    <h1>Quiz z rodziną i przyjaciółmi</h1>
    <p>Załóż grę, a reszta dołączy kodem QR. Każdy odpowiada na swoim telefonie.</p>
    ${back ? `<button class="btn gold big" id="comeback">Wróć do gry ${back}</button>` : ''}
    <form id="join">
      <label for="code">Kod gry</label>
      <div class="row"><input id="code" name="code" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="np. K7XM2P" required>
      <button class="btn">Dołącz</button></div>
      <p class="hint" id="err" role="alert"></p>
      <button class="link" name="tv" value="1">📺 Ekran na TV</button>
    </form>
    <hr>
    <button class="btn gold big" id="host">${running ? 'Wróć do swojej gry' : 'Załóż grę'}</button>
    <button class="btn ghost big" id="home">Strona główna</button>
    ${credit}${fan}</main>`;
  if (back) $('#comeback').onclick = () => go({ g: back });
  $('#host').onclick = () => go({ host: 1 });
  $('#home').onclick = goHome;
  $('#join').onsubmit = (e) => {
    e.preventDefault();
    const code = cleanCode($('#code').value);
    if (code.length === 6) go({ [e.submitter?.name === 'tv' ? 'tv' : 'g']: code });
    else $('#err').textContent = 'Kod ma 6 znaków. Przepisz go z ekranu mistrza gry.';
  };
}
