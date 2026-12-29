import { startScene, spr } from './pixel.js?v=9060d69';
import { sfx } from './sfx.js?v=9060d69';
import { ask, esc, patch, toast } from './ui.js?v=9060d69';
import { createNet, isConfigured } from './net.js?v=9060d69';
import { initChat, updateChat } from './chat.js?v=9060d69';
import * as Home from './screens/home.js?v=9060d69';
import * as Lobby from './screens/lobby.js?v=9060d69';
import { fitWindow, clearFit } from './fit.js?v=9060d69';
// Las pantallas de cada juego se bajan sólo cuando alguien entra a ese juego.
const GAME_SCREENS = {
  basta: () => import('./screens/basta.js?v=9060d69'),
  ocho: () => import('./screens/ocho.js?v=9060d69'),
  naval: () => import('./screens/naval.js?v=9060d69'),
};
const loadedScreens = {};
const loadingScreens = {};
function gameScreen(id) {
  if (loadedScreens[id]) return loadedScreens[id];
  if (!loadingScreens[id]) {
    loadingScreens[id] = GAME_SCREENS[id]()
      .then((m) => {
        loadedScreens[id] = m;
        render();
      })
      .catch(() => {
        // Sin conexión o una versión nueva a medio publicar: se reintenta en un momento.
        delete loadingScreens[id];
        toast('No se pudo cargar el juego. Reintentando…', 'err');
        setTimeout(render, 2500);
      });
  }
  return null;
}
import * as Setup from './screens/setup-firebase.js?v=9060d69';

startScene(document.getElementById('bg'));

// ---------------------------------------------------------------------------
// Perfil local (sin cuentas: tu identidad vive en este dispositivo)
// ---------------------------------------------------------------------------

function makeId() {
  if (window.crypto?.randomUUID) return crypto.randomUUID();
  return 'p-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function loadProfile() {
  try {
    const p = JSON.parse(localStorage.getItem('recreo:profile') || '{}');
    return { pid: p.pid || makeId(), name: p.name || '', avatar: p.avatar || 'gato' };
  } catch {
    return { pid: makeId(), name: '', avatar: 'gato' };
  }
}

// Ruta base: funciona igual en localhost que en usuario.github.io/repo/
const BASE = location.pathname.replace(/[^/]*$/, '');
const setUrl = (code) => history.replaceState(null, '', code ? `${BASE}?sala=${code}` : BASE);

const configured = isConfigured();
let net = null;

const api = {
  profile: loadProfile(),
  state: null,
  connected: false,
  joining: false,
  invite: new URLSearchParams(location.search).get('sala')?.toUpperCase() || null,

  saveProfile() {
    localStorage.setItem('recreo:profile', JSON.stringify(this.profile));
  },
  serverNow() {
    return net ? net.now() : Date.now();
  },
  remaining(endsAt) {
    return endsAt ? Math.max(0, endsAt - this.serverNow()) : null;
  },
  isHost() {
    return !!this.state && this.state.hostId === this.state.me;
  },
  game(action, payload) {
    if (action === 'draft') return net.draft(payload, this.state?.game?.round);
    net.action(action, payload);
  },
  chat(text) {
    net.chat(text);
  },
  selectGame(id) {
    net.action('selectGame', id);
  },
  closeGame() {
    net.action('closeGame');
  },
  inviteLink() {
    return `${location.origin}${BASE}?sala=${this.state?.code || ''}`;
  },

  async create() {
    sfx.unlock();
    this.joining = this.busy = true;
    render();
    onJoined(await net.create(this.profile).catch(netError));
  },
  async join(code) {
    sfx.unlock();
    this.joining = this.busy = true;
    render();
    onJoined(await net.join(code, this.profile).catch(netError));
  },
  leave() {
    net.leave();
    this.state = null;
    this.invite = null;
    localStorage.removeItem('recreo:room');
    setUrl(null);
    render();
  },
};
api.saveProfile();

