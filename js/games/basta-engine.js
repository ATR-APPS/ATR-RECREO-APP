// Lógica del juego "Basta".
// La ejecuta el navegador del anfitrión (el que tiene la corona); los demás sólo
// usan view() para dibujar su pantalla a partir del estado guardado en Firebase.

import { isBot, addBot, thinkMs, BOT_LEVELS } from './bots.js?v=9060d69';

export const DEFAULT_CATEGORIES = [
  'Nombre',
  'Apellido',
  'País o ciudad',
  'Animal',
  'Fruta o verdura',
  'Color',
  'Cosa',
];

export const ALPHABET = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');
const DEFAULT_EXCLUDED = ['K', 'Ñ', 'Q', 'W', 'X', 'Y'];

const SPIN_MS = 1800;
const LOCK_GRACE_MS = 900;
const MAX_SEATS = 8;
// Cuánto tarda un bot en cada categoría (ms) y qué tan seguido se sabe una palabra
const LEVELS = {
  easy: { min: 7000, max: 13000, knows: 0.7 },
  normal: { min: 4500, max: 9000, knows: 0.93 },
};
const loadWords = () => import('./basta-words.js?v=9060d69'); // sólo si hay bots

export function defaultSettings() {
  return {
    categories: DEFAULT_CATEGORIES.slice(),
    rounds: 5,
    timeLimit: 0, // 0 = sin límite: sólo termina cuando alguien grita ¡Basta!
    stopSeconds: 5, // cuenta regresiva después del ¡Basta!
    excluded: DEFAULT_EXCLUDED.slice(),
    botLevel: 'normal',
  };
}

