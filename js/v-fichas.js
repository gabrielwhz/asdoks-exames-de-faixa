// Aba "Fichas": o examinador lança a nota da fase atual para o grupo que está na mesa dele agora.
// Quando o mestre gira os grupos, a ficha troca sozinha para o próximo grupo e a próxima nota.

import { sb, $$, esc, toast, erroTexto, faixaHTML, COMP, FASES, lerNota, fmtNota, ICONE } from "./lib.js";
import { minhasMesasAtivas, bateriaDe, mesasDaBateria, atletasDoGrupo, grupoNaMesa, statusHTML } from "./exame.js";

export function render(X, el) {
  X.ui.fichas = X.ui.fichas || { estado: {}, voando: {} };

  const ordenar = (a, b) => bateriaDe(a.bateria_id).ordem - bateriaDe(b.bateria_id).ordem || a.numero - b.numero;
  const ativas = minhasMesasAtivas(X).sort(ordenar);
  const proximas = X.mesas.filter(m => m.examinador_id === X.me && bateriaDe(m.bateria_id)?.status === "preparando").sort(ordenar);

  if (!ativas.length) {
    el.innerHTML = `<div class="cabeca"><div><h1>Fichas</h1><p class="mut">As fichas aparecem aqui quando a bateria começar.</p></div></div>
      <div class="vazio"><h3>Nenhuma bateria em andamento na sua mesa</h3>
        <p>${proximas.length
          ? `Você é examinador em: ${proximas.map(m => `<b>${esc(bateriaDe(m.bateria_id).nome)}</b> (Mesa ${m.numero})`).join(", ")}. Assim que o professor mestre iniciar, as fichas aparecem aqui sozinhas.`
          : X.mestre
            ? "Você não é examinador de nenhuma mesa em andamento. Acompanhe e controle tudo na aba <b>Baterias</b>."
            : "Quando o professor mestre colocar você numa mesa e iniciar a bateria, as fichas aparecem aqui sozinhas."}</p></div>`;
    return;
  }

  el.innerHTML = `<div class="cabeca"><div><h1>Fichas</h1><p class="mut">Digite a nota e passe para o próximo atleta: ela é salva e aparece para todos na hora.</p></div></div>
    ${ativas.map(m => blocoMesa(X, m)).join("")}`;

  ligar(X, el);
}

function blocoMesa(X, m) {
  const b = bateriaDe(m.bateria_id);
  const mesas = mesasDaBateria(b.id);
  const g = grupoNaMesa(m.id, b.fase);
  const gNum = mesas.findIndex(x => x.id === g?.id) + 1;
  const atl = g ? atletasDoGrupo(g.id) : [];
  const pres = atl.filter(a => !a.faltou);
  const feitas = pres.filter(a => X.notas[a.id]?.[b.fase] != null).length;
  const pausada = b.status === "pausada";

  return `<section class="bloco-mesa">
    <div class="cartao ficha-cab">
      <div class="linha"><div class="cresce"><small class="mut">${esc(b.nome)} · Mesa ${m.numero}</small>
        <h2>${COMP[b.fase]} <span class="mut">— Grupo ${gNum}</span></h2></div>${statusHTML(b.status)}</div>
      ${pausada ? `<div class="aviso ouro">${ICONE.pausa} Bateria pausada pelo professor mestre. As notas ficam bloqueadas até ele retomar.</div>` : ""}
      <div class="rodadas peq">${FASES.map((c, k) => `<div class="rodada ${k < FASES.indexOf(b.fase) ? "feita" : c === b.fase ? "atual" : ""}"><small>Rodada ${k + 1}</small><b>${COMP[c]}</b></div>`).join(`<span class="seta">→</span>`)}</div>
      <p class="mut peq"><b>${feitas}/${pres.length}</b> notas de ${COMP[b.fase]} lançadas neste grupo.</p>
    </div>
    <div class="fichas">${atl.map((a, i) => ficha(X, b, a, i + 1)).join("") || `<p class="mut vazio-mini">Nenhum atleta neste grupo.</p>`}</div>
  </section>`;
}

