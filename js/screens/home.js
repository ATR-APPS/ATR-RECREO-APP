import { spr } from '../pixel.js?v=9060d69';
import { AVATAR_IDS, avatarLabel } from '../sprites.js?v=9060d69';
import { sfx } from '../sfx.js?v=9060d69';
import { esc, toast } from '../ui.js?v=9060d69';
import { fitWindow, clearFit } from '../fit.js?v=9060d69';

let pressed = null; // botón con el que se entró, para avisar ahí mismo

export function mount(el, api) {
  pressed = null;
  const p = api.profile;
  const inv = api.invite;
  el.innerHTML = `
    <section class="home">
      <form class="box home-box" data-form autocomplete="off">
        ${inv ? `<div class="hm-inv">${spr('hoja', 2)}<span>Te invitaron a la sala</span><b>${esc(inv)}</b></div>` : ''}
        <div class="hm-name">
          <label class="lbl" for="nm">¿Cómo te dicen?</label>
          <input class="field" id="nm" name="name" maxlength="14" placeholder="Tu apodo" value="${esc(p.name)}" required>
        </div>
        <div class="hm-who">
          <span class="lbl">Elige tu personaje</span>
          <div class="avatars" role="group" aria-label="Personaje">
            ${AVATAR_IDS.map(
              (id) => `<button type="button" class="avatar-opt" data-av="${id}" aria-label="${avatarLabel(id)}" aria-pressed="${id === p.avatar}">
                ${spr(id, 4)}<span>${avatarLabel(id)}</span></button>`,
            ).join('')}
          </div>
        </div>
        <div class="hm-go">
          ${
            inv
              ? `<button class="btn green big block" type="submit" data-act="join-invite">Entrar a ${esc(inv)}</button>
                 <div class="or">o</div>
                 <button class="btn block" type="submit" data-act="create">Mejor crear una sala nueva</button>`
              : `<button class="btn green big block" type="submit" data-act="create">Crear sala</button>
                 <div class="or">o únete con un código</div>
                 <div class="hm-join">
                   <input class="field code" name="code" maxlength="4" placeholder="ABCD" aria-label="Código de sala" autocapitalize="characters">
                   <button class="btn teal" type="submit" data-act="join">Entrar</button>
                 </div>`
          }
        </div>
      </form>
    </section>`;

  document.getElementById('app').classList.add('fit-home');
  fitWindow(layout);

  const form = el.querySelector('[data-form]');
  let act = inv ? 'join-invite' : 'create';

  el.querySelectorAll('[data-av]').forEach((b) =>
    b.addEventListener('click', () => {
      api.profile.avatar = b.dataset.av;
      api.saveProfile();
      el.querySelectorAll('[data-av]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      sfx.pop();
    }),
  );

  el.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => (act = b.dataset.act)));
  const press = (name) => (pressed = el.querySelector(`[data-act="${name}"]`));

  // Enter dentro del campo de código = unirse
  form.code?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') act = 'join';
  });
  form.code?.addEventListener('input', () => {
    form.code.value = form.code.value.toUpperCase().replace(/[^A-Z]/g, '');
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = form.name.value.trim();
    if (!name) {
      toast('Primero escribe tu apodo', 'err');
      form.name.focus();
      return;
    }
    api.profile.name = name;
    api.saveProfile();
    sfx.click();
    press(act);
    if (act === 'join-invite') return api.join(inv);
    if (act === 'join') {
      const code = (form.code.value || '').trim().toUpperCase();
      if (code.length !== 4) {
        toast('El código tiene 4 letras', 'err');
        form.code.focus();
        return;
      }
      return api.join(code);
    }
    api.create();
  });
}

// Mientras se conecta no se cambia de pantalla: sólo avisa el botón que se tocó.
export function update(api) {
  const form = document.querySelector('[data-form]');
  form.inert = !!api.busy;
  if (!pressed) return;
  pressed.dataset.label ??= pressed.textContent;
  pressed.textContent = api.busy ? 'Entrando…' : pressed.dataset.label;
}

// Si no cabe (ventana muy baja), se aprietan los espacios.
function layout() {
  const app = document.getElementById('app');
  const box = app.querySelector('.home-box');
  if (!box) return;
  app.classList.remove('home-tight');
  box.classList.add('measure'); // sin contar la animación de entrada
  const used = box.getBoundingClientRect().bottom - document.getElementById('topbar').getBoundingClientRect().top;
  box.classList.remove('measure');
  app.classList.toggle('home-tight', used > window.innerHeight - 20);
}

export function unmount() {
  clearFit();
}