export function normalize(text) {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-̂̄-ͯ]/g, '') // quita acentos pero conserva la tilde de la ñ (U+0303)
    .normalize('NFC')
    .replace(/[^a-zñ0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function startsWithLetter(text, letter) {
  const n = normalize(text);
  if (!n) return false;
  return n[0] === letter.toLowerCase();
}

// ---------- detección de respuestas que no valen ----------

const letters = (n) => n.replace(/[^a-zñ]/g, '');
// Categorías donde sí hay respuestas cortas o de puras siglas: It, Up, U2, KFC, BMW…
const LOOSE = /marca|restaurante|pel[ií]cula|serie|cantante|banda|canci[oó]n|videojuego|personaje|apodo/i;
const TINY = new Set('te nu ñu ai oz ox li wu xi yu jo bo al ed ty lu tv pc cd dj ny'.split(' '));
const ACRONYMS = new Set('dvd gps ps3 ps4 ps5 usb led xbox'.split(' '));
const KEYBOARD = /asdf|sdfg|dfgh|fghj|ghjk|hjkl|qwer|zxcv|xcvb|cvbn/;
const ROMAN = /^[ivx]+$/;
const MAX_REPEATS = 2; // Rosa puede ser nombre y color; en más categorías ya es relleno

function checkOne(text, letter, category) {
  if (!String(text || '').trim()) return 'empty';
  const n = normalize(text);
  const only = letters(n);
  if (!startsWithLetter(text, letter)) return 'letter';
  const loose = LOOSE.test(category);
  if (only.length < 2 && !(loose && /\d/.test(n))) return 'short';
  if (only.length > 1 && new Set(only).size === 1) return 'fake'; // TTTT
  if (only.length === 2 && !loose && !TINY.has(only)) return 'short';
  const known = loose ? only.length <= 4 : TINY.has(only) || ACRONYMS.has(n);
  if (!known && !/[aeiouy]/.test(only)) return 'fake'; // Trrs
  if (KEYBOARD.test(only)) return 'fake';
  const words = n.split(' ');
  if (words.some((w) => !ROMAN.test(w) && (/([a-zñ])\1\1/.test(w) || /[b-df-hj-np-tv-xzñ]{5}/.test(w)))) return 'fake'; // Taaaa, Tasdfgh
  // Escribir "Color" en Color, o "Fruta" en Fruta o verdura
  const cat = normalize(category);
  if (n === cat || cat.split(' o ').includes(n)) return 'category';
  return 'ok';
}

// Estado de cada respuesta de una hoja: 'ok' o por qué no vale
// (empty, letter, short, fake, category, repeat). La usan el anfitrión y la pantalla.
export function checkSheet(answers, letter, categories) {
  const seen = {};
  return categories.map((c, i) => {
    const status = checkOne(answers?.[i], letter, c);
    if (status !== 'ok') return status;
    const n = normalize(answers[i]);
    seen[n] = (seen[n] || 0) + 1;
    return seen[n] > MAX_REPEATS ? 'repeat' : 'ok';
  });
}

export function sanitizeSettings(input, current) {
  const s = { ...current };
  if (Array.isArray(input.categories)) {
    const cats = input.categories
      .map((c) => String(c || '').trim().slice(0, 24))
      .filter(Boolean)
      .slice(0, 12);
    if (cats.length >= 2) s.categories = cats;
  }
  if ([3, 5, 7, 10].includes(Number(input.rounds))) s.rounds = Number(input.rounds);
  if ([0, 60, 90, 120, 180].includes(Number(input.timeLimit))) s.timeLimit = Number(input.timeLimit);
  if ([3, 5, 10].includes(Number(input.stopSeconds))) s.stopSeconds = Number(input.stopSeconds);
  if (BOT_LEVELS.includes(input.botLevel)) s.botLevel = input.botLevel;
  if (Array.isArray(input.excluded)) {
    const ex = input.excluded.filter((l) => ALPHABET.includes(l));
    if (ALPHABET.length - ex.length >= 5) s.excluded = [...new Set(ex)];
  }
  return s;
}

export class Basta {
  constructor(room) {
    this.room = room;
    this.settings = defaultSettings();
    this.bots = [];
    this.reset();
  }

  reset() {
    this.clearTimer();
    this.phase = 'setup';
    this.round = 0;
    this.letter = null;
    this.usedLetters = [];
    this.roster = [];
    this.answers = {};
    this.bastaBy = null;
    this.endsAt = null;
    this.votes = {};
    this.ready = new Set();
    this.roundResult = null;
    this.totals = {};
    this.history = [];
  }

  clearTimer() {
    clearTimeout(this.timer);
    clearTimeout(this.botTimer);
    this.timer = null;
  }

  later(ms, fn) {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      fn();
      this.room.broadcast();
    }, ms);
  }

  // ---------- bots ----------

  seated() {
    return [...this.room.connectedIds(), ...this.bots.map((b) => b.id)].slice(0, MAX_SEATS);
  }

  setBots(pid, action, id) {
    if (pid !== this.room.hostId || this.phase !== 'setup') return;
    if (action === 'addBot' && this.room.connectedIds().length + this.bots.length < MAX_SEATS) this.bots = addBot(this.bots);
    if (action === 'removeBot') this.bots = this.bots.filter((b) => b.id !== id);
  }

  // Decide qué escribirá cada bot y cuándo: una categoría a la vez, en desorden. Si se
  // las supo todas, grita; si no, deja huecos como cualquiera.
  async planBots() {
    const round = this.round;
    const bots = this.roster.filter(isBot);
    if (!bots.length) return;
    const { wordsFor } = await loadWords();
    if (this.phase !== 'writing' || this.round !== round) return;
    const lvl = LEVELS[this.settings.botLevel] || LEVELS.normal;
    this.plan = [];
    for (const id of bots) {
      let at = this.room.now() + 1500;
      const order = this.settings.categories.map((_, i) => i).sort(() => Math.random() - 0.5);
      for (const i of order) {
        if (this.answers[id][i]) continue;
        at += thinkMs(lvl.min, lvl.max);
        const words = wordsFor(this.settings.categories[i], this.letter);
        if (words.length && Math.random() < lvl.knows) this.plan.push({ at, id, i, text: words[Math.floor(Math.random() * words.length)] });
      }
      this.plan.push({ at: at + thinkMs(), id, shout: true });
    }
    this.plan.sort((a, b) => a.at - b.at);
    this.runBots();
  }

  runBots() {
    clearTimeout(this.botTimer);
    if (this.phase !== 'writing' || !this.plan?.length) return;
    this.botTimer = setTimeout(() => {
      const now = this.room.now();
      while (this.phase === 'writing' && this.plan.length && this.plan[0].at <= now) {
        const p = this.plan.shift();
        if (p.shout) this.shout(p.id, this.answers[p.id]);
        else this.answers[p.id][p.i] = p.text;
      }
      this.room.broadcast();
      this.runBots();
    }, Math.max(50, this.plan[0].at - this.room.now()));
  }

  // ---------- acciones ----------

  updateSettings(pid, input) {
    if (pid !== this.room.hostId || this.phase !== 'setup') return;
    this.settings = sanitizeSettings(input || {}, this.settings);
  }

  start(pid) {
    if (pid !== this.room.hostId || this.phase !== 'setup') return;
    this.totals = {};
    this.history = [];
    this.usedLetters = [];
    this.round = 0;
    this.nextRound();
  }

  pickLetter() {
    const pool = ALPHABET.filter((l) => !this.settings.excluded.includes(l) && !this.usedLetters.includes(l));
    const from = pool.length ? pool : ALPHABET.filter((l) => !this.settings.excluded.includes(l));
    return from[Math.floor(Math.random() * from.length)];
  }

  nextRound() {
    this.round += 1;
    this.letter = this.pickLetter();
    this.usedLetters.push(this.letter);
    this.roster = this.seated();
    for (const id of this.roster) if (!(id in this.totals)) this.totals[id] = 0;
    this.answers = {};
    for (const id of this.roster) this.answers[id] = this.settings.categories.map(() => '');
    this.bastaBy = null;
    this.votes = {};
    this.ready = new Set();
    this.roundResult = null;
    this.room.onNewRound?.();
    this.phase = 'spin';
    this.endsAt = this.room.now() + SPIN_MS;
    this.later(SPIN_MS, () => this.beginWriting());
  }

  beginWriting() {
    this.phase = 'writing';
    if (this.settings.timeLimit) {
      this.endsAt = this.room.now() + this.settings.timeLimit * 1000;
      this.later(this.settings.timeLimit * 1000, () => this.beginStopping(null));
    } else {
      this.endsAt = null;
    }
    this.planBots();
  }

  draft(pid, answers, round = this.round) {
    if (round !== this.round || !this.roster.includes(pid)) return;
    if (!['writing', 'stopping', 'locking'].includes(this.phase)) return;
    if (!Array.isArray(answers)) return;
    this.answers[pid] = this.settings.categories.map((_, i) => String(answers[i] || '').slice(0, 40));
  }

  shout(pid, answers) {
    if (this.phase !== 'writing' || !this.roster.includes(pid)) return;
    this.draft(pid, answers);
    if (!this.check(pid).every((st) => st === 'ok')) return; // con relleno no se puede gritar
    this.beginStopping(pid);
  }

  beginStopping(pid) {
    this.bastaBy = pid;
    this.phase = 'stopping';
    const ms = this.settings.stopSeconds * 1000;
    this.endsAt = this.room.now() + ms;
    this.later(ms, () => this.lockNow());
  }

  lockNow() {
    this.phase = 'locking';
    this.endsAt = null;
    this.later(LOCK_GRACE_MS, () => this.beginReview());
  }

  beginReview() {
    this.phase = 'review';
    this.endsAt = null;
    this.votes = {};
    this.ready = new Set(this.roster.filter(isBot));
  }

  vote(pid, cat, target) {
    if (this.phase !== 'review') return;
    if (!this.roster.includes(pid) || pid === target || !this.roster.includes(target)) return;
    const key = `${cat}|${target}`;
    const list = this.votes[key] || [];
    this.votes[key] = list.includes(pid) ? list.filter((v) => v !== pid) : [...list, pid];
    // Cambiar un voto des-marca el "listo" de quien votó
    this.ready.delete(pid);
  }

  markReady(pid) {
    if (this.phase !== 'review' || !this.roster.includes(pid)) return;
    if (this.ready.has(pid)) this.ready.delete(pid);
    else this.ready.add(pid);
    const waiting = this.roster.filter((id) => this.room.isConnected(id) && !this.ready.has(id));
    if (waiting.length === 0) this.score();
  }

  forceScore(pid) {
    if (pid !== this.room.hostId || this.phase !== 'review') return;
    this.score();
  }

  next(pid) {
    if (pid !== this.room.hostId || this.phase !== 'results') return;
    if (this.round >= this.settings.rounds) {
      this.phase = 'final';
    } else {
      this.nextRound();
    }
  }

  backToSetup(pid) {
    if (pid !== this.room.hostId) return;
    this.reset();
  }

  // ---------- calificación ----------

  check(pid) {
    return checkSheet(this.answers[pid], this.letter, this.settings.categories);
  }

  // Lo que dice checkSheet, más 'voted' si los demás la rechazaron
  evaluate() {
    const cats = this.settings.categories;
    const voters = this.roster.filter((id) => this.room.isConnected(id));
    const cells = {};
    for (const pid of this.roster) {
      const checked = this.check(pid);
      cells[pid] = cats.map((_, i) => {
        const text = (this.answers[pid] || [])[i] || '';
        const v = this.votes[`${i}|${pid}`] || [];
        const others = voters.filter((id) => id !== pid).length;
        let status = checked[i];
        if (status === 'ok' && others > 0 && v.length * 2 > others) status = 'voted';
        return { text, status, votes: v, norm: normalize(text), points: 0, dup: false };
      });
    }
    cats.forEach((_, i) => {
      const groups = {};
      for (const pid of this.roster) {
        const c = cells[pid][i];
        if (c.status === 'ok') groups[c.norm] = (groups[c.norm] || 0) + 1;
      }
      for (const pid of this.roster) {
        const c = cells[pid][i];
        if (c.status !== 'ok') continue;
        c.dup = groups[c.norm] > 1;
        c.points = c.dup ? 50 : 100;
      }
    });
    return cells;
  }

  score() {
    const cells = this.evaluate();
    const roundPoints = {};
    for (const pid of this.roster) {
      roundPoints[pid] = cells[pid].reduce((s, c) => s + c.points, 0);
      this.totals[pid] = (this.totals[pid] || 0) + roundPoints[pid];
    }
    this.roundResult = { cells, roundPoints };
    this.history.push({ round: this.round, letter: this.letter, roundPoints });
    this.phase = 'results';
    this.endsAt = null;
  }

  // ---------- guardar / restaurar (para pasar la corona sin perder la partida) ----------

  serialize() {
    const { bots, phase, settings, round, letter, usedLetters, roster, answers, bastaBy, endsAt, votes, roundResult, totals, history } = this;
    return { bots, phase, settings, round, letter, usedLetters, roster, answers, bastaBy, endsAt, votes, roundResult, totals, history, ready: [...this.ready] };
  }

  hydrate(data) {
    if (!data) return this;
    Object.assign(this, data);
    this.settings = { ...defaultSettings(), ...(data.settings || {}) };
    this.ready = new Set(data.ready || []);
    for (const k of ['usedLetters', 'roster', 'history', 'bots']) this[k] = this[k] || [];
    for (const k of ['answers', 'votes', 'totals']) this[k] = this[k] || {};
    return this;
  }

  // Reprograma los relojes al tomar la corona a media partida.
  resume() {
    const left = Math.max(0, (this.endsAt || 0) - this.room.now());
    if (this.phase === 'spin') this.later(left, () => this.beginWriting());
    else if (this.phase === 'writing' && this.endsAt) this.later(left, () => this.beginStopping(null));
    else if (this.phase === 'stopping') this.later(left, () => this.lockNow());
    else if (this.phase === 'locking') this.later(LOCK_GRACE_MS, () => this.beginReview());
    if (this.phase === 'writing') this.planBots();
  }

  // ---------- vista para cada jugador ----------

  view(pid) {
    const base = {
      bots: this.bots,
      phase: this.phase,
      settings: this.settings,
      round: this.round,
      letter: this.phase === 'setup' ? null : this.letter,
      usedLetters: this.usedLetters,
      roster: this.roster,
      bastaBy: this.bastaBy,
      endsAt: this.endsAt,
      totals: this.totals,
      history: this.history,
      ready: [...this.ready],
      alphabet: ALPHABET,
    };
    if (['writing', 'stopping', 'locking', 'spin'].includes(this.phase)) {
      // Nadie ve las respuestas ajenas mientras se escribe: sólo cuántas buenas lleva cada quien.
      base.progress = {};
      for (const id of this.roster) {
        base.progress[id] = this.check(id).filter((st) => st === 'ok').length;
      }
      base.mine = this.answers[pid] || null;
    }
    if (this.phase === 'review') {
      base.cells = this.evaluate();
    }
    if (this.phase === 'results' || this.phase === 'final') {
      base.cells = this.roundResult?.cells;
      base.roundPoints = this.roundResult?.roundPoints;
    }
    return base;
  }
}
