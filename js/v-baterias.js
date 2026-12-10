// Aba "Baterias": geração automática, rodízio entre mesas, controle ao vivo (mestre) e acompanhamento (todos).
//
// Como funciona o rodízio:
// - Cada mesa tem um examinador fixo.
// - Cada grupo de atletas começa numa mesa (Kihon).
// - A cada giro do mestre, todos os grupos andam uma mesa: Katá com outro examinador, depois Kumitê com outro.

import { sb, $, $$, esc, cmpNome, norm, toast, modal, confirmar, comBotao, faixaHTML, faixaIdx,
  COMP, FASES, lerNota, fmtNota, ICONE } from "./lib.js";
import { bateriaDe, mesaDe, mesasDaBateria, atletasDoGrupo, atletasDaBateria, nomeMembro, statusHTML,
  mesaNaFase, grupoNaMesa } from "./exame.js";

export function render(X, el) {
  X.ui.bat = X.ui.bat || { gerar: false, plano: null };

  if (X.sub) {
    const b = bateriaDe(X.sub);

    if (b) {
      return renderBateria(X, el, b);
    }

    X.sub = null;
  }

  renderLista(X, el);
}

const rodada = b => FASES.indexOf(b.fase) + 1;

// ================================================================ progresso

function progresso(X, atletas) {
  const pres = atletas.filter(a => !a.faltou);
  const p = {};

  FASES.forEach(c => {
    p[c] = pres.filter(a => X.notas[a.id] && X.notas[a.id][c] != null).length;
  });

  return { total: pres.length, faltas: atletas.length - pres.length, ...p };
}

const progressoHTML = (pr, atual) => `<div class="progresso">${FASES.map(c => {
  const pct = pr.total ? Math.round(pr[c] / pr.total * 100) : 0;

  return `<div class="prog ${c === atual ? "ativa" : ""}"><span>${COMP[c]}</span><b>${pr[c]}/${pr.total}</b><i style="width:${pct}%"></i></div>`;
}).join("")}</div>`;

// ================================================================ lista

function renderLista(X, el) {
  const ui = X.ui.bat;
  const sem = X.atletas.filter(a => !a.bateria_id);

  el.innerHTML = `<div class="cabeca"><div><h1>Baterias</h1>
      <p class="mut">${X.mestre ? "Divida os atletas em grupos, inicie e gire os grupos entre as mesas." : "Acompanhe as baterias ao vivo."}</p></div>
      ${X.mestre ? `<button type="button" class="btn" id="btnGerar">${ICONE.bateria} ${ui.gerar ? "Fechar" : "Gerar baterias"}</button>` : ""}</div>
    ${X.mestre && ui.gerar ? geradorHTML(X, sem) : ""}
    <div id="batLista">${X.baterias.length ? X.baterias.map(b => cartaoBateria(X, b)).join("") : `<div class="vazio"><h3>Nenhuma bateria ainda</h3>
      <p>${X.mestre ? "Cadastre os atletas e toque em <b>Gerar baterias</b> para dividir por graduação, examinadores e atletas por mesa." : "O professor mestre ainda não montou as baterias."}</p></div>`}</div>
    ${sem.length ? `<section class="cartao"><h2>Sem bateria (${sem.length})</h2>
      ${X.mestre ? `<p class="mut peq">Toque num atleta para colocá-lo num grupo.</p>` : ""}
      <ul class="lista">${sem.map(a => linhaAtleta(X, a, null)).join("")}</ul></section>` : ""}
    ${X.mestre && X.baterias.some(b => b.status === "preparando") ? `<div class="linha" style="justify-content:flex-end">
      <button type="button" class="link perigo" id="apagarPrep">Apagar todas as baterias que não começaram</button></div>` : ""}`;

  if (X.mestre) {
    $("#btnGerar", el).onclick = () => {
      ui.gerar = !ui.gerar;
      ui.plano = null;
      X.render();
    };

    if (ui.gerar) {
      ligarGerador(X, el, sem);
    }

    const ap = $("#apagarPrep", el);

    if (ap) {
      ap.onclick = async () => {
        const prep = X.baterias.filter(b => b.status === "preparando");

        if (!await confirmar(`Apagar ${prep.length} bateria(s) que ainda não começaram? Os atletas delas voltam para “Sem bateria”.`, { titulo: "Apagar baterias", ok: "Apagar", perigo: true })) {
          return;
        }

        await comBotao(ap, async () => {
          const { error } = await sb.from("baterias").delete().in("id", prep.map(b => b.id));

          if (error) {
            throw error;
          }

          await atualizar(X);
        });
      };
    }
  }

  ligarLinhas(X, el);
}

