import { spr, confetti } from '../pixel.js?v=9060d69';
import { sfx } from '../sfx.js?v=9060d69';
import { esc, patch, playerById, toast } from '../ui.js?v=9060d69';
import { checkSheet } from '../games/basta-engine.js?v=9060d69';
import { mountPrep, updatePrep, unmountPrep } from './prep.js?v=9060d69';
import { fitWindow, clearFit, spans } from '../fit.js?v=9060d69';

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

const PHASE_GROUP = {
  setup: 'setup',
  spin: 'spin',
  writing: 'play',
  stopping: 'play',
  locking: 'play',
  review: 'review',
  results: 'results',
  final: 'final',
};

export function key(api) {
  const g = api.state.game;
  const grp = PHASE_GROUP[g.phase] || 'setup';
  return `basta:${grp}:${grp === 'setup' || grp === 'final' ? '' : g.round}`;
}

// Por qué no vale una respuesta (los estados de checkSheet)
const WHY = {
  letter: (l) => `va con ${l}`,
  short: () => 'muy corta',
  fake: () => 'no es palabra',
  category: () => 'es la categoría',
  repeat: () => 'ya la usaste',
};

function fmt(ms) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

let views = {};
let active = null;
let timers = [];
function every(ms, fn) {
  const id = setInterval(fn, ms);
  timers.push(() => clearInterval(id));
}
function after(ms, fn) {
  const id = setTimeout(fn, ms);
  timers.push(() => clearTimeout(id));
}

export function mount(el, api) {
  const grp = PHASE_GROUP[api.state.game.phase] || 'setup';
  active = views[grp];
  active.mount(el, api);
}

export function update(api) {
  active?.update?.(api);
}

export function unmount() {
  timers.forEach((f) => f());
  timers = [];
  active?.unmount?.();
  active = null;
}

function roundLabel(g) {
  return `Ronda ${g.round} de ${g.settings.rounds}`;
}

// ---------------------------------------------------------------------------
// 1. Configuración
// ---------------------------------------------------------------------------

const PRESETS = {
  Clásico: ['Nombre', 'Apellido', 'País o ciudad', 'Animal', 'Fruta o verdura', 'Color', 'Cosa'],
  Antojitos: ['Comida', 'Bebida', 'Postre', 'Fruta o verdura', 'Marca', 'Restaurante o puesto'],
  Cultura: ['Película o serie', 'Cantante o banda', 'Canción', 'Famoso', 'Personaje ficticio', 'Videojuego'],
  'Sin filtro': ['Insulto bonito', 'Excusa para no ir', 'Algo que da pena', 'Apodo', 'Lugar para una cita', 'Cosa en tu cajón'],
};

