import { sb, $$, esc, toast, erroTexto, faixaHTML, COMP, lerNota, fmtNota, ICONE, comBotao, confirmar, semKumite } from "./lib.js";
import { minhasMesasAtivas, bateriaDe, atletasDoGrupo, grupoNaMesa, statusHTML, confirmado, cronHTML, cronFasesHTML, fazFase } from "./exame.js";

export function render(X, el) {
  X.ui.fichas = X.ui.fichas || { estado: {}, voando: {} };

  const ordenar = (a, b) => bateriaDe(a.bateria_id).ordem - bateriaDe(b.bateria_id).ordem || a.numero - b.numero;
  const ativas = minhasMesasAtivas(X).sort(ordenar);
  const proximas = X.mesas.filter(m => m.examinador_id === X.me && bateriaDe(m.bateria_id)?.status === "preparando").sort(ordenar);

  if (!ativas.length) {
    el.innerHTML = `<div class="cabeca"><div><h1>Fichas</h1><p class="mut">As fichas aparecem aqui quando a bateria começar.</p></div></div>
      <div class="vazio"><h3>Nenhuma bateria em andamento com você</h3>
        <p>${proximas.length
          ? `Você é avaliador em: ${proximas.map(m => `<b>${esc(bateriaDe(m.bateria_id).nome)}</b> (Avaliador ${m.numero})`).join(", ")}. Assim que o professor mestre iniciar, as fichas aparecem aqui sozinhas.`
          : X.mestre
            ? "Você não é avaliador em nenhuma bateria em andamento. Acompanhe e controle tudo na aba <b>Baterias</b>."
            : "Quando o professor mestre colocar você como avaliador e iniciar a bateria, as fichas aparecem aqui sozinhas."}</p></div>`;
    return;
  }

  el.innerHTML = `<div class="cabeca"><div><h1>Fichas</h1><p class="mut">Digite a nota e passe para o próximo atleta: ela é salva e aparece para todos na hora.</p></div></div>
    ${ativas.map(m => blocoMesa(X, m)).join("")}`;

  ligar(X, el);
}

function blocoMesa(X, m) {
  const b = bateriaDe(m.bateria_id);
  const g = grupoNaMesa(m.id, b.fase);
  const gNum = g ? g.numero : "";
  const atl = g ? atletasDoGrupo(g.id) : [];
  const pres = atl.filter(a => fazFase(a, b.fase));
  const feitas = pres.filter(a => X.notas[a.id]?.[b.fase] != null).length;
  const pausada = b.status === "pausada";
  const conf = confirmado(m.id, b.fase);
  const k = b.notas.indexOf(b.fase);

  let rodape;

  if (!pres.length) {
    rodape = `<p class="mut">Nenhum atleta deste grupo faz ${COMP[b.fase]} agora: não precisa confirmar.</p>`;
  } else if (conf) {
    rodape = `<div class="confirmado">${ICONE.check} Notas de ${COMP[b.fase]} confirmadas. Aguarde o professor mestre girar os grupos.
      <button type="button" class="link" data-desfazer="${m.id}" data-fase="${b.fase}">Corrigir</button></div>`;
  } else {
    rodape = `<button type="button" class="btn grande verde btn-confirmar" data-confirmar="${m.id}" data-fase="${b.fase}" ${feitas < pres.length || pausada ? "disabled" : ""}>
        ${ICONE.check} Confirmar notas de ${COMP[b.fase]}</button>
      <p class="mut peq centro-txt">${feitas < pres.length ? `Preencha todas as notas (${feitas}/${pres.length}) para confirmar.` : "Confira as notas antes de confirmar. Depois de confirmar, o mestre pode girar os grupos."}</p>`;
  }

  return `<section class="bloco-mesa" ${pausada ? 'data-pausada="1"' : ""}>
    <div class="cartao ficha-cab">
      <div class="linha quebra"><small class="mut cresce">${esc(b.nome)} · Avaliador ${m.numero}</small>${cronHTML(b)}${statusHTML(b.status)}</div>
      <h2 class="ficha-titulo">${COMP[b.fase]} <span class="mut">— Grupo ${gNum}</span></h2>
      ${pausada ? `<div class="aviso ouro">${ICONE.pausa} Bateria pausada pelo professor mestre. As notas ficam bloqueadas até ele retomar.</div>` : ""}
      <div class="rodadas peq">${b.notas.map((c, n) => `<div class="rodada ${n < k ? "feita" : n === k ? "atual" : ""}"><small>Rodada ${n + 1}</small><b>${COMP[c]}</b></div>`).join(`<span class="seta">→</span>`)}</div>
      ${cronFasesHTML(b)}
      <p class="mut peq"><b>${feitas}/${pres.length}</b> notas de ${COMP[b.fase]} lançadas neste grupo.</p>
    </div>
    <div class="fichas">${atl.map((a, i) => ficha(X, b, a, i + 1, conf)).join("") || `<p class="mut vazio-mini">Nenhum atleta neste grupo.</p>`}</div>
    <div class="cartao confirmar-box">${rodape}</div>
  </section>`;
}