function cartaoBateria(X, b) {
  const atl = atletasDaBateria(b.id);
  const mesas = mesasDaBateria(b.id);
  const grads = [...new Set(atl.map(a => a.graduacao || ""))].sort((a, c) => faixaIdx(a) - faixaIdx(c));
  const pr = progresso(X, atl);
  const fase = b.status === "preparando" ? "" : b.status === "finalizada" ? "Concluída" : `Rodada ${rodada(b)} de 3 · ${COMP[b.fase]}`;

  return `<a class="cartao bat-card ${b.status}" href="#/exame/${X.id}/baterias/${b.id}">
    <div class="linha"><b class="cresce bat-nome">${esc(b.nome)}</b>${statusHTML(b.status)}</div>
    <div class="meta"><span>${atl.length} atleta(s)</span><span>${mesas.length} mesa(s)</span>${pr.faltas ? `<span>${pr.faltas} falta(s)</span>` : ""}${fase ? `<b>${fase}</b>` : ""}</div>
    <div class="meta">${grads.map(g => faixaHTML(g)).join("")}</div>
    <div class="meta"><span>Examinadores: ${esc(mesas.map(m => nomeMembro(m.examinador_id)).join(", ") || "—")}</span></div>
    ${b.status !== "preparando" ? progressoHTML(pr, b.status === "finalizada" ? null : b.fase) : ""}
  </a>`;
}

// ================================================================ gerador

// Graduações que ainda têm atletas sem bateria, na ordem das faixas.
function gradsLivres(sem) {
  const mapa = new Map();

  sem.forEach(a => {
    const k = norm(a.graduacao);

    if (!mapa.has(k)) {
      mapa.set(k, { k, nome: a.graduacao || "Sem graduação", qtd: 0 });
    }

    mapa.get(k).qtd += 1;
  });

  return [...mapa.values()].sort((a, b) => faixaIdx(a.nome) - faixaIdx(b.nome) || cmpNome(a.nome, b.nome));
}

function geradorHTML(X, sem) {
  const ui = X.ui.bat;
  const grads = gradsLivres(sem);

  return `<section class="cartao pilha gerador">
    <h2>Gerar baterias</h2>
    <p class="mut">${sem.length ? `<b>${sem.length}</b> atleta(s) ainda sem bateria. Escolha as graduações desta bateria; depois repita para as outras graduações.` : "Todos os atletas já estão em baterias. Cadastre mais atletas ou crie uma bateria vazia."}</p>
    ${grads.length ? `<fieldset class="caixa"><legend>Graduações que entram na bateria</legend>
      <div class="chips">${grads.map(g => `<label class="chk"><input type="checkbox" data-k="ger:g:${esc(g.k)}" data-grad="${esc(g.k)}" data-qtd="${g.qtd}"> ${faixaHTML(g.nome === "Sem graduação" ? "" : g.nome)} <span class="mut">(${g.qtd})</span></label>`).join("")}</div>
    </fieldset>` : ""}
    <label class="campo curto">Atletas por bateria (no máximo)
      <input type="number" min="1" max="999" inputmode="numeric" data-k="ger:total" id="gTotal" placeholder="ex.: 50"></label>
    <p class="mut peq" id="gResumo">Marque as graduações para ver quantos atletas entram.</p>
    <fieldset class="caixa"><legend>Avaliadores (uma mesa fixa para cada)</legend>
      <div class="chips">${X.membros.map(m => `<label class="chk"><input type="checkbox" data-k="ger:ex:${m.user_id}" data-ex="${m.user_id}" checked> ${esc(m.nome || m.email)}</label>`).join("")}</div>
      <p class="mut peq">Os atletas da bateria são divididos igualmente entre os avaliadores (ex.: 50 atletas ÷ 10 avaliadores = grupos de 5). Os grupos giram entre as mesas: Kihon, Katá e Kumitê com avaliadores diferentes.</p>
    </fieldset>
    <div class="linha quebra">
      <button type="button" class="btn" id="gPrevia" ${sem.length ? "" : "disabled"}>Ver prévia</button>
      <button type="button" class="btn alt" id="gVazia">Criar bateria vazia</button>
    </div>
    ${ui.plano ? previaHTML(X, ui.plano) : ""}
  </section>`;
}