views.setup = {
  mount(el, api) {
    mountPrep(el, api, {
      id: 'basta',
      bots: 8,
      go: '¡A jugar!',
      wait: 'empiece',
      options: [
        { key: 'rounds', label: 'Rondas', icon: 'bandera', values: [[3, '3'], [5, '5'], [7, '7'], [10, '10']] },
        { key: 'timeLimit', label: 'Tiempo por ronda', icon: 'reloj', values: [[0, 'Sin límite'], [60, '1 min'], [90, '1:30 min'], [120, '2 min'], [180, '3 min']] },
        { key: 'stopSeconds', label: 'Tiempo tras ¡Basta!', icon: 'aviso', values: [[3, '3 seg'], [5, '5 seg'], [10, '10 seg']] },
        { key: 'categories', label: 'Categorías', icon: 'lapiz', values: Object.entries(PRESETS).map(([name, cats]) => [cats, name]), see: 'categorias' },
        { key: 'botLevel', label: 'Nivel de los bots', icon: 'robot', values: [['easy', 'Fácil'], ['normal', 'Normal']] },
      ],
      sheets: [
        {
          id: 'categorias',
          icon: 'lapiz',
          title: 'Categorías',
          sub: (g) => {
            const list = Object.keys(PRESETS).find((k) => PRESETS[k].join('|') === g.settings.categories.join('|'));
            return `${list ? `Lista ${list}: ` : ''}${g.settings.categories.length} por ronda`;
          },
          html: '<ol class="pp-list" data-cats></ol>',
        },
        {
          id: 'letras',
          label: 'Letras',
          icon: 'letras',
          title: 'Letras',
          value: (g, host) => (host ? 'Elegir letras' : 'Ver letras'),
          note: (g) => `${g.alphabet.length - g.settings.excluded.length} en juego`,
          sub: (g, host) => (host ? 'Toca una letra para quitarla o ponerla.' : 'Las letras apagadas no salen.'),
          html: `<div class="letters" data-letters></div>`,
        },
      ],
      rules: [
        `Sale una letra al azar.`,
        `Escribe una palabra con esa letra en cada categoría.`,
        `Cuando llenes todo, presiona <b>¡BASTA!</b> Los demás tienen unos segundos para terminar.`,
        `Se revisa entre todos: <b>100</b> si nadie más la puso, <b>50</b> si se repite, <b>0</b> si no vale.`,
      ],
    });

    const send = (patchObj) => {
      sfx.click();
      api.game('settings', { ...api.state.game.settings, ...patchObj });
    };

    el.addEventListener('click', (e) => {
      if (!api.isHost()) return;
      const t = e.target;
      const lt = t.closest('[data-letter]');
      if (lt) {
        const ex = new Set(api.state.game.settings.excluded);
        const l = lt.dataset.letter;
        ex.has(l) ? ex.delete(l) : ex.add(l);
        if (api.state.game.alphabet.length - ex.size < 5) return toast('Deja al menos 5 letras', 'err');
        return send({ excluded: [...ex] });
      }
    });
  },

  update(api) {
    const el = document.getElementById('screen');
    const g = api.state.game;
    const host = api.isHost();
    const st = g.settings;
    updatePrep(api);

    patch(el.querySelector('[data-cats]'), st.categories.map((c) => `<li>${esc(c)}</li>`).join(''));
    patch(
      el.querySelector('[data-letters]'),
      g.alphabet
        .map((l) => `<button data-letter="${l}" class="${st.excluded.includes(l) ? 'off' : ''}" ${host ? '' : 'disabled'} aria-pressed="${!st.excluded.includes(l)}">${l}</button>`)
        .join(''),
    );
  },
  unmount: unmountPrep,
};

// ---------------------------------------------------------------------------
// 2. Tómbola de letras
// ---------------------------------------------------------------------------

views.spin = {
  mount(el, api) {
    const g = api.state.game;
    el.innerHTML = `
      <div class="prep wr g-basta">
        <div class="box prep-box wr-spin">
          <p class="wr-round">${roundLabel(g)}</p>
          <div class="letter-tile" data-tile><span>?</span></div>
          <p class="wr-cap" data-caption>Sacando letra…</p>
        </div>
      </div>`;
    fitWindow(() => {});

    const span = el.querySelector('[data-tile] span');
    const pool = g.alphabet.filter((l) => !g.settings.excluded.includes(l));
    let last = '';
    const spinOnce = () => {
      const left = api.remaining(g.endsAt) ?? 0;
      if (left <= 300) {
        span.textContent = g.letter;
        patch(el.querySelector('[data-caption]'), `¡Con la <b>${g.letter}</b>!`);
        sfx.land();
        return;
      }
      let l;
      do l = pool[Math.floor(Math.random() * pool.length)];
      while (l === last && pool.length > 1);
      last = l;
      span.textContent = l;
      after(110, spinOnce);
    };
    spinOnce();
  },
  unmount: clearFit,
};

// ---------------------------------------------------------------------------
// 3. A escribir
// ---------------------------------------------------------------------------