function ficha(X, b, a, num, conf) {
  const n = X.notas[a.id] || {};
  const c = b.fase;
  const semKum = c === "kumite" && semKumite(a.graduacao);
  const lib = b.status === "em_andamento" && !a.faltou && !conf && !semKum;
  const k = `nota:${a.id}:${c}`;
  const est = X.ui.fichas.estado[k] || "";

  if (semKum && !a.faltou) {
    return `<article class="ficha sem-fase">
    <div class="ficha-topo"><span class="num">${num}</span>
      <div class="cresce"><b class="ficha-nome">${esc(a.nome)}</b>${a.pcd ? ` <span class="chip azul" title="${esc(a.pcd_obs || "Pessoa com deficiência")}">PCD</span>` : ""}
        <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></div></div>
      <span class="chip">Não faz Kumitê</span></div>
  </article>`;
  }

  return `<article class="ficha ${a.faltou ? "faltou" : ""}">
    <div class="ficha-topo"><span class="num">${num}</span>
      <div class="cresce"><b class="ficha-nome">${esc(a.nome)}</b>${a.pcd ? ` <span class="chip azul" title="${esc(a.pcd_obs || "Pessoa com deficiência")}">PCD</span>` : ""}
        <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></div></div>
      ${a.faltou ? '<span class="chip verm">Ausente</span>' : ""}</div>
    <label class="nota-campo unica ${lib ? "" : "bloq"} ${est}">
      <span>Nota de ${COMP[c]}${lib ? "" : ` ${ICONE.cadeado}`}</span>
      <input class="nota-in so-nota" data-k="${k}" data-campo="${c}" inputmode="decimal" enterkeyhint="next" autocomplete="off"
        value="${fmtNota(n[c])}" placeholder="${lib ? "0 a 10" : "—"}" ${lib ? "" : "disabled"} aria-label="Nota de ${COMP[c]} de ${esc(a.nome)}">
      <i class="estado" aria-hidden="true"></i>
    </label>
  </article>`;
}

function checarBotao(sec) {
  const bt = sec.querySelector("[data-confirmar]");

  if (!bt || sec.dataset.pausada) {
    return;
  }

  const campos = $$(".nota-in:not([disabled])", sec);
  const faltam = campos.filter(i => !i.value.trim()).length;
  const aviso = sec.querySelector(".confirmar-box p");

  bt.disabled = faltam > 0;

  if (aviso) {
    aviso.textContent = faltam
      ? `Preencha todas as notas (${campos.length - faltam}/${campos.length}) para confirmar.`
      : "Confira as notas antes de confirmar. Depois de confirmar, o mestre pode girar os grupos.";
  }
}

function ligar(X, el) {
  $$(".bloco-mesa", el).forEach(sec => {
    $$(".nota-in:not([disabled])", sec).forEach(i => {
      i.addEventListener("input", () => checarBotao(sec));
      i.addEventListener("restaurado", () => checarBotao(sec));
    });
    checarBotao(sec);
  });

  $$("[data-confirmar]", el).forEach(bt => {
    bt.onclick = () => comBotao(bt, async () => {
      const sec = bt.closest(".bloco-mesa");

      for (const i of $$(".nota-in:not([disabled])", sec)) {
        if (i.dataset.sujo) {
          await salvar(X, i, el);
        }
      }

      for (let t = 0; t < 40 && Object.keys(X.ui.fichas.voando).length; t++) {
        await new Promise(r => setTimeout(r, 100));
      }

      if ($$(".nota-campo.erro", el).length) {
        return toast("Corrija as notas marcadas em vermelho antes de confirmar.", "erro");
      }

      const { error } = await sb.rpc("confirmar_mesa", { p_mesa: bt.dataset.confirmar, p_fase: bt.dataset.fase });

      if (error) {
        throw error;
      }

      toast(`Notas de ${COMP[bt.dataset.fase]} confirmadas.`);
      await X.recarregar();
      X.avisar();
      X.render();
    });
  });

  $$("[data-desfazer]", el).forEach(bt => {
    bt.onclick = async () => {
      if (!await confirmar("Desfazer a confirmação para corrigir uma nota? Depois de corrigir, confirme de novo.", { titulo: "Corrigir notas", ok: "Corrigir" })) {
        return;
      }

      await comBotao(bt, async () => {
        const { error } = await sb.rpc("desfazer_confirmacao", { p_mesa: bt.dataset.desfazer, p_fase: bt.dataset.fase });

        if (error) {
          throw error;
        }

        await X.recarregar();
        X.avisar();
        X.render();
      });
    };
  });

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