function lerGerador(el, exigirGrads = true) {
  const ex = $$("[data-ex]", el).filter(i => i.checked).map(i => i.dataset.ex);
  const grads = $$("[data-grad]", el).filter(i => i.checked).map(i => i.dataset.grad);
  const total = parseInt($("#gTotal", el).value, 10);

  if (!ex.length) {
    throw new Error("Marque pelo menos um avaliador.");
  }

  if (exigirGrads && !grads.length) {
    throw new Error("Marque pelo menos uma graduação para a bateria.");
  }

  if (exigirGrads && (!total || total < 1)) {
    $("#gTotal", el).focus();
    throw new Error("Informe quantos atletas cabem na bateria.");
  }

  return { ex, grads, total };
}

const dividir = (k, n) => Array.from({ length: n }, (_, i) => Math.floor(k / n) + (i < k % n ? 1 : 0));

// Junta os atletas das graduações escolhidas e divide em baterias de até "total" atletas.
// Se passar do limite, cria mais de uma bateria, com tamanhos equilibrados.
// Dentro de cada bateria, os atletas são divididos igualmente entre os avaliadores (um grupo por mesa).
function montarPlano(X, sem, { ex, grads, total }) {
  const lista = sem.filter(a => grads.includes(norm(a.graduacao)))
    .sort((a, b) => faixaIdx(a.graduacao) - faixaIdx(b.graduacao) || cmpNome(a.graduacao, b.graduacao) || cmpNome(a.nome, b.nome));
  const nomeGrads = [...new Set(lista.map(a => a.graduacao || "Sem graduação"))].join(", ");
  const nb = Math.ceil(lista.length / total);
  const tamanhos = dividir(lista.length, nb);
  let n = X.baterias.reduce((m, b) => Math.max(m, b.ordem), 0);
  let i = 0;

  return tamanhos.map((t, j) => {
    const parte = lista.slice(i, i + t);
    const nm = Math.min(ex.length, parte.length);
    const porMesa = dividir(parte.length, nm);
    let p = 0;

    i += t;
    n += 1;

    return {
      nome: `Bateria ${n} — ${nomeGrads}${nb > 1 ? ` (${j + 1}/${nb})` : ""}`,
      mesas: porMesa.map((q, m) => {
        const atl = parte.slice(p, p + q);

        p += q;
        return { examinador_id: ex[m], atletas: atl.map(a => a.id) };
      })
    };
  });
}

function previaHTML(X, plano) {
  const nome = id => X.atletas.find(a => a.id === id)?.nome || "?";
  const poucas = plano.filter(b => b.mesas.length < 3).length;

  return `<div class="previa">
    <h3>Prévia: ${plano.length} bateria(s)</h3>
    ${plano.length > 1 ? `<p class="mut peq">Os atletas escolhidos passam do limite por bateria, então foram divididos em ${plano.length} baterias equilibradas.</p>` : ""}
    ${poucas ? `<div class="aviso ouro">${poucas} bateria(s) ficaram com menos de 3 mesas: nelas o atleta repete avaliador em alguma fase.</div>` : ""}
    ${plano.map(b => {
      const qtd = b.mesas.reduce((s, m) => s + m.atletas.length, 0);
      const tam = [...new Set(b.mesas.map(m => m.atletas.length))].sort((x, y) => x - y);

      return `<div class="previa-bat"><b>${esc(b.nome)}</b>
        <div class="mut peq">${qtd} atletas ÷ ${b.mesas.length} avaliadores = grupos de ${tam.join(" ou ")}</div>
        <ul>${b.mesas.map((m, k) => `<li><b>Grupo ${k + 1}</b> (começa na Mesa ${k + 1} — ${esc(nomeMembro(m.examinador_id))}): ${m.atletas.map(id => esc(nome(id))).join(", ")}</li>`).join("")}</ul></div>`;
    }).join("")}
    <div class="linha"><button type="button" class="btn" id="gCriar">Criar ${plano.length} bateria(s)</button>
      <button type="button" class="btn alt" id="gDesc">Descartar prévia</button></div>
  </div>`;
}