function ficha(X, b, a, num) {
  const n = X.notas[a.id] || {};
  const c = b.fase;
  const lib = b.status === "em_andamento" && !a.faltou;
  const k = `nota:${a.id}:${c}`;
  const est = X.ui.fichas.estado[k] || "";

  return `<article class="ficha ${a.faltou ? "faltou" : ""}">
    <div class="ficha-topo"><span class="num">${num}</span>
      <div class="cresce"><b class="ficha-nome">${esc(a.nome)}</b>
        <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></div></div>
      ${a.faltou ? '<span class="chip verm">Faltou</span>' : ""}</div>
    <label class="nota-campo unica ${lib ? "" : "bloq"} ${est}">
      <span>Nota de ${COMP[c]}${lib ? "" : ` ${ICONE.cadeado}`}</span>
      <input class="nota-in" data-k="${k}" data-campo="${c}" inputmode="decimal" enterkeyhint="next" autocomplete="off"
        value="${fmtNota(n[c])}" placeholder="${lib ? "0 a 10" : "—"}" ${lib ? "" : "disabled"} aria-label="Nota de ${COMP[c]} de ${esc(a.nome)}">
      <i class="estado" aria-hidden="true"></i>
    </label>
  </article>`;
}

function ligar(X, el) {
  $$(".nota-in:not([disabled])", el).forEach(inp => {
    inp.addEventListener("focusout", () => {
      if (inp.dataset.sujo) {
        salvar(X, inp, el);
      }
    });

    inp.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        proximo(el, inp);
      }
    });
  });
}

// Vai para o próximo atleta do grupo (ou sai do campo).
function proximo(el, inp) {
  const todos = $$(`.nota-in[data-campo="${inp.dataset.campo}"]:not([disabled])`, el);
  const i = todos.indexOf(inp);

  if (i >= 0 && todos[i + 1]) {
    todos[i + 1].focus();
    todos[i + 1].select();
  } else {
    inp.blur();
  }
}

function marcar(X, el, k, estado) {
  X.ui.fichas.estado[k] = estado;

  const inp = el.querySelector(`[data-k="${CSS.escape(k)}"]`);

  if (inp) {
    inp.closest(".nota-campo").className = `nota-campo unica ${estado}`;
  }
}

async function salvar(X, inp, el) {
  const ui = X.ui.fichas;
  const k = inp.dataset.k;
  const [, aid, campo] = k.split(":");
  const v = lerNota(inp.value);
  const atual = X.notas[aid]?.[campo] ?? null;

  if (Number.isNaN(v)) {
    marcar(X, el, k, "erro");
    toast(`${COMP[campo]}: digite uma nota de 0 a 10 (ex.: 8 ou 8,5).`, "erro");
    return;
  }

  if (v === (atual == null ? null : Number(atual))) {
    delete inp.dataset.sujo;
    return;
  }

  if (k in ui.voando && ui.voando[k] === v) {
    return;
  }

  ui.voando[k] = v;
  marcar(X, el, k, "salvando");

  const { error } = await sb.rpc("lancar_nota", { p_atleta: aid, p_campo: campo, p_valor: v });

  delete ui.voando[k];

  if (error) {
    marcar(X, el, k, "erro");
    toast(erroTexto(error), "erro");
    return;
  }

  X.notas[aid] = { ...(X.notas[aid] || { atleta_id: aid }), [campo]: v };

  const atualInp = el.querySelector(`[data-k="${CSS.escape(k)}"]`);

  if (atualInp && lerNota(atualInp.value) === v) {
    delete atualInp.dataset.sujo;
  }

  ui.estado[k] = "ok";
  X.avisar();
  X.render();
  setTimeout(() => {
    if (ui.estado[k] === "ok") {
      delete ui.estado[k];
      el.querySelector(`[data-k="${CSS.escape(k)}"]`)?.closest(".nota-campo")?.classList.remove("ok");
    }
  }, 2500);
}