// Mismo panel que el menú previo: letra arriba, categorías como tarjetas, y al lado
// los jugadores con su avance y el botón de ¡Basta!, que ocupa lo que sobre.
views.play = {
  mount(el, api) {
    const s = api.state;
    const g = s.game;
    const cats = g.settings.categories;
    const playing = g.roster.includes(s.me);
    this.answers = (g.mine || cats.map(() => '')).slice();
    this.lastPhase = null;
    this.lastCount = null;
    this.sendTimer = null;

    el.innerHTML = `
      <div class="prep wr g-basta" data-play>
        <div class="box prep-box">
          <header class="pp-hero" data-hero>
            <span class="pp-art"><span class="letter-tile"><span>${g.letter}</span></span></span>
            <div class="pp-about" data-head aria-live="polite"></div>
            <div class="wr-time" data-timer hidden></div>
          </header>

          ${
            playing
              ? `<form class="wr-cats ${cats.length > 8 ? 'many' : ''}" data-sheet autocomplete="off" spellcheck="false">
                  ${cats
                    .map(
                      (c, i) => `<label class="wr-cat" data-cat="${i}">
                        <span class="wr-name"><b>${esc(c)}</b><span data-state></span></span>
                        <input data-i="${i}" maxlength="40" value="${esc(this.answers[i] || '')}" placeholder="${g.letter}…" autocapitalize="sentences" autocomplete="off" autocorrect="off" enterkeyhint="next">
                      </label>`,
                    )
                    .join('')}
                </form>`
              : `<div class="wr-bench">${spr('reloj', 5)}<p>Llegaste a media ronda.<br>Entras en la siguiente.</p></div>`
          }

          <div class="wr-side ${g.roster.length > 4 ? 'crowd' : ''}">
            <section class="wr-players">
              <h4>Jugadores</h4>
              <div class="wr-racers" data-racers style="--n:${g.roster.length}"></div>
            </section>
            ${playing ? `<button type="button" class="btn red wr-basta" data-basta disabled><span>¡BASTA!<small data-left></small></span></button>` : ''}
          </div>
        </div>
      </div>`;
    fitWindow(() => {});

    if (playing) {
      const form = el.querySelector('[data-sheet]');
      form.addEventListener('input', (e) => {
        const i = Number(e.target.dataset.i);
        this.answers[i] = e.target.value;
        this.refreshCells(api);
        this.queueSend(api);
      });
      form.addEventListener('focusin', () => this.refreshCells(api));
      form.addEventListener('focusout', () => setTimeout(() => form.isConnected && this.refreshCells(api)));
      form.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        // Enter pasa a la siguiente; al final, a la primera que quedó vacía
        const fields = [...form.querySelectorAll('[data-i]')];
        const next = fields[Number(e.target.dataset.i) + 1] || fields.find((f) => !f.value.trim());
        if (next) next.focus();
        else e.target.blur();
      });
      form.addEventListener('submit', (e) => e.preventDefault());
      el.querySelector('[data-basta]').addEventListener('click', () => {
        sfx.basta();
        api.game('basta', this.answers);
      });
      this.refreshCells(api);
      // enfoca el primer campo vacío en escritorio
      if (window.innerWidth >= 900) {
        const first = this.answers.findIndex((a) => !a.trim());
        form.querySelector(`[data-i="${first < 0 ? 0 : first}"]`)?.focus({ preventScroll: true });
      }
    }

    this.head(`<h2>Con la ${g.letter}</h2><p>${roundLabel(g)}</p>`);
    every(200, () => this.tick(api));
  },

  // Texto de la tarjeta de arriba; stop: alguien gritó o se acabó el tiempo
  head(html, stop = false) {
    const el = document.getElementById('screen');
    el.querySelector('[data-hero]').classList.toggle('stop', stop);
    patch(el.querySelector('[data-head]'), html);
  },

  queueSend(api) {
    const phase = api.state.game.phase;
    clearTimeout(this.sendTimer);
    if (phase === 'stopping' || phase === 'locking') {
      api.game('draft', this.answers);
    } else {
      this.sendTimer = setTimeout(() => api.game('draft', this.answers), 280);
    }
  },

  refreshCells(api) {
    const el = document.getElementById('screen');
    const g = api.state.game;
    const checked = checkSheet(this.answers, g.letter, g.settings.categories);
    const filled = checked.filter((st) => st === 'ok').length;
    el.querySelectorAll('[data-cat]').forEach((c) => {
      const st = checked[Number(c.dataset.cat)];
      // A media palabra sólo se avisa si la letra no es; lo demás, al salir del campo
      const typing = c.contains(document.activeElement) && st !== 'letter';
      const good = st === 'ok';
      const bad = !good && st !== 'empty' && !typing;
      c.classList.toggle('good', good);
      c.classList.toggle('bad', bad);
      patch(c.querySelector('[data-state]'), good ? spr('palomita', 2) : bad ? WHY[st](g.letter) : '');
    });
    const btn = el.querySelector('[data-basta]');
    if (btn) {
      const total = g.settings.categories.length;
      const left = total - filled;
      const canShout = left === 0 && g.phase === 'writing';
      btn.disabled = !canShout;
      btn.classList.toggle('ready', canShout);
      btn.style.setProperty('--fill', filled / total); // se va llenando de rojo
      patch(
        el.querySelector('[data-left]'),
        g.phase !== 'writing' ? (g.bastaBy ? 'Alguien ya gritó' : 'Se acabó el tiempo') : left === 0 ? '¡Todo listo, grítalo!' : `Te falta${left === 1 ? '' : 'n'} ${left}`,
      );
    }
  },

  tick(api) {
    const g = api.state.game;
    const t = document.querySelector('#screen [data-timer]');
    if (!t) return;
    const left = api.remaining(g.endsAt);
    const stopping = g.phase === 'stopping';
    const n = Math.max(0, Math.ceil(left / 1000));
    t.hidden = left == null || !(stopping || g.phase === 'writing');
    t.classList.toggle('hurry', stopping || left < 10000);
    if (!t.hidden) patch(t, stopping ? `<b>${n}</b>` : `${spr('reloj', 2)}<b>${fmt(left)}</b>`);
    if (stopping && n !== this.lastCount) {
      this.lastCount = n;
      if (n > 0) sfx.count(n);
    }
  },

  update(api) {
    const s = api.state;
    const g = s.game;
    const total = g.settings.categories.length;

    // Avance de cada quien
    patch(
      document.querySelector('#screen [data-racers]'),
      g.roster
        .map((id) => {
          const p = playerById(s, id);
          const n = g.progress?.[id] || 0;
          return `<div class="wr-racer ${id === s.me ? 'me' : ''} ${n === total ? 'done' : ''}" title="${esc(p.name)}">
            ${spr(p.avatar, 2)}<span class="nm">${esc(id === s.me ? 'Tú' : p.name)}</span><b>${n}/${total}</b>
            <i style="--p:${n / total}"></i>
          </div>`;
        })
        .join(''),
    );

    if (g.phase !== this.lastPhase) {
      const prev = this.lastPhase;
      this.lastPhase = g.phase;
      if (g.phase === 'stopping') this.onStop(api, prev);
      if (g.phase === 'locking') this.onLock(api);
    }
    this.refreshCells(api);
    this.tick(api);
  },

  onStop(api, prev) {
    const s = api.state;
    const g = s.game;
    const who = g.bastaBy ? playerById(s, g.bastaBy) : null;
    const mine = g.bastaBy === s.me;
    if ((prev === 'writing' || prev === null) && !mine) sfx.basta();
    this.head(
      `<h2>${who ? '¡BASTA!' : '¡Se acabó el tiempo!'}</h2>
       <p>${mine ? 'Los demás tienen unos segundos…' : `${who ? `${esc(who.name)} ya terminó. ` : ''}¡Rápido, acaba lo que puedas!`}</p>`,
      true,
    );
    this.queueSend(api);
  },

  onLock(api) {
    document.querySelectorAll('#screen [data-i]').forEach((i) => {
      i.disabled = true;
      i.blur();
    });
    api.game('draft', this.answers);
    sfx.lock();
    this.head('<h2>¡Lápices abajo!</h2><p>Juntando las hojas…</p>', true);
  },

  unmount() {
    clearTimeout(this.sendTimer);
    clearFit();
  },
};

