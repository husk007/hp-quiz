import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { QUESTIONS } from '../js/questions.js';
import { ARTYKULY, KATEGORIE } from '../czytelnia/dane.js';
import { podpis } from '../js/podpis.js';
import { jestTresc, zMarkdown, zloz } from './make-czytelnia.js';

const ROOT = new URL('../', import.meta.url);

test('każdy z 40 artykułów ma swoje 20 pytań, a każde pytanie swój artykuł', () => {
  assert.equal(ARTYKULY.length, 40);
  const slugi = new Set(ARTYKULY.map((a) => a.slug));
  for (const q of QUESTIONS) assert.ok(slugi.has(q.artykul), `${q.id}: nie ma artykułu ${q.artykul}`);
  for (const a of ARTYKULY) assert.equal(QUESTIONS.filter((q) => q.artykul === a.slug).length, 20, a.slug);
  assert.ok(ARTYKULY.every(jestTresc));
});

test('dane artykułów są kompletne i niepowtarzalne', () => {
  for (const pole of ['slug', 'tytul', 'zajawka']) assert.equal(new Set(ARTYKULY.map((a) => a[pole])).size, ARTYKULY.length, pole);
  for (const a of ARTYKULY) {
    assert.match(a.slug, /^[a-z]+(-[a-z]+)*$/);
    assert.ok(KATEGORIE.includes(a.kategoria), a.slug);
    assert.ok(a.tytul && a.zajawka && a.slowa, a.slug);
  }
  const slugi = new Set(ARTYKULY.map((a) => a.slug + '.md'));
  for (const f of readdirSync(new URL('czytelnia/tresc/', ROOT))) assert.ok(slugi.has(f), `${f} nie ma wpisu w dane.js`);
});

test('spis według roku w Hogwarcie: każdy artykuł ma swój dzień, a tematy się mieszają', () => {
  const MIESIACE = ['VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'I', 'II', 'III', 'IV', 'V', 'VI']; // od urodzin Harry'ego do końca czerwca
  const dni = ARTYKULY.map((a) => { const [d, m] = a.data.split(' '); assert.ok(MIESIACE.includes(m), a.data); return MIESIACE.indexOf(m) * 31 + +d; });
  dni.forEach((d, i) => assert.ok(!i || d > dni[i - 1], ARTYKULY[i].slug));
  assert.equal(new Set(ARTYKULY.map((a) => a.chwila)).size, 40);
  ARTYKULY.forEach((a, i) => assert.notEqual(a.kategoria, ARTYKULY[i + 1]?.kategoria, `${a.slug}: obok siebie dwa artykuły z tego samego tematu`));
});

test('podpisy pytań są różne', () => {
  assert.equal(new Set(QUESTIONS.map((q) => podpis(q.q))).size, 800);
});

test('strony są aktualne (po zmianach: npm run czytelnia)', () => {
  const pliki = zloz();
  for (const [f, tresc] of pliki) assert.ok(existsSync(new URL(f, ROOT)) && readFileSync(new URL(f, ROOT), 'utf8') === tresc, `${f}: uruchom npm run czytelnia`);
  for (const f of readdirSync(new URL('czytelnia/', ROOT))) if (f.endsWith('.html')) assert.ok(pliki.has(`czytelnia/${f}`), `zbędny plik ${f}`);
});

test('odnośniki i pliki na stronach istnieją i są względne', () => {
  const pliki = zloz();
  for (const [f, html] of pliki) {
    if (!f.endsWith('.html')) continue;
    for (const [, cel] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
      if (cel.startsWith('data:') || cel === 'https://husk-labs.com/assets/tag.js') continue; // wspólny skrypt reklam i statystyk
      assert.ok(!/^(\/|[a-z]+:)/i.test(cel), `${f}: ${cel} nie jest ścieżką względną`);
      const u = new URL(cel, new URL(f, ROOT));
      const plik = new URL(u.pathname.endsWith('/') ? 'index.html' : '', u);
      plik.search = plik.hash = '';
      assert.ok(existsSync(plik), `${f}: martwy odnośnik ${cel}`);
      if (cel.startsWith('#')) assert.ok(html.includes(`id="${cel.slice(1)}"`), `${f}: brak ${cel}`);
      if (cel.startsWith('./#')) assert.ok(KATEGORIE.includes(decodeURIComponent(cel.slice(3))), cel);
    }
    const kotwice = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(kotwice).size, kotwice.length, `${f}: powtórzony identyfikator`);
    assert.match(html, /alt="huSk"/);
    assert.match(html, /@husk/);
  }
});

test('teksty: pełna długość, śródtytuły, ramka, bez resztek znaczników', () => {
  for (const a of ARTYKULY.filter(jestTresc)) {
    const { html, naglowki, dlugosc } = zMarkdown(readFileSync(new URL(`czytelnia/tresc/${a.slug}.md`, ROOT), 'utf8'));
    assert.ok(dlugosc >= 400, `${a.slug}: tylko ${dlugosc} słów`);
    assert.ok(naglowki.length >= 3, a.slug);
    assert.match(html, /class="ramka"/, a.slug);
    assert.doesNotMatch(html, /\*|<p>#|—/, a.slug);
    assert.doesNotMatch(html, /warto (zauważyć|dodać|wspomnieć)|podsumowując|nie sposób/i, a.slug);
  }
});