function ligarGerador(X, el, sem) {
  const ui = X.ui.bat;

  const resumo = () => {
    const marc = $$("[data-grad]", el).filter(x => x.checked);
    const qtd = marc.reduce((s, x) => s + Number(x.dataset.qtd), 0);
    const total = parseInt($("#gTotal", el).value, 10);
    const ex = $$("[data-ex]", el).filter(x => x.checked).length;
    const r = $("#gResumo", el);

    if (!r) {
      return;
    }

    if (!qtd) {
      r.textContent = "Marque as graduações para ver quantos atletas entram.";
      return;
    }

    const nb = total > 0 ? Math.ceil(qtd / total) : 1;
    const porB = Math.ceil(qtd / nb);

    r.innerHTML = `<b>${qtd}</b> atleta(s) nas graduações marcadas` +
      (total > 0 ? ` → <b>${nb}</b> bateria(s) de até ${porB} atletas` : "") +
      (ex ? ` · cerca de <b>${Math.ceil(porB / ex)}</b> atleta(s) por mesa com ${ex} avaliador(es).` : ".");
  };

  $$("[data-grad], [data-ex], #gTotal", el).forEach(x => x.addEventListener("input", resumo));
  $$("[data-grad], [data-ex], #gTotal", el).forEach(x => {
    x.addEventListener("change", resumo);
    x.addEventListener("restaurado", resumo);
  });
  resumo();

  $("#gPrevia", el).onclick = () => {
    try {
      ui.plano = montarPlano(X, sem, lerGerador(el));
      X.render();
      $(".previa", el)?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (e) {
      toast(e.message, "erro");
    }
  };

  $("#gVazia", el).onclick = e => comBotao(e.currentTarget, async () => {
    const { ex } = lerGerador(el, false);
    const n = X.baterias.reduce((m, b) => Math.max(m, b.ordem), 0) + 1;
    const { error } = await sb.rpc("criar_baterias", { p_exame: X.id, p_plano: [{ nome: `Bateria ${n}`, mesas: ex.map(id => ({ examinador_id: id, atletas: [] })) }] });

    if (error) {
      throw error;
    }

    toast("Bateria vazia criada. Coloque atletas nos grupos pela lista “Sem bateria”.");
    await atualizar(X);
  });

  if (ui.plano) {
    $("#gDesc", el).onclick = () => {
      ui.plano = null;
      X.render();
    };

    $("#gCriar", el).onclick = e => comBotao(e.currentTarget, async () => {
      // descarta atletas que mudaram desde a prévia
      const livres = new Set(X.atletas.filter(a => !a.bateria_id).map(a => a.id));
      const plano = ui.plano.map(b => ({ ...b, mesas: b.mesas.map(m => ({ ...m, atletas: m.atletas.filter(id => livres.has(id)) })) }));
      const { data, error } = await sb.rpc("criar_baterias", { p_exame: X.id, p_plano: plano });

      if (error) {
        throw error;
      }

      ui.plano = null;
      ui.gerar = false;
      $$("[data-sujo]", el).forEach(i => delete i.dataset.sujo);
      toast(`${data} bateria(s) criada(s).`);
      await atualizar(X);
    });
  }
}

// ================================================================ detalhe da bateria

function renderBateria(X, el, b) {
  const mesas = mesasDaBateria(b.id);
  const atl = atletasDaBateria(b.id);
  const semGrupo = atl.filter(a => !a.mesa_id);
  const pr = progresso(X, atl);
  const fin = b.status === "finalizada";
  const prep = b.status === "preparando";
  const i = FASES.indexOf(b.fase);
  const prox = FASES[i + 1];
  const ant = FASES[i - 1];

  el.innerHTML = `<a class="link voltar-link" href="#/exame/${X.id}/baterias">${ICONE.voltar} Todas as baterias</a>
    <div class="cabeca"><div><h1>${esc(b.nome)} ${X.mestre ? `<button type="button" class="ic-btn" id="bRen" aria-label="Renomear bateria">${ICONE.editar}</button>` : ""}</h1>
      <div class="meta">${statusHTML(b.status)}<span>${atl.length} atleta(s)</span><span>${mesas.length} mesa(s)</span>${pr.faltas ? `<span>${pr.faltas} falta(s)</span>` : ""}</div></div></div>

    <section class="cartao pilha controle">
      ${X.mestre ? `<div class="linha quebra">${botoesStatus(b)}</div>` : ""}
      <div class="rodadas">${FASES.map((c, k) => `<div class="rodada ${fin ? "feita" : k < i ? "feita" : k === i ? "atual" : ""}">
          <small>Rodada ${k + 1}</small><b>${COMP[c]}</b></div>`).join(`<span class="seta">→</span>`)}</div>
      ${fin
        ? `<p class="mut">Bateria finalizada. As médias estão na aba <a href="#/exame/${X.id}/resultados">Resultados</a>.${X.mestre ? " Para corrigir uma nota, toque no atleta (o resultado é recalculado na hora)." : ""}</p>`
        : `<p class="mut peq">${prep ? "Ao iniciar, cada grupo faz <b>Kihon</b> na sua mesa." : `Agora: cada examinador lança só a nota de <b>${COMP[b.fase]}</b> do grupo que está na mesa dele.`}</p>
          ${X.mestre ? `<div class="linha quebra">
            ${prox ? `<button type="button" class="btn grande" id="bGirar">${ICONE.setas} Girar grupos → ${COMP[prox]}</button>` : ""}
            ${ant ? `<button type="button" class="link" id="bVoltar">← Voltar para ${COMP[ant]}</button>` : ""}
          </div>` : ""}`}
      ${!prep ? progressoHTML(pr, fin ? null : b.fase) : ""}
    </section>

    ${mesas.length ? `<section class="cartao"><h2>Rodízio</h2>
      <div class="rolagem"><table class="tab rodizio">
        <thead><tr><th>Grupo</th>${FASES.map(c => `<th class="${!fin && c === b.fase ? "atual" : ""}">${COMP[c]}</th>`).join("")}</tr></thead>
        <tbody>${mesas.map((g, k) => `<tr><td><b>Grupo ${k + 1}</b><div class="mut peq">${atletasDoGrupo(g.id).length} atleta(s)</div></td>
          ${FASES.map(c => {
            const m = mesaNaFase(g.id, c);

            return `<td class="${!fin && c === b.fase ? "atual" : ""}">Mesa ${m.numero}<div class="mut peq">${esc(nomeMembro(m.examinador_id))}</div></td>`;
          }).join("")}</tr>`).join("")}</tbody></table></div></section>` : ""}

    <h2>${fin ? "Mesas" : `Mesas agora — ${COMP[b.fase]}`}</h2>
    <div class="mesas">${mesas.map(m => mesaHTML(X, b, m, mesas)).join("") || `<p class="mut">Nenhuma mesa nesta bateria.</p>`}</div>
    ${semGrupo.length ? `<section class="cartao"><h2>Sem grupo (${semGrupo.length})</h2><ul class="lista">${semGrupo.map(a => linhaAtleta(X, a, b)).join("")}</ul></section>` : ""}
    ${X.mestre && prep ? `<div class="linha"><button type="button" class="btn alt" id="bMesa">${ICONE.mais} Adicionar mesa</button></div>` : ""}`;

  ligarLinhas(X, el);

  if (!X.mestre) {
    return;
  }

  $("#bRen", el).onclick = () => renomear(X, b);

  $$("[data-st]", el).forEach(bt => {
    bt.onclick = () => mudarStatus(X, b, bt.dataset.st, bt);
  });

  const girar = $("#bGirar", el);

  if (girar) {
    girar.onclick = async () => {
      const faltam = atl.filter(a => !a.faltou && a.mesa_id && X.notas[a.id]?.[b.fase] == null);

      if (faltam.length && !await confirmar(`<b>${faltam.length}</b> atleta(s) ainda estão sem nota de ${COMP[b.fase]} (${faltam.slice(0, 5).map(a => esc(a.nome)).join(", ")}${faltam.length > 5 ? "…" : ""}).<br><br>Girar mesmo assim? Depois só você (mestre) poderá lançar essas notas.`, { titulo: "Girar grupos", ok: "Girar" })) {
        return;
      }

      await comBotao(girar, async () => {
        await setar(X, "baterias", b.id, { fase: prox });
        toast(`Grupos giraram. Agora: ${COMP[prox]}.`);
      });
    };
  }

  const voltar = $("#bVoltar", el);

  if (voltar) {
    voltar.onclick = async () => {
      if (!await confirmar(`Voltar todos os grupos para as mesas de <b>${COMP[ant]}</b>? As notas já lançadas não são apagadas.`, { titulo: "Voltar rodada", ok: "Voltar" })) {
        return;
      }

      await comBotao(voltar, () => setar(X, "baterias", b.id, { fase: ant }));
    };
  }

  $$("[data-mesa-ex]", el).forEach(s => {
    s.onchange = () => comBotao(s, () => setar(X, "mesas", s.dataset.mesaEx, { examinador_id: s.value || null }));
  });

  $$("[data-rm-mesa]", el).forEach(bt => {
    bt.onclick = () => comBotao(bt, async () => {
      const { error } = await sb.from("mesas").delete().eq("id", bt.dataset.rmMesa);

      if (error) {
        throw error;
      }

      await atualizar(X);
    });
  });

  const add = $("#bMesa", el);

  if (add) {
    add.onclick = () => comBotao(add, async () => {
      const numero = mesas.reduce((m, x) => Math.max(m, x.numero), 0) + 1;
      const { error } = await sb.from("mesas").insert({ bateria_id: b.id, exame_id: X.id, numero, examinador_id: null });

      if (error) {
        throw error;
      }

      await atualizar(X);
    });
  }
}

function botoesStatus(b) {
  const bt = (st, txt, cls = "", ic = "") => `<button type="button" class="btn ${cls}" data-st="${st}">${ic}${txt}</button>`;

  switch (b.status) {
    case "preparando":
      return bt("em_andamento", "Iniciar bateria", "verde", ICONE.play) + bt("apagar", "Apagar bateria", "alt");
    case "em_andamento":
      return bt("pausada", "Pausar", "alt", ICONE.pausa) + bt("finalizada", "Finalizar bateria", "alt", ICONE.check);
    case "pausada":
      return bt("em_andamento", "Retomar", "verde", ICONE.play) + bt("finalizada", "Finalizar bateria", "alt", ICONE.check);
    default:
      return bt("em_andamento", "Reabrir bateria", "alt");
  }
}

// Mesa (examinador fixo) e o grupo que está nela na fase atual.
function mesaHTML(X, b, m, mesas) {
  const fin = b.status === "finalizada";
  const g = grupoNaMesa(m.id, b.fase);
  const gNum = mesas.findIndex(x => x.id === g?.id) + 1;
  const atl = fin ? atletasDoGrupo(m.id) : g ? atletasDoGrupo(g.id) : [];
  const eu = m.examinador_id === X.me;

  return `<section class="cartao mesa ${eu ? "minha" : ""}">
    <div class="mesa-topo">
      <span class="mesa-num">Mesa ${m.numero}</span>
      ${X.mestre && !fin ? `<select data-mesa-ex="${m.id}" aria-label="Examinador da mesa ${m.numero}">
          <option value="">Sem examinador</option>
          ${X.membros.map(p => `<option value="${p.user_id}" ${p.user_id === m.examinador_id ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("")}
        </select>` : `<b class="cresce">${esc(nomeMembro(m.examinador_id))}${eu ? " (você)" : ""}</b>`}
      ${X.mestre && b.status === "preparando" && !atletasDoGrupo(m.id).length ? `<button type="button" class="ic-btn perigo" data-rm-mesa="${m.id}" aria-label="Remover mesa ${m.numero}">${ICONE.lixo}</button>` : ""}
    </div>
    ${fin ? `<p class="mut peq">Grupo ${mesas.findIndex(x => x.id === m.id) + 1} (começou aqui)</p>` : `<p class="mut peq">Agora: <b>Grupo ${gNum}</b> fazendo <b>${COMP[b.fase]}</b></p>`}
    ${atl.length ? `<ul class="lista">${atl.map(a => linhaAtleta(X, a, b)).join("")}</ul>` : `<p class="mut vazio-mini">Nenhum atleta neste grupo.</p>`}
  </section>`;
}

function linhaAtleta(X, a, b) {
  const n = X.notas[a.id] || {};
  const r = X.resultados[a.id];
  const fin = b && b.status === "finalizada";
  const conteudo = `<div class="cresce"><b>${esc(a.nome)}</b>${a.faltou ? ' <span class="chip verm">Faltou</span>' : ""}
      <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></div></div>
    ${b ? `<div class="notas-mini">${FASES.map(c => `<span title="${COMP[c]}" class="${!fin && b.fase === c ? "atual" : ""}"><small>${COMP[c].slice(0, 2)}</small>${n[c] != null ? fmtNota(n[c]) : "—"}</span>`).join("")}
      ${fin && r ? `<span class="res ${r.situacao}" title="Média"><small>Méd</small>${r.media != null ? fmtNota(r.media) : "—"}</span>` : ""}</div>` : ""}`;

  return X.mestre
    ? `<li><button type="button" class="item item-btn" data-atl="${a.id}">${conteudo}</button></li>`
    : `<li class="item">${conteudo}</li>`;
}

function ligarLinhas(X, el) {
  $$("[data-atl]", el).forEach(bt => {
    bt.onclick = () => editarAtleta(X, bt.dataset.atl);
  });
}

// ================================================================ ações do mestre

async function atualizar(X) {
  await X.recarregar();
  X.avisar();
  X.render();
}

async function setar(X, tabela, id, dados) {
  const { error } = await sb.from(tabela).update(dados).eq("id", id);

  if (error) {
    throw error;
  }

  await atualizar(X);
}

async function mudarStatus(X, b, st, bt) {
  const atl = atletasDaBateria(b.id);
  const mesas = mesasDaBateria(b.id);

  if (st === "apagar") {
    if (!await confirmar(`Apagar <b>${esc(b.nome)}</b>? Os atletas dela voltam para “Sem bateria”.`, { titulo: "Apagar bateria", ok: "Apagar", perigo: true })) {
      return;
    }

    return comBotao(bt, async () => {
      const { error } = await sb.from("baterias").delete().eq("id", b.id);

      if (error) {
        throw error;
      }

      X.sub = null;
      location.hash = `#/exame/${X.id}/baterias`;
      await atualizar(X);
    });
  }

  if (st === "em_andamento" && b.status === "preparando") {
    const semEx = mesas.filter(m => !m.examinador_id).length;

    if (!atl.length) {
      return toast("Esta bateria não tem atletas.", "erro");
    }

    if (semEx && !await confirmar(`${semEx} mesa(s) estão sem examinador. Iniciar mesmo assim?`, { titulo: "Iniciar bateria", ok: "Iniciar" })) {
      return;
    }
  }

  if (st === "finalizada") {
    const comps = X.ex.componentes;
    const incompletos = atl.filter(a => !a.faltou && comps.some(c => (c === "teorica" ? a.nota_teorica : X.notas[a.id]?.[c]) == null));
    const msg = incompletos.length
      ? `<b>${incompletos.length}</b> atleta(s) estão com notas faltando (${incompletos.slice(0, 5).map(a => esc(a.nome)).join(", ")}${incompletos.length > 5 ? "…" : ""}). Eles ficam como <b>incompletos</b> até você lançar a nota que falta.<br><br>Finalizar e calcular as médias agora?`
      : "Finalizar a bateria e calcular as médias? Os examinadores não poderão mais lançar notas.";

    if (!await confirmar(msg, { titulo: "Finalizar bateria", ok: "Finalizar" })) {
      return;
    }
  }

  if (st === "em_andamento" && b.status === "finalizada") {
    if (!await confirmar("Reabrir a bateria? Os resultados dela somem até você finalizar de novo.", { titulo: "Reabrir bateria", ok: "Reabrir" })) {
      return;
    }
  }

  await comBotao(bt, async () => {
    await setar(X, "baterias", b.id, { status: st });
    toast({ em_andamento: "Bateria em andamento.", pausada: "Bateria pausada.", finalizada: "Bateria finalizada. Médias calculadas." }[st]);
  });
}