function netError(err) {
  console.error(err);
  const msg = String(err?.code || err?.message || '');
  if (msg.includes('admin-restricted') || msg.includes('operation-not-allowed')) {
    return { ok: false, error: 'Falta activar el acceso anónimo en Firebase (Authentication → Anónimo).' };
  }
  if (msg.includes('api-key-not-valid') || msg.includes('invalid-api-key')) {
    return { ok: false, error: 'La configuración de Firebase no es válida: revisa js/firebase-config.js.' };
  }
  if (msg.includes('PERMISSION_DENIED') || msg.includes('permission')) {
    return { ok: false, error: 'Firebase rechazó el acceso: revisa las reglas de la base de datos.' };
  }
  return { ok: false, error: 'No hubo conexión. Intenta otra vez.' };
}

function onJoined(res) {
  api.joining = api.busy = false;
  if (!res?.ok) {
    toast(res?.error || 'No se pudo entrar a la sala.', 'err');
    localStorage.removeItem('recreo:room');
    if (api.invite) {
      api.invite = null;
      setUrl(null);
    }
    render();
    return;
  }
  sfx.join();
  localStorage.setItem('recreo:room', res.code);
  setUrl(res.code);
  render();
}

function onState(state) {
  const prev = api.state;
  api.state = state;
  if (prev && prev.code === state.code) {
    const before = new Set(prev.players.filter((p) => p.online).map((p) => p.id));
    for (const p of state.players) {
      if (p.online && !p.bot && !before.has(p.id) && p.id !== state.me) {
        toast(`${p.name} entró a la sala`);
        sfx.join();
      }
    }
    if (prev.hostId !== state.hostId && state.hostId === state.me) toast('Ahora tú tienes la corona');
  }
  render();
}

// ---------------------------------------------------------------------------
// Pantallas
// ---------------------------------------------------------------------------

const root = document.getElementById('app');
root.innerHTML = `<header class="topbar" id="topbar"></header><main id="screen"></main><div id="conn"></div>`;
let screenEl = document.getElementById('screen');
let current = { key: null, screen: null };

function pick() {
  if (!configured) return { key: 'setup', screen: Setup };
  const s = api.state;
  // busy: se entró desde la portada, y ahí se queda hasta que la sala esté lista
  if (!s) return api.joining && !api.busy ? { key: 'loading', screen: Loading } : { key: `home-${api.invite || ''}`, screen: Home };
  if (s.game && GAME_SCREENS[s.gameId]) {
    const m = gameScreen(s.gameId);
    if (m) return { key: m.key(api), screen: m };
    // Mientras se descarga el juego se sigue viendo la sala, sin pantalla intermedia
    return current.screen === Lobby ? current : { key: 'loading-game', screen: LoadingGame };
  }
  return { key: 'lobby', screen: Lobby };
}

// Tarjeta de espera: tu personaje, qué está pasando y los puntitos
const waitCard = (text) => `<div class="loading"><div class="wait-card" role="status">${spr(api.profile.avatar, 5, 'bob')}<b>${text}</b><div class="dots"><i></i><i></i><i></i></div></div></div>`;

const LoadingGame = {
  mount(el) {
    el.innerHTML = waitCard('Abriendo el juego');
    fitWindow(() => {});
  },
  unmount: clearFit,
};

const Loading = {
  mount(el) {
    el.innerHTML = waitCard('Entrando a la sala');
    fitWindow(() => {});
  },
  unmount: clearFit,
};

// Portada y sala comparten barra y panel: al pasar de una a otra la barra se desliza a su
// lugar y el panel se estira, en vez de cambiar de golpe.
const SLIDES = [Home, Loading, Lobby];

function snapshot() {
  if (!SLIDES.includes(current.screen) && !/:setup:$|^basta:(spin|play|review|results|final):|^ocho:(play|final):|^naval:(place|play|final):/.test(current.key)) return null;
  const rect = (q) => document.querySelector(q)?.getBoundingClientRect();
  return { bar: rect('#topbar'), mute: rect('#topbar [data-mute]'), box: rect('#screen .box'), room: rect('#topbar [data-leave]') };
}

