import{a as I}from"./chunk-RED6IHMJ.js";import{a as R,b as O,c as F}from"./chunk-TSEU6AEV.js";import"./chunk-REM7HBWS.js";import{c as u,e as B,f as $,g as i,h as p,i as M,l as m,q as k,r as x,s as N}from"./chunk-6CHB24IX.js";import"./chunk-AAZABAPM.js";var z={setup:"setup",spin:"spin",writing:"play",stopping:"play",locking:"play",review:"review",results:"results",final:"final"};function at(t){let s=t.state.game,e=z[s.phase]||"setup";return`basta:${e}:${e==="setup"||e==="final"?"":s.round}`}var A={letter:t=>`va con ${t}`,short:()=>"muy corta",fake:()=>"no es palabra",category:()=>"es la categoría",repeat:()=>"ya la usaste"};function _(t){let s=Math.ceil(t/1e3);return`${Math.floor(s/60)}:${String(s%60).padStart(2,"0")}`}var S={},L=null,q=[];function U(t,s){let e=setInterval(s,t);q.push(()=>clearInterval(e))}function W(t,s){let e=setTimeout(s,t);q.push(()=>clearTimeout(e))}function nt(t,s){let e=z[s.state.game.phase]||"setup";L=S[e],L.mount(t,s)}function ot(t){L?.update?.(t)}function rt(){q.forEach(t=>t()),q=[],L?.unmount?.(),L=null}function E(t){return`Ronda ${t.round} de ${t.settings.rounds}`}var C={Clásico:["Nombre","Apellido","País o ciudad","Animal","Fruta o verdura","Color","Cosa"],Antojitos:["Comida","Bebida","Postre","Fruta o verdura","Marca","Restaurante o puesto"],Cultura:["Película o serie","Cantante o banda","Canción","Famoso","Personaje ficticio","Videojuego"],"Sin filtro":["Insulto bonito","Excusa para no ir","Algo que da pena","Apodo","Lugar para una cita","Cosa en tu cajón"]};S.setup={mount(t,s){R(t,s,{id:"basta",bots:8,go:"¡A jugar!",wait:"empiece",options:[{key:"rounds",label:"Rondas",icon:"bandera",values:[[3,"3"],[5,"5"],[7,"7"],[10,"10"]]},{key:"timeLimit",label:"Tiempo por ronda",icon:"reloj",values:[[0,"Sin límite"],[60,"1 min"],[90,"1:30 min"],[120,"2 min"],[180,"3 min"]]},{key:"stopSeconds",label:"Tiempo tras ¡Basta!",icon:"aviso",values:[[3,"3 seg"],[5,"5 seg"],[10,"10 seg"]]},{key:"categories",label:"Categorías",icon:"lapiz",values:Object.entries(C).map(([a,n])=>[n,a]),see:"categorias"},{key:"botLevel",label:"Nivel de los bots",icon:"robot",values:[["easy","Fácil"],["normal","Normal"]]}],sheets:[{id:"categorias",icon:"lapiz",title:"Categorías",sub:a=>{let n=Object.keys(C).find(r=>C[r].join("|")===a.settings.categories.join("|"));return`${n?`Lista ${n}: `:""}${a.settings.categories.length} por ronda`},html:'<ol class="pp-list" data-cats></ol>'},{id:"letras",label:"Letras",icon:"letras",title:"Letras",value:(a,n)=>n?"Elegir letras":"Ver letras",note:a=>`${a.alphabet.length-a.settings.excluded.length} en juego`,sub:(a,n)=>n?"Toca una letra para quitarla o ponerla.":"Las letras apagadas no salen.",html:'<div class="letters" data-letters></div>'}],rules:["Sale una letra al azar.","Escribe una palabra con esa letra en cada categoría.","Cuando llenes todo, presiona <b>¡BASTA!</b> Los demás tienen unos segundos para terminar.","Se revisa entre todos: <b>100</b> si nadie más la puso, <b>50</b> si se repite, <b>0</b> si no vale."]});let e=a=>{$.click(),s.game("settings",{...s.state.game.settings,...a})};t.addEventListener("click",a=>{if(!s.isHost())return;let r=a.target.closest("[data-letter]");if(r){let l=new Set(s.state.game.settings.excluded),o=r.dataset.letter;return l.has(o)?l.delete(o):l.add(o),s.state.game.alphabet.length-l.size<5?M("Deja al menos 5 letras","err"):e({excluded:[...l]})}})},update(t){let s=document.getElementById("screen"),e=t.state.game,a=t.isHost(),n=e.settings;F(t),p(s.querySelector("[data-cats]"),n.categories.map(r=>`<li>${i(r)}</li>`).join("")),p(s.querySelector("[data-letters]"),e.alphabet.map(r=>`<button data-letter="${r}" class="${n.excluded.includes(r)?"off":""}" ${a?"":"disabled"} aria-pressed="${!n.excluded.includes(r)}">${r}</button>`).join(""))},unmount:O};S.spin={mount(t,s){let e=s.state.game;t.innerHTML=`
      <div class="prep wr g-basta">
        <div class="box prep-box wr-spin">
          <p class="wr-round">${E(e)}</p>
          <div class="letter-tile" data-tile><span>?</span></div>
          <p class="wr-cap" data-caption>Sacando letra…</p>
        </div>
      </div>`,x(()=>{});let a=t.querySelector("[data-tile] span"),n=e.alphabet.filter(o=>!e.settings.excluded.includes(o)),r="",l=()=>{if((s.remaining(e.endsAt)??0)<=300){a.textContent=e.letter,p(t.querySelector("[data-caption]"),`¡Con la <b>${e.letter}</b>!`),$.land();return}let c;do c=n[Math.floor(Math.random()*n.length)];while(c===r&&n.length>1);r=c,a.textContent=c,W(110,l)};l()},unmount:k};S.play={mount(t,s){let e=s.state,a=e.game,n=a.settings.categories,r=a.roster.includes(e.me);if(this.answers=(a.mine||n.map(()=>"")).slice(),this.lastPhase=null,this.lastCount=null,this.sendTimer=null,t.innerHTML=`
      <div class="prep wr g-basta" data-play>
        <div class="box prep-box">
          <header class="pp-hero" data-hero>
            <span class="pp-art"><span class="letter-tile"><span>${a.letter}</span></span></span>
            <div class="pp-about" data-head aria-live="polite"></div>
            <div class="wr-time" data-timer hidden></div>
          </header>

          ${r?`<form class="wr-cats ${n.length>8?"many":""}" data-sheet autocomplete="off" spellcheck="false">
                  ${n.map((l,o)=>`<label class="wr-cat" data-cat="${o}">
                        <span class="wr-name"><b>${i(l)}</b><span data-state></span></span>
                        <input data-i="${o}" maxlength="40" value="${i(this.answers[o]||"")}" placeholder="${a.letter}…" autocapitalize="sentences" autocomplete="off" autocorrect="off" enterkeyhint="next">
                      </label>`).join("")}
                </form>`:`<div class="wr-bench">${u("reloj",5)}<p>Llegaste a media ronda.<br>Entras en la siguiente.</p></div>`}

          <div class="wr-side ${a.roster.length>4?"crowd":""}">
            <section class="wr-players">
              <h4>Jugadores</h4>
              <div class="wr-racers" data-racers style="--n:${a.roster.length}"></div>
            </section>
            ${r?'<button type="button" class="btn red wr-basta" data-basta disabled><span>¡BASTA!<small data-left></small></span></button>':""}
          </div>
        </div>
      </div>`,x(()=>{}),r){let l=t.querySelector("[data-sheet]");if(l.addEventListener("input",o=>{let c=Number(o.target.dataset.i);this.answers[c]=o.target.value,this.refreshCells(s),this.queueSend(s)}),l.addEventListener("focusin",()=>this.refreshCells(s)),l.addEventListener("focusout",()=>setTimeout(()=>l.isConnected&&this.refreshCells(s))),l.addEventListener("keydown",o=>{if(o.key!=="Enter")return;o.preventDefault();let c=[...l.querySelectorAll("[data-i]")],g=c[Number(o.target.dataset.i)+1]||c.find(h=>!h.value.trim());g?g.focus():o.target.blur()}),l.addEventListener("submit",o=>o.preventDefault()),t.querySelector("[data-basta]").addEventListener("click",()=>{$.basta(),s.game("basta",this.answers)}),this.refreshCells(s),window.innerWidth>=900){let o=this.answers.findIndex(c=>!c.trim());l.querySelector(`[data-i="${o<0?0:o}"]`)?.focus({preventScroll:!0})}}this.head(`<h2>Con la ${a.letter}</h2><p>${E(a)}</p>`),U(200,()=>this.tick(s))},head(t,s=!1){let e=document.getElementById("screen");e.querySelector("[data-hero]").classList.toggle("stop",s),p(e.querySelector("[data-head]"),t)},queueSend(t){let s=t.state.game.phase;clearTimeout(this.sendTimer),s==="stopping"||s==="locking"?t.game("draft",this.answers):this.sendTimer=setTimeout(()=>t.game("draft",this.answers),280)},refreshCells(t){let s=document.getElementById("screen"),e=t.state.game,a=I(this.answers,e.letter,e.settings.categories),n=a.filter(l=>l==="ok").length;s.querySelectorAll("[data-cat]").forEach(l=>{let o=a[Number(l.dataset.cat)],c=l.contains(document.activeElement)&&o!=="letter",g=o==="ok",h=!g&&o!=="empty"&&!c;l.classList.toggle("good",g),l.classList.toggle("bad",h),p(l.querySelector("[data-state]"),g?u("palomita",2):h?A[o](e.letter):"")});let r=s.querySelector("[data-basta]");if(r){let l=e.settings.categories.length,o=l-n,c=o===0&&e.phase==="writing";r.disabled=!c,r.classList.toggle("ready",c),r.style.setProperty("--fill",n/l),p(s.querySelector("[data-left]"),e.phase!=="writing"?e.bastaBy?"Alguien ya gritó":"Se acabó el tiempo":o===0?"¡Todo listo, grítalo!":`Te falta${o===1?"":"n"} ${o}`)}},tick(t){let s=t.state.game,e=document.querySelector("#screen [data-timer]");if(!e)return;let a=t.remaining(s.endsAt),n=s.phase==="stopping",r=Math.max(0,Math.ceil(a/1e3));e.hidden=a==null||!(n||s.phase==="writing"),e.classList.toggle("hurry",n||a<1e4),e.hidden||p(e,n?`<b>${r}</b>`:`${u("reloj",2)}<b>${_(a)}</b>`),n&&r!==this.lastCount&&(this.lastCount=r,r>0&&$.count(r))},update(t){let s=t.state,e=s.game,a=e.settings.categories.length;if(p(document.querySelector("#screen [data-racers]"),e.roster.map(n=>{let r=m(s,n),l=e.progress?.[n]||0;return`<div class="wr-racer ${n===s.me?"me":""} ${l===a?"done":""}" title="${i(r.name)}">
            ${u(r.avatar,2)}<span class="nm">${i(n===s.me?"Tú":r.name)}</span><b>${l}/${a}</b>
            <i style="--p:${l/a}"></i>
          </div>`}).join("")),e.phase!==this.lastPhase){let n=this.lastPhase;this.lastPhase=e.phase,e.phase==="stopping"&&this.onStop(t,n),e.phase==="locking"&&this.onLock(t)}this.refreshCells(t),this.tick(t)},onStop(t,s){let e=t.state,a=e.game,n=a.bastaBy?m(e,a.bastaBy):null,r=a.bastaBy===e.me;(s==="writing"||s===null)&&!r&&$.basta(),this.head(`<h2>${n?"¡BASTA!":"¡Se acabó el tiempo!"}</h2>
       <p>${r?"Los demás tienen unos segundos…":`${n?`${i(n.name)} ya terminó. `:""}¡Rápido, acaba lo que puedas!`}</p>`,!0),this.queueSend(t)},onLock(t){document.querySelectorAll("#screen [data-i]").forEach(s=>{s.disabled=!0,s.blur()}),t.game("draft",this.answers),$.lock(),this.head("<h2>¡Lápices abajo!</h2><p>Juntando las hojas…</p>",!0)},unmount(){clearTimeout(this.sendTimer),k()}};function K(t){return t.status!=="ok"?'<span class="pts p0">0</span>':t.dup?'<span class="pts p50">50</span>':'<span class="pts">100</span>'}S.review={mount(t,s){let e=s.state.game;t.innerHTML=`
      <div class="prep wr rv g-basta ${e.roster.length===1?"alone":""}">
        <div class="box prep-box">
          <header class="pp-hero">
            <span class="pp-art"><span class="letter-tile"><span>${e.letter}</span></span></span>
            <div class="pp-about"><h2>¡A revisar!</h2><p>${E(e)}. Toca ${u("tache",1)} si una palabra no vale.</p></div>
          </header>
          <div class="rv-cats" data-grid>
            ${e.settings.categories.map((a,n)=>`<section class="rv-cat"><h3 class="wr-name"><b>${i(a)}</b></h3><div data-answers="${n}"></div></section>`).join("")}
          </div>
          <div class="wr-side ${e.roster.length>4?"crowd":""}">
            <section class="wr-players">
              <div class="set-head"><h4>Jugadores</h4><span class="muted small" data-waiting></span></div>
              <div class="wr-racers" data-racers style="--n:${e.roster.length}"></div>
            </section>
            <div class="rv-go" data-dock></div>
          </div>
        </div>
      </div>`,x(()=>this.layout()),t.addEventListener("click",a=>{let n=a.target.closest("[data-vote]");if(n){$.vote();let[r,l]=n.dataset.vote.split("|");s.game("vote",{cat:Number(r),target:l})}a.target.closest("[data-ready]")&&($.click(),s.game("ready")),a.target.closest("[data-force]")&&($.click(),s.game("force"))})},layout(){let t=document.querySelector("#screen [data-grid]");t&&(t.classList.remove("scrolls"),t.classList.toggle("scrolls",t.scrollHeight>t.clientHeight+1))},update(t){let s=t.state,e=s.game,a=document.getElementById("screen"),n=s.me,r=e.roster.includes(n),l=document.activeElement?.dataset?.vote;e.settings.categories.forEach((d,f)=>{let w=e.roster.filter(v=>e.cells[v][f].status==="empty"),j=e.roster.filter(v=>!w.includes(v)).map(v=>{let H=m(s,v),y=e.cells[v][f],Y=r&&v!==n&&(y.status==="ok"||y.status==="voted"),P=y.status==="voted"?"no se la valieron":A[y.status]?.(e.letter);return`<div class="rv-ans ${v===n?"mine":""} ${y.status==="ok"?"":"no"}">
            ${u(H.avatar,2)}
            <div class="rv-txt"><b>${i(y.text)}</b><small>${i(v===n?"Tú":H.name)}${P?`: <em>${P}</em>`:""}</small></div>
            ${Y?`<button type="button" class="rv-vote" data-vote="${f}|${i(v)}" aria-pressed="${y.votes.includes(n)}" aria-label="No vale: ${i(y.text)}" title="No vale">${u("tache",2)}${y.votes.length||""}</button>`:y.votes.length?`<span class="rv-count">${u("tache",1)}${y.votes.length}</span>`:""}
            ${K(y)}
          </div>`}).join(""),T=w.length?`<p class="rv-none">${w.map(v=>`<span title="${i(m(s,v).name)}">${u(m(s,v).avatar,1)}</span>`).join("")}Sin respuesta</p>`:"";p(a.querySelector(`[data-answers="${f}"]`),j+T)}),l&&!document.activeElement?.dataset?.vote&&a.querySelector(`[data-vote="${CSS.escape(l)}"]`)?.focus({preventScroll:!0});let o=new Set(e.ready),c=o.has(n),g=e.roster.filter(d=>m(s,d).online&&!m(s,d).bot),h=g.filter(d=>!o.has(d)).length;p(a.querySelector("[data-waiting]"),h===0?"Calificando…":`Falta${h===1?"":"n"} ${h}`),p(a.querySelector("[data-racers]"),e.roster.map(d=>{let f=m(s,d),w=e.cells[d].reduce((j,T)=>j+T.points,0);return`<div class="wr-racer ${d===n?"me":""} ${o.has(d)?"ok":""}" title="${i(f.name)}${o.has(d)?": listo":""}">
            ${u(f.avatar,2)}<span class="nm">${i(d===n?"Tú":f.name)}</span>${o.has(d)?u("palomita",2):"<u></u>"}<b>${w}</b>
          </div>`}).join(""));let b=t.isHost()&&(g.some(d=>d!==n)||!r);p(a.querySelector("[data-dock]"),`${b?'<button type="button" class="btn" data-force>Calificar ya</button>':""}
       ${r?`<button type="button" class="btn ${c?"yellow":"green"} rv-ready" data-ready><span>${c?"Seguir viendo":"¡Listo!"}<small>${c?"Esperando a los demás":"Ya revisé todo"}</small></span></button>`:""}`),this.layout()},unmount:k};function V(t){let s=Object.keys(t.totals).sort((e,a)=>t.totals[a]-t.totals[e]);return s.map(e=>({id:e,total:t.totals[e],pos:s.findIndex(a=>t.totals[a]===t.totals[e])+1}))}function D(t,s){return s.map(({id:e,total:a,pos:n})=>{let r=m(t,e);return`<div class="wr-racer ${e===t.me?"me":""}" title="${i(r.name)}">
        <span class="rk ${n===1&&a>0?"top":""}">${n}</span>${u(r.avatar,2)}<span class="nm">${i(e===t.me?"Tú":r.name)}</span><b>${a}</b>
      </div>`}).join("")}function G(t,s,e){let a=Math.max(0,...Object.values(s)),n=Object.keys(s).filter(l=>s[l]===a);if(!a)return"Nadie sumó puntos";if(n.length>1)return`¡Empate${e?` en ${e}`:""}!`;let r=e?` ${e}`:"";return n[0]===t.me?`¡Ganaste${r}!`:`¡${i(m(t,n[0]).name)} ${e?"ganó":"gana"}${r}!`}var J=t=>`<p class="rs-wait">Esperando a que ${i(m(t,t.hostId).name)} siga…</p>`;S.results={mount(t,s){let e=s.state,a=e.game,n=a.settings.categories,r=V(a);this.last=a.round>=a.settings.rounds,t.innerHTML=`
      <div class="prep wr rv rs g-basta">
        <div class="box prep-box">
          <header class="pp-hero">
            <span class="pp-art"><span class="letter-tile"><span>${a.letter}</span></span></span>
            <div class="pp-about"><h2>${G(e,a.roundPoints,"la ronda")}</h2><p>${E(a)}. Así quedó la hoja.</p></div>
          </header>
          <div class="rs-sheet" data-sheet style="--c:${n.length}">
            <div class="rs-head"><span></span>${n.map(o=>`<b title="${i(o)}">${i(o)}</b>`).join("")}</div>
            ${r.filter(({id:o})=>a.cells[o]).map(({id:o,total:c,pos:g})=>{let h=m(e,o);return`<section class="rs-row ${o===e.me?"me":""}">
                  <div class="rs-who"><span class="rk ${g===1&&c>0?"top":""}">${g}</span>${u(h.avatar,2)}<span class="nm" title="${i(h.name)}">${i(o===e.me?"Tú":h.name)}</span><small>+${a.roundPoints[o]}</small><b>${c}</b></div>
                  ${a.cells[o].map((b,d)=>{let f=b.status==="voted"?"no se la valieron":A[b.status]?.(a.letter),w=b.status!=="ok"?"p0":b.dup?"p50":"p100";return`<div class="rs-cell ${w} ${f?"no":""}" title="${i(b.text?b.text+(f?`: ${f}`:""):"Sin respuesta")}"><i>${i(n[d])}</i><span>${b.text?i(b.text):"—"}</span><em>${w.slice(1)}</em></div>`}).join("")}
                </section>`}).join("")}
          </div>
          <div class="wr-side ${r.length>4?"crowd":""}">
            <section class="wr-players">
              <div class="set-head"><h4>Tabla general</h4></div>
              <div class="wr-racers">${D(e,r)}</div>
            </section>
            <div class="rv-go" data-next></div>
          </div>
        </div>
      </div>`,x(()=>this.layout()),t.addEventListener("click",o=>{o.target.closest("[data-nextround]")&&($.click(),s.game("next"))});let l=Math.min(8,a.roster.length*2);for(let o=0;o<l;o++)W(120*o,()=>$.score(o))},layout(){let t=document.querySelector("#screen [data-sheet]");if(!t)return;let s=document.getElementById("app").classList,e=t.querySelectorAll(".rs-row"),a=e[0]?.querySelectorAll(".rs-cell").length||0,n=s.contains("fit-tall"),r=n||e.length<3||(t.clientWidth-128)/a<60;t.classList.remove("scrolls"),t.classList.toggle("cards",r);let{tracks:l,normal:o,last:c,from:g}=N(a,n&&window.innerWidth<700?3:4);t.style.setProperty("--t",l),e.forEach(h=>h.querySelectorAll(".rs-cell").forEach((b,d)=>{b.style.gridColumn=r?`span ${d<g?o:c}`:""})),t.classList.toggle("scrolls",t.scrollHeight>t.clientHeight+1)},update(t){let s=t.state;p(document.querySelector("#screen [data-next]"),t.isHost()?`<button type="button" class="btn ${this.last?"yellow":"green"} rv-ready" data-nextround>${this.last?"¡Ver quién ganó!":"Siguiente ronda"}</button>`:J(s)),this.layout()},unmount:k};S.final={mount(t,s){let e=s.state,a=e.game,n=V(a),r=(l,o)=>l?`<div class="fn-step h${l.pos}">
            ${l.pos===1&&l.total>0?u("corona",2):""}
            <span class="fn-who ${o===1?"bob":""}">${u(m(e,l.id).avatar,o===1?5:4)}</span>
            <b>${i(l.id===e.me?"Tú":m(e,l.id).name)}</b>
            <div class="fn-block p${l.pos}"><span>${l.pos}</span><small>${l.total} pts</small></div>
          </div>`:"";t.innerHTML=`
      <div class="prep wr rv rs fn g-basta">
        <div class="box prep-box">
          <section class="fn-stage">
            <header><h2>${G(e,a.totals,"")}</h2></header>
            <div class="fn-podium">${r(n[1],2)}${r(n[0],1)}${r(n[2],3)}</div>
          </section>
          <div class="wr-side ${n.length>4?"crowd":""}">
            <section class="wr-players">
              <div class="set-head"><h4>Tabla final</h4></div>
              <div class="wr-racers" data-rank>${D(e,n)}</div>
            </section>
            <div class="rv-go" data-actions></div>
          </div>
        </div>
      </div>`,x(()=>this.layout()),t.addEventListener("click",l=>{l.target.closest("[data-change]")&&s.closeGame(),l.target.closest("[data-again]")&&s.game("setup")}),$.fanfare(),B(2500)},layout(){let t=document.querySelector("#screen [data-rank]");t&&(t.classList.remove("scrolls"),t.classList.toggle("scrolls",t.scrollHeight>t.clientHeight+1))},update(t){let s=t.state;p(document.querySelector("#screen [data-actions]"),t.isHost()?'<button type="button" class="btn" data-change>Cambiar de juego</button><button type="button" class="btn green rv-ready" data-again>Otra partida</button>':J(s)),this.layout()},unmount:k};export{at as key,nt as mount,rt as unmount,ot as update};
