// Cero scroll: la pantalla se diseña a un tamaño y se escala entera (zoom en #app)
// para llenar la ventana, como en las webs de ElixirMC y SealyWorld.
// Lo que no se resuelve escalando se reacomoda: ver gridFit.

const DESIGN = {
  land: { w: 1200, h: 600 }, // horizontal: juegos a la izquierda, jugadores a la derecha
  tall: { w: 640, h: 880 }, // vertical en tableta
  phone: { w: 390, h: 700 }, // vertical en celular
};
const MIN = 0.75; // más chico ya no se lee
const MAX = 2;

// Pasos de 1/16: los sprites quedan casi siempre en píxeles enteros.
const step = (e) => Math.floor(e * 16) / 16;
// Con el teclado del celular abierto la ventana encoge: ahí no se toca nada.
const typing = () => matchMedia('(pointer: coarse)').matches && /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '');

let stop = null;

function watch(fn) {
  stop?.();
  // Un ajuste pendiente de la pantalla anterior no debe tocar la nueva
  const run = () => stop !== mine || typing() || fn();
  window.addEventListener('resize', run);
  document.addEventListener('focusout', later);
  function later() {
    setTimeout(run, 250);
  }
  const mine = (stop = () => {
    window.removeEventListener('resize', run);
    document.removeEventListener('focusout', later);
    stop = null;
  });
  document.fonts?.ready.then(() => stop === mine && fn());
}

export function clearFit() {
  stop?.();
  const app = document.getElementById('app');
  app.classList.remove('fit', 'fit-land', 'fit-tall', 'fit-low', 'fit-home', 'home-tight');
  app.style.removeProperty('--e');
  app.style.zoom = '';
}

// Pantalla que ocupa justo la ventana. Llama a layout() cada vez que cambia el tamaño.
export function fitWindow(layout) {
  const app = document.getElementById('app');
  const run = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const land = w >= 560 && w / h >= 1.15;
    const d = land ? DESIGN.land : w >= 700 ? DESIGN.tall : DESIGN.phone;
    const e = step(Math.min(MAX, Math.max(MIN, Math.min(w / d.w, h / d.h))));
    app.classList.add('fit');
    app.classList.toggle('fit-land', land);
    app.classList.toggle('fit-tall', !land);
    app.classList.toggle('fit-low', land && h / e < 530); // celular acostado
    app.style.setProperty('--e', e);
    layout();
    // El botón del chat vive fuera de #app: se le dice dónde acaba el panel para que quede a la par
    const box = app.querySelector('#screen .box');
    if (box) {
      const frame = parseFloat(getComputedStyle(box).getPropertyValue('--u')) * e;
      document.documentElement.style.setProperty('--side', `${w - box.getBoundingClientRect().right - frame + 3}px`);
    }
  };
  watch(run);
  run();
}

// Reparte n piezas en W x H sin encogerlas: enseña hasta `show` y el resto queda para
// el scroll de su recuadro. card: { w, h, max } = ancho y alto mínimos, y alto máximo.
export function gridFit(n, show, W, H, gapX, gapY, card) {
  const want = Math.min(n, show);
  const rowsMax = Math.max(1, Math.floor((H + gapY) / (card.h + gapY)));
  const colsMax = Math.max(1, Math.floor((W + gapX) / (card.w + gapX)));
  const cols = Math.min(colsMax, Math.ceil(want / rowsMax));
  const rows = Math.min(rowsMax, Math.ceil(want / cols));
  const h = Math.floor(Math.min(card.max, (H - (rows - 1) * gapY) / rows));
  return { cols, rows, h, scroll: n > rows * cols };
}

// Columnas CSS para que la última fila, aunque esté incompleta, llene todo el ancho.
export function spans(count, cols) {
  const rem = count % cols;
  if (!rem || count < cols) return { tracks: Math.min(cols, count) || 1, normal: 1, last: 1, from: count };
  return { tracks: cols * rem, normal: rem, last: cols, from: count - rem };
}
