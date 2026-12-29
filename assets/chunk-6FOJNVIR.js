import{A as N,c as $,f as w,g as S,h,l as A,m as L,n as j,o as E,p as C,x as H,y as B}from"./chunk-35RNOZI6.js";var q=8,G=6,M=null,k="",T=(o,e)=>o.values.findIndex(([a])=>JSON.stringify(a)===JSON.stringify(e[o.key]));function W(o,e,{id:a,options:n,sheets:p=[],rules:d,bots:u=0,need:c=1,go:b,wait:f,tooMany:x=""}){let m=N.find(t=>t.id===a);p=[...p,{id:"reglas",label:"Cómo se juega",icon:"ayuda",title:"Cómo se juega",html:`<ol class="pp-list one">${d.map(t=>`<li>${t}</li>`).join("")}</ol>`,value:()=>"Ver las reglas",sub:()=>m.name}],M={options:n,sheets:p,seats:Math.min(m.max,G),max:m.max,bots:u,need:c,go:b,wait:f,tooMany:x},k="",o.innerHTML=`
    <div class="prep g-${a}">
      <div class="box prep-box">
        <header class="pp-hero">
          <span class="pp-art">${$(m.icon,5)}</span>
          <div class="pp-about">
            <h2>${m.name}</h2>
            <p>${m.desc}</p>
            <div class="pp-meta"><span>${m.players}</span>${m.bots?"<span>Con bots</span>":""}</div>
          </div>
          <button type="button" class="pp-change" data-change aria-label="Cambiar juego" hidden><span>Cambiar<i> juego</i></span></button>
        </header>

        <section class="pp-opts ${n.length+p.filter(t=>t.value).length<5?"few":""}" aria-label="Ajustes">
          ${n.map(t=>`<div class="pp-opt" data-opt="${t.key}">
                <span class="pp-ic">${$(t.icon,3)}</span>
                <div class="pp-ctl" role="group" aria-label="${S(t.label)}">
                  <span class="pp-name">${t.label}${t.see?`<button type="button" class="pp-see" data-open="${t.see}" aria-label="Ver ${S(t.label)}">Ver</button>`:""}</span>
                  ${t.values.length===2?`<div class="pp-two">${t.values.map(([,l],s)=>`<button type="button" data-pick="${s}">${l}</button>`).join("")}</div>`:'<div class="pp-step"><button type="button" data-step="-1" aria-label="Menos"></button><b aria-live="polite"></b><button type="button" data-step="1" aria-label="Más"></button></div>'}
                </div>
              </div>`).join("")}
          ${p.filter(t=>t.value).map(t=>`<button type="button" class="pp-opt pp-open" data-open="${t.id}">
                <span class="pp-ic">${$(t.icon,3)}</span>
                <span class="pp-ctl"><span class="pp-name">${t.label}${t.note?`<small data-note="${t.id}"></small>`:""}</span><span class="pp-val" data-value="${t.id}"></span></span>
              </button>`).join("")}
        </section>

        <section class="pp-players">
          <div class="set-head"><h4>Jugadores</h4><span class="muted small" data-pcount></span></div>
          <div class="lb-seats pp-seats" data-seats><div class="pgrid" data-pgrid></div></div>
          <div class="bot-row" data-bots></div>
        </section>

        <div class="pp-go" data-start></div>
      </div>
      ${p.map(t=>`<dialog class="ask pp-sheet" data-sheet="${t.id}" aria-label="${S(t.title)}">
            <div class="box shadow">
              <header class="pp-sheet-head">
                <span class="pp-ic">${$(t.icon,3)}</span>
                <div><h3>${t.title}</h3><p data-sub="${t.id}"></p></div>
              </header>
              <div class="pp-sheet-body">${t.html}</div>
              <div class="ask-btns one"><button type="button" class="btn green" data-close autofocus>Listo</button></div>
            </div>
          </dialog>`).join("")}
    </div>`,C(o,e);let v=(t,l)=>{let s=n.find(g=>g.key===t.dataset.opt),i=T(s,e.state.game.settings),r=l(i);return r===i||!s.values[r]?!1:(w.click(),e.game("settings",{...e.state.game.settings,[s.key]:s.values[r][0]}),!0)};o.addEventListener("keydown",t=>{let l={ArrowLeft:-1,ArrowDown:-1,ArrowRight:1,ArrowUp:1}[t.key],s=l&&t.target.closest("[data-opt]");if(!s||!e.isHost())return;t.preventDefault();let i=s.querySelector(".pp-two"),r=i&&/Up|Down/.test(t.key)?-l:l;v(s,g=>g+r),(i?s.querySelector('[aria-pressed="true"]'):s.querySelector(`[data-step="${l}"]`))?.focus()}),o.addEventListener("click",t=>{let l=t.target,s=l.closest("[data-open]");if(s)return w.pop(),o.querySelector(`[data-sheet="${s.dataset.open}"]`).showModal();if(l.matches("dialog")||l.closest("[data-close]")){l.closest("dialog").close(),t.detail&&document.activeElement?.blur();return}if(!e.isHost())return;let i=l.closest("[data-step], [data-pick]");if(i)return v(i.closest("[data-opt]"),r=>i.dataset.pick?Number(i.dataset.pick):r+Number(i.dataset.step));l.closest("[data-go]")&&(w.land(),e.game("start")),l.closest("[data-change]")&&e.closeGame()}),B(I)}var z=H;function K(o){let e=document.getElementById("screen"),a=o.state,n=o.isHost(),{options:p,sheets:d,max:u,bots:c,need:b,go:f,wait:x,tooMany:m}=M;for(let s of p){let i=e.querySelector(`[data-opt="${s.key}"]`),r=T(s,a.game.settings);i.classList.toggle("locked",!n),i.querySelectorAll("[data-pick]").forEach((y,F)=>{y.setAttribute("aria-pressed",String(F===r)),y.disabled=!n}),i.querySelectorAll("[data-step]").forEach(y=>{y.setAttribute("aria-disabled",String(!s.values[r+Number(y.dataset.step)])),y.disabled=!n});let g=i.querySelector(".pp-step b");if(g){g.textContent=s.values[r]?.[1]??"";let y=Number(g.dataset.at??r);y!==r&&O(i,g,Math.sign(r-y)),g.dataset.at=r}}for(let s of d)s.value&&h(e.querySelector(`[data-value="${s.id}"]`),s.value(a.game,n)),s.note&&h(e.querySelector(`[data-note="${s.id}"]`),s.note(a.game)),h(e.querySelector(`[data-sub="${s.id}"]`),s.sub(a.game,n));let v=a.players.filter(s=>s.online).length,t=c&&v>c?m:"";h(e.querySelector("[data-pcount]"),j(a)),h(e.querySelector("[data-pgrid]"),L(a,{min:u})),h(e.querySelector("[data-bots]"),c?E(a,c):""),e.querySelector("[data-change]").hidden=!n,h(e.querySelector("[data-start]"),n?`${t?`<p>${t}</p>`:""}<button class="btn green big block" data-go ${v<b?"disabled":""}>${f}</button>`:`<p>Esperando a que <b>${S(A(a,a.hostId).name)}</b> ${x}…</p>`);let l=[a.players.length,n,t,e.querySelector("[data-bots]").textContent].join("|");l!==k&&I(),k=l}function O(o,e,a){matchMedia("(prefers-reduced-motion: reduce)").matches||(e.animate([{translate:`${a*18}px 0`,opacity:0},{translate:"0 0",opacity:1}],{duration:200,easing:"cubic-bezier(0.2, 0.9, 0.3, 1)"}),o.querySelector(`[data-step="${a}"]`).animate([{translate:"0 0"},{translate:`${a*5}px 0`,offset:.35},{translate:"0 0"}],{duration:220,easing:"ease-out",pseudoElement:"::before"}))}function I(){let o=document.querySelector(".prep-box");if(!o)return;let e=document.getElementById("app").classList.contains("fit-land"),a=o.querySelector("[data-seats]"),n=o.querySelector("[data-pgrid]"),p=a.scrollTop;o.classList.add("measure"),a.style.height="";let d=M.seats,u=!e&&a.clientWidth>=520,c=e?d===2?1:2:u?d:d===6?3:2,b=Math.ceil(d/c),f=e?Math.min(168,Math.floor((a.clientHeight-(b-1)*q)/b)):u?100:44;n.dataset.mode=f>=(e?108:100)?"l":f>=62?"mini":"m",n.classList.toggle("one",c===1),n.style.gridTemplateColumns=`repeat(${c}, minmax(0, 1fr))`,n.style.gridAutoRows=`${f}px`,n.style.gap=`${q}px`,a.style.height=`${b*f+(b-1)*q}px`,a.classList.toggle("scrolls",Math.ceil(n.children.length/c)>b),P(o.querySelector(".pp-opts")),o.classList.remove("measure"),a.scrollTop=p}function P(o){o.classList.remove("scrolls"),o.style.gridAutoRows="";let e=getComputedStyle(o),a=parseFloat(e.rowGap),n=o.clientHeight-parseFloat(e.paddingTop)-parseFloat(e.paddingBottom),p=Math.max(...[...o.querySelectorAll(".pp-ctl")].map(c=>c.offsetHeight)),d=Math.ceil(o.children.length/2),u=Math.min(d,Math.max(1,Math.floor((n+a)/(p+a))));u!==d&&(o.classList.add("scrolls"),o.style.gridAutoRows=`${(n-(u-1)*a)/u}px`)}export{W as a,z as b,K as c};