// ---------------------------------------------------------------------------
// 4. Revisión entre todos
// ---------------------------------------------------------------------------

function cellBadge(c) {
  if (c.status !== 'ok') return `<span class="pts p0">0</span>`;
  return c.dup ? `<span class="pts p50">50</span>` : `<span class="pts">100</span>`;
}

// Mismo panel que al escribir: una tarjeta por categoría (con scroll dentro de su
// sección si no caben) y al lado quién ya terminó de revisar, con sus puntos.
views.review = {
  mount(el, api) {
    const g = api.state.game;
    el.innerHTML = `
      <div class="prep wr rv g-basta ${g.roster.length === 1 ? 'alone' : ''}">
        <div class="box prep-box">
          <header class="pp-hero">
            <span class="pp-art"><span class="letter-tile"><span>${g.letter}</span></span></span>
            <div class="pp-about"><h2>¡A revisar!</h2><p>${roundLabel(g)}. Toca ${spr('tache', 1)} si una palabra no vale.</p></div>
          </header>
          <div class="rv-cats" data-grid>
            ${g.settings.categories.map((c, i) => `<section class="rv-cat"><h3 class="wr-name"><b>${esc(c)}</b></h3><div data-answers="${i}"></div></section>`).join('')}
          </div>
          <div class="wr-side ${g.roster.length > 4 ? 'crowd' : ''}">
            <section class="wr-players">
              <div class="set-head"><h4>Jugadores</h4><span class="muted small" data-waiting></span></div>
              <div class="wr-racers" data-racers style="--n:${g.roster.length}"></div>
            </section>
            <div class="rv-go" data-dock></div>
          </div>
        </div>
      </div>`;
    fitWindow(() => this.layout());

    el.addEventListener('click', (e) => {
      const v = e.target.closest('[data-vote]');
      if (v) {
        sfx.vote();
        const [cat, target] = v.dataset.vote.split('|');
        api.game('vote', { cat: Number(cat), target });
      }
      if (e.target.closest('[data-ready]')) {
        sfx.click();
        api.game('ready');
      }
      if (e.target.closest('[data-force]')) {
        sfx.click();
        api.game('force');
      }
    });
  },

  layout() {
    const list = document.querySelector('#screen [data-grid]');
    if (!list) return;
    list.classList.remove('scrolls');
    list.classList.toggle('scrolls', list.scrollHeight > list.clientHeight + 1);
  },

  update(api) {
    const s = api.state;
    const g = s.game;
    const el = document.getElementById('screen');
    const me = s.me;
    const inRoster = g.roster.includes(me);
    const focus = document.activeElement?.dataset?.vote; // al votar se rehace la fila

    g.settings.categories.forEach((_, i) => {
      const blank = g.roster.filter((pid) => g.cells[pid][i].status === 'empty');
      const rows = g.roster
        .filter((pid) => !blank.includes(pid))
        .map((pid) => {
          const p = playerById(s, pid);
          const c = g.cells[pid][i];
          const canVote = inRoster && pid !== me && (c.status === 'ok' || c.status === 'voted');
          const why = c.status === 'voted' ? 'no se la valieron' : WHY[c.status]?.(g.letter);
          return `<div class="rv-ans ${pid === me ? 'mine' : ''} ${c.status === 'ok' ? '' : 'no'}">
            ${spr(p.avatar, 2)}
            <div class="rv-txt"><b>${esc(c.text)}</b><small>${esc(pid === me ? 'Tú' : p.name)}${why ? `: <em>${why}</em>` : ''}</small></div>
            ${canVote ? `<button type="button" class="rv-vote" data-vote="${i}|${esc(pid)}" aria-pressed="${c.votes.includes(me)}" aria-label="No vale: ${esc(c.text)}" title="No vale">${spr('tache', 2)}${c.votes.length || ''}</button>` : c.votes.length ? `<span class="rv-count">${spr('tache', 1)}${c.votes.length}</span>` : ''}
            ${cellBadge(c)}
          </div>`;
        })
        .join('');
      const none = blank.length
        ? `<p class="rv-none">${blank.map((id) => `<span title="${esc(playerById(s, id).name)}">${spr(playerById(s, id).avatar, 1)}</span>`).join('')}Sin respuesta</p>`
        : '';
      patch(el.querySelector(`[data-answers="${i}"]`), rows + none);
    });
    if (focus && !document.activeElement?.dataset?.vote) el.querySelector(`[data-vote="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });

    const ready = new Set(g.ready);
    const amReady = ready.has(me);
    const people = g.roster.filter((id) => playerById(s, id).online && !playerById(s, id).bot);
    const waiting = people.filter((id) => !ready.has(id)).length;
    patch(el.querySelector('[data-waiting]'), waiting === 0 ? 'Calificando…' : `Falta${waiting === 1 ? '' : 'n'} ${waiting}`);
    patch(
      el.querySelector('[data-racers]'),
      g.roster
        .map((id) => {
          const p = playerById(s, id);
          const pts = g.cells[id].reduce((sum, c) => sum + c.points, 0);
          return `<div class="wr-racer ${id === me ? 'me' : ''} ${ready.has(id) ? 'ok' : ''}" title="${esc(p.name)}${ready.has(id) ? ': listo' : ''}">
            ${spr(p.avatar, 2)}<span class="nm">${esc(id === me ? 'Tú' : p.name)}</span>${ready.has(id) ? spr('palomita', 2) : '<u></u>'}<b>${pts}</b>
          </div>`;
        })
        .join(''),
    );
    // "Calificar ya" sólo hace falta si hay que dejar de esperar a otra persona
    const force = api.isHost() && (people.some((id) => id !== me) || !inRoster);
    patch(
      el.querySelector('[data-dock]'),
      `${force ? `<button type="button" class="btn" data-force>Calificar ya</button>` : ''}
       ${inRoster ? `<button type="button" class="btn ${amReady ? 'yellow' : 'green'} rv-ready" data-ready><span>${amReady ? 'Seguir viendo' : '¡Listo!'}<small>${amReady ? 'Esperando a los demás' : 'Ya revisé todo'}</small></span></button>` : ''}`,
    );
    this.layout();
  },

  unmount: clearFit,
};

// ---------------------------------------------------------------------------
// 5. Resultados de la ronda
// ---------------------------------------------------------------------------

// Lugares por puntos totales; si hay empate comparten número.
function ranking(g) {
  const ids = Object.keys(g.totals).sort((a, b) => g.totals[b] - g.totals[a]);
  return ids.map((id) => ({ id, total: g.totals[id], pos: ids.findIndex((x) => g.totals[x] === g.totals[id]) + 1 }));
}

function rankRows(s, rank) {
  return rank
    .map(({ id, total, pos }) => {
      const p = playerById(s, id);
      return `<div class="wr-racer ${id === s.me ? 'me' : ''}" title="${esc(p.name)}">
        <span class="rk ${pos === 1 && total > 0 ? 'top' : ''}">${pos}</span>${spr(p.avatar, 2)}<span class="nm">${esc(id === s.me ? 'Tú' : p.name)}</span><b>${total}</b>
      </div>`;
    })
    .join('');
}

// Título según quién tiene más puntos: gana uno, hay empate o nadie sumó.
function headline(s, points, what) {
  const best = Math.max(0, ...Object.values(points));
  const top = Object.keys(points).filter((id) => points[id] === best);
  if (!best) return 'Nadie sumó puntos';
  if (top.length > 1) return `¡Empate${what ? ` en ${what}` : ''}!`;
  const tail = what ? ` ${what}` : '';
  return top[0] === s.me ? `¡Ganaste${tail}!` : `¡${esc(playerById(s, top[0]).name)} ${what ? 'ganó' : 'gana'}${tail}!`;
}

const waitHost = (s) => `<p class="rs-wait">Esperando a que ${esc(playerById(s, s.hostId).name)} siga…</p>`;

// Una sola hoja con dos acomodos (los decide layout): tabla, o una tarjeta por jugador
// cuando la pantalla es vertical, no caben las columnas o casi nadie juega.
views.results = {
  mount(el, api) {
    const s = api.state;
    const g = s.game;
    const cats = g.settings.categories;
    const rank = ranking(g);
    this.last = g.round >= g.settings.rounds;
    el.innerHTML = `
      <div class="prep wr rv rs g-basta">
        <div class="box prep-box">
          <header class="pp-hero">
            <span class="pp-art"><span class="letter-tile"><span>${g.letter}</span></span></span>
            <div class="pp-about"><h2>${headline(s, g.roundPoints, 'la ronda')}</h2><p>${roundLabel(g)}. Así quedó la hoja.</p></div>
          </header>
          <div class="rs-sheet" data-sheet style="--c:${cats.length}">
            <div class="rs-head"><span></span>${cats.map((c) => `<b title="${esc(c)}">${esc(c)}</b>`).join('')}</div>
            ${rank
              .filter(({ id }) => g.cells[id])
              .map(({ id, total, pos }) => {
                const p = playerById(s, id);
                return `<section class="rs-row ${id === s.me ? 'me' : ''}">
                  <div class="rs-who"><span class="rk ${pos === 1 && total > 0 ? 'top' : ''}">${pos}</span>${spr(p.avatar, 2)}<span class="nm" title="${esc(p.name)}">${esc(id === s.me ? 'Tú' : p.name)}</span><small>+${g.roundPoints[id]}</small><b>${total}</b></div>
                  ${g.cells[id]
                    .map((c, i) => {
                      const why = c.status === 'voted' ? 'no se la valieron' : WHY[c.status]?.(g.letter);
                      const tone = c.status !== 'ok' ? 'p0' : c.dup ? 'p50' : 'p100';
                      return `<div class="rs-cell ${tone} ${why ? 'no' : ''}" title="${esc(c.text ? c.text + (why ? `: ${why}` : '') : 'Sin respuesta')}"><i>${esc(cats[i])}</i><span>${c.text ? esc(c.text) : '—'}</span><em>${tone.slice(1)}</em></div>`;
                    })
                    .join('')}
                </section>`;
              })
              .join('')}
          </div>
          <div class="wr-side ${rank.length > 4 ? 'crowd' : ''}">
            <section class="wr-players">
              <div class="set-head"><h4>Tabla general</h4></div>
              <div class="wr-racers">${rankRows(s, rank)}</div>
            </section>
            <div class="rv-go" data-next></div>
          </div>
        </div>
      </div>`;
    fitWindow(() => this.layout());
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-nextround]')) {
        sfx.click();
        api.game('next');
      }
    });
    // Cascada de sonidos de puntos
    const n = Math.min(8, g.roster.length * 2);
    for (let i = 0; i < n; i++) after(120 * i, () => sfx.score(i));
  },

  layout() {
    const sheet = document.querySelector('#screen [data-sheet]');
    if (!sheet) return;
    const app = document.getElementById('app').classList;
    const rows = sheet.querySelectorAll('.rs-row');
    const n = rows[0]?.querySelectorAll('.rs-cell').length || 0;
    const tall = app.contains('fit-tall');
    const cards = tall || rows.length < 3 || (sheet.clientWidth - 128) / n < 60; // columnas angostas cortan las palabras
    sheet.classList.remove('scrolls');
    sheet.classList.toggle('cards', cards);
    // En tarjeta, la última fila de palabras siempre llena el ancho
    const { tracks, normal, last, from } = spans(n, tall && window.innerWidth < 700 ? 3 : 4);
    sheet.style.setProperty('--t', tracks);
    rows.forEach((r) =>
      r.querySelectorAll('.rs-cell').forEach((c, i) => {
        c.style.gridColumn = cards ? `span ${i < from ? normal : last}` : '';
      }),
    );
    sheet.classList.toggle('scrolls', sheet.scrollHeight > sheet.clientHeight + 1);
  },

  update(api) {
    const s = api.state;
    patch(
      document.querySelector('#screen [data-next]'),
      api.isHost()
        ? `<button type="button" class="btn ${this.last ? 'yellow' : 'green'} rv-ready" data-nextround>${this.last ? '¡Ver quién ganó!' : 'Siguiente ronda'}</button>`
        : waitHost(s),
    );
    this.layout();
  },

  unmount: clearFit,
};

// ---------------------------------------------------------------------------
// 6. Final: podio
// ---------------------------------------------------------------------------

views.final = {
  mount(el, api) {
    const s = api.state;
    const g = s.game;
    const rank = ranking(g);
    const step = (r, i) =>
      r
        ? `<div class="fn-step h${r.pos}">
            ${r.pos === 1 && r.total > 0 ? spr('corona', 2) : ''}
            <span class="fn-who ${i === 1 ? 'bob' : ''}">${spr(playerById(s, r.id).avatar, i === 1 ? 5 : 4)}</span>
            <b>${esc(r.id === s.me ? 'Tú' : playerById(s, r.id).name)}</b>
            <div class="fn-block p${r.pos}"><span>${r.pos}</span><small>${r.total} pts</small></div>
          </div>`
        : '';

    el.innerHTML = `
      <div class="prep wr rv rs fn g-basta">
        <div class="box prep-box">
          <section class="fn-stage">
            <header><h2>${headline(s, g.totals, '')}</h2></header>
            <div class="fn-podium">${step(rank[1], 2)}${step(rank[0], 1)}${step(rank[2], 3)}</div>
          </section>
          <div class="wr-side ${rank.length > 4 ? 'crowd' : ''}">
            <section class="wr-players">
              <div class="set-head"><h4>Tabla final</h4></div>
              <div class="wr-racers" data-rank>${rankRows(s, rank)}</div>
            </section>
            <div class="rv-go" data-actions></div>
          </div>
        </div>
      </div>`;
    fitWindow(() => this.layout());
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-change]')) api.closeGame();
      if (e.target.closest('[data-again]')) api.game('setup');
    });
    sfx.fanfare();
    confetti(2500);
  },

  layout() {
    const list = document.querySelector('#screen [data-rank]');
    if (!list) return;
    list.classList.remove('scrolls');
    list.classList.toggle('scrolls', list.scrollHeight > list.clientHeight + 1);
  },

  update(api) {
    const s = api.state;
    patch(
      document.querySelector('#screen [data-actions]'),
      api.isHost()
        ? `<button type="button" class="btn" data-change>Cambiar de juego</button><button type="button" class="btn green rv-ready" data-again>Otra partida</button>`
        : waitHost(s),
    );
    this.layout();
  },

  unmount: clearFit,
};