function renomear(X, b) {
  modal({
    titulo: "Renomear bateria",
    corpo: `<label class="campo">Nome<input id="rNome" maxlength="80" value="${esc(b.nome)}"></label>`,
    acoes: [
      { texto: "Cancelar", classe: "alt" },
      {
        texto: "Salvar",
        onClick: async d => {
          const nome = $("#rNome", d).value.trim();

          if (!nome) {
            toast("Digite um nome.", "erro");
            return false;
          }

          await setar(X, "baterias", b.id, { nome });
        }
      }
    ],
    aoAbrir: d => $("#rNome", d).select()
  });
}

// Janela do mestre: mudar de grupo, marcar falta e corrigir notas.
function editarAtleta(X, id) {
  const a = X.atletas.find(x => x.id === id);

  if (!a) {
    return;
  }

  const n = X.notas[a.id] || {};
  const destinos = X.baterias.filter(b => b.status !== "finalizada" || b.id === a.bateria_id);
  const b = bateriaDe(a.bateria_id);

  modal({
    titulo: a.nome,
    corpo: `<div class="pilha">
      <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span><span>Teórica: ${a.nota_teorica != null ? fmtNota(a.nota_teorica) : "—"}</span></div>
      <label class="campo">Grupo
        <select id="eGrupo">
          <option value="">Sem bateria</option>
          ${destinos.map(d => {
            const ms = mesasDaBateria(d.id);

            return `<optgroup label="${esc(d.nome)}">${ms.map((g, k) => {
              const agora = d.status === "preparando" ? g : mesaNaFase(g.id, d.fase);

              return `<option value="${g.id}" ${g.id === a.mesa_id ? "selected" : ""}>Grupo ${k + 1} — ${d.status === "preparando" ? "começa na" : `agora na`} Mesa ${agora.numero} (${esc(nomeMembro(agora.examinador_id))})</option>`;
            }).join("")}</optgroup>`;
          }).join("")}
        </select></label>
      ${b && b.status !== "preparando" && b.status !== "finalizada" ? `<p class="mut peq">Ao trocar de grupo, o atleta passa a girar junto com o novo grupo.</p>` : ""}
      <label class="chk"><input type="checkbox" id="eFalta" ${a.faltou ? "checked" : ""}> Faltou</label>
      <fieldset class="caixa"><legend>Notas (como mestre você pode corrigir a qualquer momento)</legend>
        <div class="grade3">${FASES.map(c => `<label class="campo">${COMP[c]}<input class="nota-in peq" inputmode="decimal" data-nota="${c}" value="${fmtNota(n[c])}" placeholder="—">
          <small class="mut">${n[c + "_por"] ? `por ${esc(nomeMembro(n[c + "_por"]))}` : "&nbsp;"}</small></label>`).join("")}</div>
      </fieldset>
    </div>`,
    acoes: [
      { texto: "Cancelar", classe: "alt" },
      {
        texto: "Salvar",
        onClick: async d => {
          const grupo = $("#eGrupo", d).value || null;
          const falta = $("#eFalta", d).checked;
          const novas = {};

          for (const c of FASES) {
            const v = lerNota($(`[data-nota="${c}"]`, d).value);

            if (Number.isNaN(v)) {
              toast(`${COMP[c]}: use uma nota de 0 a 10.`, "erro");
              return false;
            }

            if (v !== (n[c] == null ? null : Number(n[c]))) {
              novas[c] = v;
            }
          }

          const upd = {};

          if (grupo !== (a.mesa_id || null)) {
            upd.mesa_id = grupo;

            if (grupo) {
              upd.ordem = atletasDoGrupo(grupo).reduce((m, x) => Math.max(m, x.ordem), 0) + 1;
            } else {
              upd.bateria_id = null;
              upd.ordem = 0;
            }
          }

          if (falta !== a.faltou) {
            upd.faltou = falta;
          }

          if (Object.keys(upd).length) {
            const { error } = await sb.from("atletas").update(upd).eq("id", a.id);

            if (error) {
              throw error;
            }
          }

          for (const [c, v] of Object.entries(novas)) {
            const { error } = await sb.rpc("lancar_nota", { p_atleta: a.id, p_campo: c, p_valor: v });

            if (error) {
              throw error;
            }
          }

          if (upd.mesa_id !== undefined) {
            const g = mesaDe(grupo);
            const num = g ? mesasDaBateria(g.bateria_id).findIndex(x => x.id === g.id) + 1 : 0;

            toast(grupo ? `${a.nome} foi para o Grupo ${num}.` : `${a.nome} saiu da bateria.`);
          } else if (Object.keys(upd).length || Object.keys(novas).length) {
            toast("Atleta atualizado.");
          }

          await atualizar(X);
        }
      }
    ]
  });
}