function slide(from) {
  const to = snapshot();
  if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const e = Number(getComputedStyle(root).getPropertyValue('--e')) || 1;
  const opts = { duration: 520, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'backwards' };
  const top = document.getElementById('topbar');
  const y = `0 ${(from.bar.top - to.bar.top) / e}px`;
  screenEl.classList.remove('fade-in');
  top.animate([{ translate: y }, { translate: '0 0' }], opts);
  if (from.mute && to.mute) {
    const x = `${(from.mute.left - to.mute.left) / e}px 0`;
    top.querySelector('[data-mute]').animate([{ translate: x }, { translate: '0 0' }], opts);
  }
  // El código y Salir sólo aparecen poco a poco si antes no estaban
  if (!from.room) top.querySelectorAll('[data-copy-code], [data-leave]').forEach((b) =>
    b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 260, fill: 'backwards' }),
  );
  const box = screenEl.querySelector('.box');
  if (!from.box || !box) {
    screenEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    return;
  }
  // El alto de la pantalla se fija mientras tanto: si no, lo centrado se movería solo
  const el = screenEl;
  el.style.height = `${el.getBoundingClientRect().height / e}px`;
  el.animate([{ translate: y }, { translate: '0 0' }], opts);
  const size = (h) => ({ height: `${h / e}px`, maxHeight: 'none', overflow: 'hidden' });
  const grow = box.animate([size(from.box.height), size(to.box.height)], opts);
  grow.onfinish = grow.oncancel = () => (el.style.height = '');
  [...box.children].forEach((c) => c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1 }], { duration: 520, fill: 'backwards' }));
}

function renderTopbar() {
  const top = document.getElementById('topbar');
  const s = api.state;
  const sound = `<button class="btn small icon" data-mute aria-label="${sfx.muted ? 'Activar sonido' : 'Silenciar'}" title="Sonido">${spr(sfx.muted ? 'mudo' : 'bocina', 2)}</button>`;
  const html = s
    ? `<span class="brand logo">RECREO</span>
       <div class="row nowrap gap-s">
         <button class="btn code-chip" data-copy-code title="Toca para copiar el código">
           <span class="k">Código<span class="k-long"> de sala</span></span>
           <b>${esc(s.code)}</b>
         </button>
         ${sound}
         <button class="btn small red" data-leave>Salir</button>
       </div>`
    : `<span class="brand logo">RECREO</span><div class="row nowrap gap-s">${sound}</div>`;
  patch(top, html);
}

// Copia y avisa; si el navegador no deja, enseña el texto para copiarlo a mano.
function copy(code, done, failed) {
  const show = (title, text) => ask({ title, text, code, ok: 'Listo', cancel: '', icon: api.profile.avatar });
  return (navigator.clipboard?.writeText(code) || Promise.reject()).then(
    () => show(done, 'Pásaselo a tus amigos para que entren.'),
    () => show(failed, 'No se pudo copiar solo: selecciónalo y cópialo.'),
  );
}

const inviteText = () => `¡Vente a jugar! Sala ${api.state.code}`;

// Menú de compartir del sistema. Devuelve false si no se pudo abrir.
async function nativeShare() {
  try {
    await navigator.share({ title: 'Recreo', text: inviteText(), url: api.inviteLink() });
    return true;
  } catch (err) {
    return err?.name === 'AbortError'; // cerró el menú
  }
}

// Redes a las que se puede mandar el enlace desde la computadora.
function shareNets(url) {
  const u = encodeURIComponent(url);
  const t = encodeURIComponent(inviteText());
  const nets = [
    ['whatsapp', 'WhatsApp', `https://wa.me/?text=${t}%20${u}`],
    ['telegram', 'Telegram', `https://t.me/share/url?url=${u}&text=${t}`],
    ['facebook', 'Facebook', `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ['equis', 'X', `https://twitter.com/intent/tweet?text=${t}&url=${u}`],
    ['correo', 'Correo', `mailto:?subject=${encodeURIComponent('Recreo')}&body=${t}%20${u}`],
  ];
  const more = navigator.share ? `<button type="button" class="net" data-net="mas"><i class="n-mas">${spr('mas', 2)}</i>Más</button>` : '';
  return `<div class="nets ${more ? '' : 'five'}">${nets
    .map(([id, name, href]) => `<a class="net" data-net="${id}" href="${esc(href)}" target="_blank" rel="noopener noreferrer"><i class="n-${id}">${spr(id, 2)}</i>${name}</a>`)
    .join('')}${more}</div>`;
}

// En celular abre el menú de compartir del teléfono; en computadora, las redes y el enlace.
async function invite() {
  const url = api.inviteLink();
  if (navigator.share && matchMedia('(pointer: coarse)').matches && (await nativeShare())) return;
  const yes = await ask({
    title: 'Invita a alguien',
    text: 'Con este enlace entran directo a la sala.',
    code: url,
    extra: shareNets(url),
    ok: 'Copiar enlace',
    cancel: 'Cerrar',
    tone: 'green',
    icon: api.profile.avatar,
  });
  if (yes) copy(url, 'El enlace fue copiado', 'Copia este enlace');
}

document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-mute],[data-leave],[data-copy-code],[data-invite],[data-net]');
  if (!t) return;
  if (t.hasAttribute('data-net')) {
    t.closest('dialog').close('no');
    if (t.dataset.net === 'mas') nativeShare().then((ok) => ok || toast('No se pudo abrir el menú de compartir'));
    return;
  }
  if (t.hasAttribute('data-copy-code')) {
    const code = api.state.code;
    sfx.pop();
    copy(code, 'El código fue copiado', 'Copia este código');
    return;
  }
  if (t.hasAttribute('data-invite')) {
    sfx.pop();
    invite();
    return;
  }
  if (t.hasAttribute('data-mute')) {
    sfx.toggle();
    renderTopbar();
  } else if (t.hasAttribute('data-leave')) {
    sfx.pop();
    ask({
      title: '¿Salir de la sala?',
      text: `Puedes volver con el código ${api.state.code}.`,
      ok: 'Salir',
      cancel: 'Quedarme',
      icon: api.profile.avatar,
    }).then((yes) => {
      if (yes && api.state) api.leave();
    });
  }
});

function render() {
  const before = snapshot();
  renderTopbar();
  patch(
    document.getElementById('conn'),
    configured && !api.connected && api.state
      ? `<div class="conn-lost" role="status"><b>Reconectando</b><span class="dots"><i></i><i></i><i></i></span></div>`
      : '',
  );
  const view = pick();
  const changed = view.key !== current.key;
  if (changed) {
    current.screen?.unmount?.();
    // Contenedor nuevo en cada pantalla: así no se acumulan listeners viejos.
    const fresh = document.createElement('main');
    fresh.id = 'screen';
    fresh.className = 'fade-in';
    screenEl.replaceWith(fresh);
    screenEl = fresh;
    view.screen.mount(screenEl, api);
    current = view;
  }
  current.screen.update?.(api);
  if (changed) slide(before);
  updateChat();
}

api.rerender = render;
initChat(api);
// Si va a volver solo a su sala, no se enseña la portada un instante
api.joining = configured && !!api.profile.name && !!(localStorage.getItem('recreo:room') || api.invite);
render();
boot();

function boot() {
  if (!configured) return;
  net = createNet({
    onState,
    onUser(uid) {
      if (api.profile.pid !== uid) {
        api.profile.pid = uid;
        api.saveProfile();
      }
    },
    onConnection(ok) {
      api.connected = ok;
      render();
    },
    onKicked(msg) {
      api.state = null;
      localStorage.removeItem('recreo:room');
      setUrl(null);
      toast(msg, 'err');
      render();
    },
  });

  // Reconexión automática: si estabas en una sala, vuelves a ella.
  const saved = localStorage.getItem('recreo:room');
  const code = saved || api.invite;
  if (code && api.profile.name) {
    api.joining = true;
    net
      .join(code, api.profile)
      .catch(netError)
      .then((res) => {
        if (res?.ok) return onJoined(res);
        api.joining = false;
        localStorage.removeItem('recreo:room');
        if (!saved || api.invite === code) toast(res?.error || 'Esa sala ya no existe.', 'err');
        api.invite = null;
        setUrl(null);
        render();
      });
  }
}

// Desbloquear el audio con el primer toque (requisito de los navegadores móviles).
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true });
