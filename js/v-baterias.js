import { graficoTemposHTML } from "./grafico-tempos.js";
import { relatorioHTML, ligarRelatorio } from "./v-relatorio.js";
import { pdfBaterias } from "./pdf-baterias.js";
import { sb, $, $$, esc, cmpNome, cmpAtleta, norm, toast, modal, confirmar, comBotao, faixaHTML, faixaIdx,
  COMP, FASES, lerNota, fmtNota, fmtMedia, ICONE, pedirSenha, semKumite } from "./lib.js";
import { bateriaDe, mesaDe, mesasDaBateria, mesasAtivas, cronHTML, cronFasesHTML, atletasDoGrupo, atletasDaBateria, nomeMembro, statusHTML,
  mesaNaFase, grupoNaMesa, atletasNaMesaAgora, confirmado, pendentes, fazFase } from "./exame.js";

export function render(X, el) {
  X.ui.bat = X.ui.bat || { gerar: false, plano: null, vista: "baterias" };

  if (!X.mestre) {
    el.innerHTML = `<div class="cabeca"><div><h1>Baterias</h1>
      <p class="mut">Lista dos atletas por bateria. Marque quem está presente e quem faltou.</p></div></div>
      ${relatorioHTML(X)}`;
    ligarRelatorio(X, el);
    return;
  }

  if (X.sub) {
    const b = bateriaDe(X.sub);

    if (b) {
      return renderBateria(X, el, b);
    }

    X.sub = null;
  }

  renderLista(X, el);
}

const rodada = b => b.notas.indexOf(b.fase) + 1;

function progresso(X, atletas, b) {
  const p = {};

  b.notas.forEach(c => {
    const faz = atletas.filter(a => fazFase(a, c));

    p[c] = { feitas: faz.filter(a => X.notas[a.id] && X.notas[a.id][c] != null).length, total: faz.length };
  });

  return { faltas: atletas.filter(a => a.faltou).length, ...p };
}

const progressoHTML = (pr, b, atual) => `<div class="progresso" style="grid-template-columns:repeat(${b.notas.length},1fr)">${b.notas.map(c => {
  const pct = pr[c].total ? Math.round(pr[c].feitas / pr[c].total * 100) : 0;

  return `<div class="prog ${c === atual ? "ativa" : ""}"><span>${COMP[c]}</span><b>${pr[c].feitas}/${pr[c].total}</b><i style="width:${pct}%"></i></div>`;
}).join("")}</div>`;

function renderLista(X, el) {
  const ui = X.ui.bat;
  const sem = X.atletas.filter(a => !a.bateria_id).sort(cmpAtleta);
  const rel = ui.vista === "relatorio";
  const topo = `<div class="cabeca"><div><h1>Baterias</h1>
      <p class="mut">${rel ? "Lista dos atletas por bateria, com presença." : "Divida os atletas em grupos, inicie e gire os grupos entre os avaliadores."}</p></div>
      ${!rel ? `<div class="linha quebra">${X.baterias.length ? `<button type="button" class="btn alt" id="btnPdfBat">${ICONE.baixar} Baixar PDF</button>` : ""}
        <button type="button" class="btn alt" id="btnAvaliadores">${ICONE.atletas} Definir avaliadores</button>
        <button type="button" class="btn alt" id="btnEspecial">${ICONE.mais} Criar bateria especial</button>
        <button type="button" class="btn" id="btnGerar">${ICONE.bateria} ${ui.gerar ? "Fechar" : "Gerar baterias"}</button></div>` : ""}</div>
    <div class="seg vista-bat" role="tablist">
      <button type="button" role="tab" data-vista="baterias" aria-selected="${!rel}">Baterias</button>
      <button type="button" role="tab" data-vista="relatorio" aria-selected="${rel}">Relatório</button>
    </div>`;

  if (rel) {
    el.innerHTML = topo + relatorioHTML(X);
    ligarVista(X, el);
    ligarRelatorio(X, el);
    return;
  }

  el.innerHTML = `${topo}
    ${ui.gerar ? geradorHTML(X, sem) : ""}
    <div id="batLista">${X.baterias.length ? X.baterias.map(b => cartaoBateria(X, b)).join("") : `<div class="vazio"><h3>Nenhuma bateria ainda</h3>
      <p>Cadastre os atletas e toque em <b>Gerar baterias</b> para dividir por graduação, avaliadores e atletas por grupo.</p></div>`}</div>
    ${graficoTemposHTML(X)}
    ${sem.length ? `<section class="cartao"><h2>Sem bateria (${sem.length})</h2>
      <p class="mut peq">Toque num atleta para colocá-lo num grupo.</p>
      <ul class="lista">${sem.map(a => linhaAtleta(X, a, null)).join("")}</ul></section>` : ""}
    ${X.baterias.some(b => b.status === "preparando") ? `<div class="linha" style="justify-content:flex-end">
      <button type="button" class="link perigo" id="apagarPrep">Apagar todas as baterias que não começaram</button></div>` : ""}`;

  ligarVista(X, el);

  $("#btnEspecial", el).onclick = () => bateriaEspecial(X);
  $("#btnAvaliadores", el).onclick = () => definirAvaliadores(X);

  const pdfBat = $("#btnPdfBat", el);

  if (pdfBat) {
    pdfBat.onclick = e => comBotao(e.currentTarget, () => pdfBaterias(X, X.baterias));
  }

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

      if (!await pedirSenha({ titulo: "Apagar baterias", texto: `Apagar ${prep.length} bateria(s) que ainda não começaram? Os atletas delas voltam para “Sem bateria”.<br><br>Para confirmar, digite a senha da sua conta.`, ok: "Apagar", email: X.perfil.email })) {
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

  ligarLinhas(X, el);
}

function ligarVista(X, el) {
  $$("[data-vista]", el).forEach(bt => {
    bt.onclick = () => {
      X.ui.bat.vista = bt.dataset.vista;
      X.render();
    };
  });
}

function cartaoBateria(X, b) {
  const atl = atletasDaBateria(b.id);
  const mesas = mesasAtivas(b.id);
  const grads = [...new Set(atl.map(a => a.graduacao || ""))].sort((a, c) => faixaIdx(c) - faixaIdx(a));
  const pr = progresso(X, atl, b);
  const fase = b.status === "preparando" ? `Notas: ${b.notas.map(c => COMP[c]).join(", ")}` : b.status === "finalizada" ? "Concluída" : `Rodada ${rodada(b)} de ${b.notas.length} · ${COMP[b.fase]}`;

  return `<a class="cartao bat-card ${b.status}" href="#/exame/${X.id}/baterias/${b.id}">
    <div class="linha"><b class="cresce bat-nome">${esc(b.nome)}</b>${cronHTML(b)}${statusHTML(b.status)}</div>
    <div class="meta"><span>${atl.length} atleta(s)</span><span>${mesas.length} avaliador(es)</span>${pr.faltas ? `<span>${pr.faltas} ausente(s)</span>` : ""}${fase ? `<b>${fase}</b>` : ""}</div>
    <div class="meta">${grads.map(g => faixaHTML(g)).join("")}</div>
    <div class="meta"><span>Avaliadores: ${esc(mesas.map(m => nomeMembro(m.examinador_id)).join(", ") || "—")}</span></div>
    ${b.status !== "preparando" ? progressoHTML(pr, b, b.status === "finalizada" ? null : b.fase) : ""}
  </a>`;
}

function gradsLivres(sem) {
  const mapa = new Map();

  sem.forEach(a => {
    const k = norm(a.graduacao);

    if (!mapa.has(k)) {
      mapa.set(k, { k, nome: a.graduacao || "Sem graduação", qtd: 0 });
    }

    mapa.get(k).qtd += 1;
  });

  return [...mapa.values()].sort((a, b) => faixaIdx(b.nome) - faixaIdx(a.nome) || cmpNome(a.nome, b.nome));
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
    <fieldset class="caixa"><legend>Notas avaliadas nesta bateria</legend>
      <div class="chips">${FASES.map(c => `<label class="chk"><input type="checkbox" data-k="ger:n:${c}" data-gnota="${c}" checked> ${COMP[c]}</label>`).join("")}</div>
      <p class="mut peq">Desmarque a nota que a bateria não faz. Ela não é lançada e não entra na média. A faixa branca nunca faz Kumitê: numa bateria só de faixa branca o Kumitê já sai desmarcado.</p>
    </fieldset>
    <label class="campo curto">Atletas por bateria (no máximo)
      <input type="number" min="1" max="999" inputmode="numeric" data-k="ger:total" id="gTotal" placeholder="ex.: 50"></label>
    <p class="mut peq" id="gResumo">Marque as graduações para ver quantos atletas entram.</p>
    <fieldset class="caixa"><legend>Avaliadores</legend>
      ${chipsAvaliadores(X, "ex", "ger:ex:")}
      <p class="mut peq">Os atletas da bateria são divididos igualmente entre os avaliadores (ex.: 50 atletas ÷ 10 avaliadores = grupos de 5). Os grupos giram entre os avaliadores: Kihon, Katá e Kumitê com avaliadores diferentes. Atletas da mesma graduação ficam juntos no mesmo grupo sempre que possível.</p>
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
  const notas = $$("[data-gnota]", el).filter(i => i.checked).map(i => i.dataset.gnota);

  if (!notas.length) {
    throw new Error("Marque pelo menos uma nota para a bateria.");
  }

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

  return { ex, grads, total, notas };
}

const dividir = (k, n) => Array.from({ length: n }, (_, i) => Math.floor(k / n) + (i < k % n ? 1 : 0));

function fatiar(lista, n) {
  let i = 0;

  return dividir(lista.length, n).map(t => lista.slice(i, i += t));
}

const planoBateria = (nome, notas, atletas, ex) => ({
  nome,
  notas,
  mesas: fatiar(atletas, Math.min(ex.length, atletas.length)).map((atl, m) => ({ examinador_id: ex[m], atletas: atl.map(a => a.id) }))
});

const proximaOrdem = X => X.baterias.reduce((m, b) => Math.max(m, b.ordem), 0) + 1;

function montarPlano(X, sem, { ex, grads, total, notas }) {
  const lista = sem.filter(a => grads.includes(norm(a.graduacao))).sort(cmpAtleta);
  const nomeGrads = [...new Set(lista.map(a => a.graduacao || "Sem graduação"))].join(", ");
  const nb = Math.ceil(lista.length / total);
  const n = proximaOrdem(X);

  return fatiar(lista, nb).map((parte, j) => planoBateria(`Bateria ${n + j} — ${nomeGrads}${nb > 1 ? ` (${j + 1}/${nb})` : ""}`, notas, parte, ex));
}

function previaHTML(X, plano) {
  const nome = id => X.atletas.find(a => a.id === id)?.nome || "?";
  const poucas = plano.filter(b => b.mesas.length < 3).length;

  return `<div class="previa">
    <h3>Prévia: ${plano.length} bateria(s)</h3>
    ${plano.length > 1 ? `<p class="mut peq">Os atletas escolhidos passam do limite por bateria, então foram divididos em ${plano.length} baterias equilibradas.</p>` : ""}
    ${poucas ? `<div class="aviso ouro">${poucas} bateria(s) ficaram com menos de 3 avaliadores: nelas o atleta repete avaliador em alguma fase.</div>` : ""}
    ${plano.map(b => {
      const qtd = b.mesas.reduce((s, m) => s + m.atletas.length, 0);
      const tam = [...new Set(b.mesas.map(m => m.atletas.length))].sort((x, y) => x - y);

      return `<div class="previa-bat"><b>${esc(b.nome)}</b>
        <div class="mut peq">${qtd} atletas ÷ ${b.mesas.length} avaliadores = grupos de ${tam.join(" ou ")} · Notas: ${b.notas.map(c => COMP[c]).join(" → ")}</div>
        <ul>${b.mesas.map((m, k) => `<li><b>Grupo ${k + 1}</b> (começa com o Avaliador ${k + 1} — ${esc(nomeMembro(m.examinador_id))}): ${m.atletas.map(id => esc(nome(id))).join(", ")}</li>`).join("")}</ul></div>`;
    }).join("")}
    <div class="linha"><button type="button" class="btn" id="gCriar">Criar ${plano.length} bateria(s)</button>
      <button type="button" class="btn alt" id="gDesc">Descartar prévia</button></div>
  </div>`;
}

function ligarGerador(X, el, sem) {
  const ui = X.ui.bat;

  ligarTodos(el);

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
      (ex ? ` · cerca de <b>${Math.ceil(porB / ex)}</b> atleta(s) por grupo com ${ex} avaliador(es).` : ".");
  };

  $$("[data-grad]", el).forEach(x => x.addEventListener("change", () => {
    const marc = $$("[data-grad]", el).filter(i => i.checked);
    const kum = $('[data-gnota="kumite"]', el);

    if (kum && marc.length) {
      kum.checked = !marc.every(i => semKumite(i.dataset.grad));
      kum.dataset.sujo = "1";
    }
  }));

  $$("[data-grad], [data-ex], [data-gnota], #gTotal", el).forEach(x => x.addEventListener("input", resumo));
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
    const { ex, notas } = lerGerador(el, false);
    const n = X.baterias.reduce((m, b) => Math.max(m, b.ordem), 0) + 1;
    const { error } = await sb.rpc("criar_baterias", { p_exame: X.id, p_plano: [{ nome: `Bateria ${n}`, notas, mesas: ex.map(id => ({ examinador_id: id, atletas: [] })) }] });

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

function renderBateria(X, el, b) {
  const mesas = mesasDaBateria(b.id);
  const ativas = mesasAtivas(b.id);
  const atl = atletasDaBateria(b.id).sort(cmpAtleta);
  const semGrupo = atl.filter(a => !a.mesa_id);
  const pr = progresso(X, atl, b);
  const fin = b.status === "finalizada";
  const prep = b.status === "preparando";
  const ativa = !prep && !fin;
  const i = b.notas.indexOf(b.fase);
  const prox = b.notas[i + 1];
  const ant = b.notas[i - 1];
  const pend = ativa ? pendentes(b) : [];
  const ultima = !prox;

  el.innerHTML = `<a class="link voltar-link" href="#/exame/${X.id}/baterias">${ICONE.voltar} Todas as baterias</a>
    <div class="cabeca"><div><h1>${esc(b.nome)} <button type="button" class="ic-btn" id="bRen" aria-label="Renomear bateria">${ICONE.editar}</button></h1>
      <div class="meta">${statusHTML(b.status)}<span>${atl.length} atleta(s)</span><span>${ativas.length} avaliador(es) ativo(s)</span>${pr.faltas ? `<span>${pr.faltas} ausente(s)</span>` : ""}</div></div>
      <div class="cron-grande">${cronHTML(b)}${cronFasesHTML(b)}<button type="button" class="btn alt peq" id="bPdf">${ICONE.baixar} Baixar PDF</button></div></div>

    <section class="cartao pilha controle">
      <div class="linha quebra">${botoesStatus(b)}</div>
      ${prep ? `<div><b>Notas desta bateria</b>
          <div class="chips" style="margin-top:8px">${FASES.map(c => `<label class="chk"><input type="checkbox" data-nota-bat="${c}" ${b.notas.includes(c) ? "checked" : ""}> ${COMP[c]}</label>`).join("")}</div>
          <p class="mut peq">Só as notas marcadas são lançadas e entram na média desta bateria. A faixa branca nunca faz Kumitê, mesmo que ele esteja marcado.</p></div>` : ""}
      <div class="rodadas">${b.notas.map((c, k) => `<div class="rodada ${fin ? "feita" : k < i ? "feita" : k === i && ativa ? "atual" : ""}">
          <small>Rodada ${k + 1}</small><b>${COMP[c]}</b></div>`).join(`<span class="seta">→</span>`)}</div>
      ${fin
        ? `<p class="mut">Bateria finalizada. As médias estão na aba <a href="#/exame/${X.id}/resultados">Resultados</a>. Para corrigir uma nota, toque no atleta (o resultado é recalculado na hora).</p>`
        : prep
          ? `<p class="mut peq">Ao iniciar, cada grupo faz <b>${COMP[b.notas[0]]}</b> com o seu avaliador.</p>`
          : `<p class="mut peq">Agora: cada avaliador lança só a nota de <b>${COMP[b.fase]}</b> do grupo que está com ele e depois <b>confirma</b>.</p>
            <div class="aviso ${pend.length ? "ouro" : "ok"}">${pend.length
              ? `Aguardando confirmação de ${COMP[b.fase]}: ${pend.map(m => `Avaliador ${m.numero} (${esc(nomeMembro(m.examinador_id))})`).join(", ")}.`
              : `${ICONE.check} Todos os avaliadores confirmaram ${COMP[b.fase]}.`}</div>
            <div class="linha quebra">
              ${prox ? `<button type="button" class="btn grande" id="bGirar" ${pend.length ? "disabled" : ""}>${ICONE.setas} Girar grupos → ${COMP[prox]}</button>` : ""}
              ${ultima ? `<button type="button" class="btn grande" data-st="finalizada" ${pend.length ? "disabled" : ""}>${ICONE.check} Finalizar bateria</button>` : ""}
              ${ant ? `<button type="button" class="link" id="bVoltar">← Voltar para ${COMP[ant]}</button>` : ""}
            </div>`}
      ${!prep ? progressoHTML(pr, b, fin ? null : b.fase) : ""}
    </section>

    ${ativas.length ? `<section class="cartao"><h2>Rodízio</h2>
      <p class="mut peq">Os grupos andam sempre para o próximo avaliador: ${ativas.map(m => m.numero).join(" → ")} → ${ativas[0].numero}.</p>
      <div class="rolagem"><table class="tab rodizio">
        <thead><tr><th>Grupo</th>${b.notas.map(c => `<th class="${ativa && c === b.fase ? "atual" : ""}">${COMP[c]}</th>`).join("")}</tr></thead>
        <tbody>${ativas.map(g => `<tr><td><b>Grupo ${g.numero}</b><div class="mut peq">${atletasDoGrupo(g.id).length} atleta(s)</div></td>
          ${b.notas.map(c => {
            const m = mesaNaFase(g.id, c);

            return `<td class="${ativa && c === b.fase ? "atual" : ""}">Avaliador ${m.numero}<div class="mut peq">${esc(nomeMembro(m.examinador_id))}</div></td>`;
          }).join("")}</tr>`).join("")}</tbody></table></div></section>` : ""}

    <div class="linha quebra"><h2 class="cresce">${ativa ? `Avaliadores agora — ${COMP[b.fase]}` : "Avaliadores"}</h2>
      ${!fin && ativas.length ? `<button type="button" class="btn alt peq" id="bAddAtl">${ICONE.mais} Adicionar ou mover atletas</button>` : ""}</div>
    ${!fin ? `<p class="mut peq">Para tirar um atleta desta bateria ou levá-lo para outra, toque no nome dele e escolha a bateria e o grupo.</p>` : ""}
    <div class="mesas">${mesas.map(m => mesaHTML(X, b, m, mesas)).join("") || `<p class="mut">Nenhum avaliador nesta bateria.</p>`}</div>
    ${semGrupo.length ? `<section class="cartao"><h2>Sem grupo (${semGrupo.length})</h2><ul class="lista">${semGrupo.map(a => linhaAtleta(X, a, b)).join("")}</ul></section>` : ""}
    ${prep ? `<div class="linha"><button type="button" class="btn alt" id="bMesa">${ICONE.mais} Adicionar avaliador</button></div>` : ""}`;

  ligarLinhas(X, el);

  $("#bRen", el).onclick = () => renomear(X, b);
  $("#bPdf", el).onclick = e => comBotao(e.currentTarget, () => pdfBaterias(X, [b]));

  const addAtl = $("#bAddAtl", el);

  if (addAtl) {
    addAtl.onclick = () => adicionarAtletas(X, b);
  }

  $$("[data-st]", el).forEach(bt => {
    bt.onclick = () => mudarStatus(X, b, bt.dataset.st, bt);
  });

  $$("[data-nota-bat]", el).forEach(c => {
    c.onchange = () => {
      const notas = FASES.filter(f => el.querySelector(`[data-nota-bat="${f}"]`).checked);

      if (!notas.length) {
        c.checked = true;
        return toast("Deixe pelo menos uma nota na bateria.", "erro");
      }

      comBotao(c, () => setar(X, "baterias", b.id, { notas, fase: notas[0] }));
    };
  });

  $$("[data-desativar]", el).forEach(bt => {
    bt.onclick = async () => {
      const m = mesaDe(bt.dataset.desativar);
      const n = atletasDoGrupo(m.id).length;
      const meio = b.status !== "preparando" ? "<br><br>Com a bateria em andamento, os grupos podem trocar de avaliador e algum atleta pode repetir avaliador." : "";

      if (!await confirmar(`Desativar o <b>Avaliador ${m.numero}</b> (${esc(nomeMembro(m.examinador_id))})? Ele sai do rodízio${n ? ` e os ${n} atleta(s) do Grupo ${m.numero} são divididos entre os outros avaliadores` : ""}.${meio}`, { titulo: "Desativar avaliador", ok: "Desativar", perigo: true })) {
        return;
      }

      await comBotao(bt, async () => {
        const { error } = await sb.rpc("desativar_mesa", { p_mesa: m.id });

        if (error) {
          throw error;
        }

        toast(`Avaliador ${m.numero} desativado.`);
        await atualizar(X);
      });
    };
  });

  $$("[data-reativar]", el).forEach(bt => {
    bt.onclick = () => comBotao(bt, async () => {
      const { error } = await sb.rpc("reativar_mesa", { p_mesa: bt.dataset.reativar });

      if (error) {
        throw error;
      }

      toast("Avaliador reativado. Ele volta ao rodízio com o grupo vazio; mova atletas para ele se quiser.");
      await atualizar(X);
    });
  });

  $$("[data-conf-mesa]", el).forEach(bt => {
    bt.onclick = async () => {
      const m = mesaDe(bt.dataset.confMesa);

      if (!await confirmar(`Confirmar as notas de ${COMP[b.fase]} pelo <b>Avaliador ${m.numero}</b> (${esc(nomeMembro(m.examinador_id))})? Use só se o avaliador não conseguir confirmar pelo celular.`, { titulo: "Confirmar pelo avaliador", ok: "Confirmar" })) {
        return;
      }

      await comBotao(bt, async () => {
        const { error } = await sb.rpc("confirmar_mesa", { p_mesa: m.id, p_fase: b.fase });

        if (error) {
          throw error;
        }

        await atualizar(X);
      });
    };
  });

  const girar = $("#bGirar", el);

  if (girar) {
    girar.onclick = () => comBotao(girar, async () => {
      await setar(X, "baterias", b.id, { fase: prox });
      toast(`Grupos giraram. Agora: ${COMP[prox]}.`);
    });
  }

  const voltar = $("#bVoltar", el);

  if (voltar) {
    voltar.onclick = async () => {
      if (!await confirmar(`Voltar todos os grupos para os avaliadores de <b>${COMP[ant]}</b>? As notas e confirmações já feitas continuam valendo.`, { titulo: "Voltar rodada", ok: "Voltar" })) {
        return;
      }

      await comBotao(voltar, () => setar(X, "baterias", b.id, { fase: ant }));
    };
  }

  $$("[data-mesa-ex]", el).forEach(sel => {
    sel.onchange = () => comBotao(sel, () => setar(X, "mesas", sel.dataset.mesaEx, { examinador_id: sel.value || null }));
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
      return bt("em_andamento", "Iniciar bateria", "verde", ICONE.play) + bt("apagar", `${ICONE.lixo} Apagar bateria`, "alt");
    case "em_andamento":
      return bt("pausada", "Pausar", "alt", ICONE.pausa) + bt("reiniciar", "Reiniciar bateria", "alt", ICONE.setas);
    case "pausada":
      return bt("em_andamento", "Retomar", "verde", ICONE.play) + bt("reiniciar", "Reiniciar bateria", "alt", ICONE.setas);
    default:
      return bt("em_andamento", "Reabrir bateria", "alt") + bt("reiniciar", "Reiniciar bateria", "alt", ICONE.setas) + bt("apagar", `${ICONE.lixo} Apagar bateria`, "alt");
  }
}

function mesaHTML(X, b, m, mesas) {
  const fin = b.status === "finalizada";

  if (m.ativa === false) {
    return `<section class="cartao mesa desativada">
      <div class="mesa-topo"><span class="mesa-num">Avaliador ${m.numero}</span><b class="cresce">${esc(nomeMembro(m.examinador_id))}</b><span class="chip">Desativado</span></div>
      <p class="mut peq">Fora do rodízio. Os atletas do grupo dele foram para os outros avaliadores.</p>
      ${!fin ? `<button type="button" class="link" data-reativar="${m.id}">Reativar avaliador</button>` : ""}
    </section>`;
  }

  const ativa = !fin && b.status !== "preparando";
  const g = grupoNaMesa(m.id, b.fase);
  const gNum = g ? g.numero : "";
  const atl = ativa ? atletasNaMesaAgora(m.id) : atletasDoGrupo(m.id);
  const eu = m.examinador_id === X.me;
  const precisa = ativa && atl.some(a => fazFase(a, b.fase));
  const conf = confirmado(m.id, b.fase);

  return `<section class="cartao mesa ${eu ? "minha" : ""}">
    <div class="mesa-topo">
      <span class="mesa-num">Avaliador ${m.numero}</span>
      ${!fin ? `<select data-mesa-ex="${m.id}" aria-label="Professor do avaliador ${m.numero}">
          <option value="">Sem avaliador</option>
          ${X.membros.map(p => `<option value="${p.user_id}" ${p.user_id === m.examinador_id ? "selected" : ""}>${esc(p.nome || p.email)}</option>`).join("")}
        </select>` : `<b class="cresce">${esc(nomeMembro(m.examinador_id))}${eu ? " (você)" : ""}</b>`}
      ${b.status === "preparando" && !atletasDoGrupo(m.id).length ? `<button type="button" class="ic-btn perigo" data-rm-mesa="${m.id}" aria-label="Remover avaliador ${m.numero}">${ICONE.lixo}</button>` : ""}
    </div>
    ${ativa ? `<div class="linha quebra mesa-status"><span class="mut peq cresce">Agora: <b>Grupo ${gNum}</b> fazendo <b>${COMP[b.fase]}</b></span>
        ${precisa ? (conf ? `<span class="chip verde">${ICONE.check} Confirmado</span>` : `<span class="chip ouro">Aguardando confirmação</span>`) : ""}</div>
        ${precisa && !conf ? `<button type="button" class="link" data-conf-mesa="${m.id}">Confirmar pelo avaliador</button>` : ""}`
      : `<p class="mut peq">Grupo ${m.numero}${fin ? " (começou aqui)" : ""}</p>`}
    ${atl.length ? `<ul class="lista">${atl.map(a => linhaAtleta(X, a, b)).join("")}</ul>` : `<p class="mut vazio-mini">Nenhum atleta neste grupo.</p>`}
    ${!fin && mesas.filter(x => x.ativa !== false).length > 1 ? `<button type="button" class="link perigo" data-desativar="${m.id}">Desativar avaliador</button>` : ""}
  </section>`;
}

function linhaAtleta(X, a, b) {
  const n = X.notas[a.id] || {};
  const r = X.resultados[a.id];
  const fin = b && b.status === "finalizada";
  const conteudo = `<div class="cresce"><b>${esc(a.nome)}</b>${a.pcd ? ` <span class="chip azul" title="${esc(a.pcd_obs || "Pessoa com deficiência")}">PCD</span>` : ""}${a.faltou ? ' <span class="chip verm">Ausente</span>' : ""}
      <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></div></div>
    ${b ? `<div class="notas-mini">${b.notas.map(c => `<span title="${COMP[c]}" class="${!fin && b.fase === c ? "atual" : ""}"><small>${COMP[c].slice(0, 2)}</small>${c === "kumite" && semKumite(a.graduacao) ? "×" : n[c] != null ? fmtNota(n[c]) : "—"}</span>`).join("")}
      ${fin && r ? `<span class="res ${r.situacao}" title="Média"><small>Méd</small>${r.media != null ? fmtMedia(r.media, X.ex) : "—"}</span>` : ""}</div>` : ""}`;

  return X.mestre
    ? `<li><button type="button" class="item item-btn" data-atl="${a.id}">${conteudo}</button></li>`
    : `<li class="item">${conteudo}</li>`;
}

function ligarLinhas(X, el) {
  $$("[data-atl]", el).forEach(bt => {
    bt.onclick = () => editarAtleta(X, bt.dataset.atl);
  });
}

const padrao = X => (X.ex.avaliadores || []).filter(id => X.membros.some(m => m.user_id === id));

function chipsAvaliadores(X, attr, chave = "") {
  const pad = padrao(X);
  const nome = m => esc(m.nome || m.email);
  const chip = (m, marcado, rotulo) => `<label class="chk"><input type="checkbox" ${chave ? `data-k="${chave}${m.user_id}"` : ""} data-${attr}="${m.user_id}" ${marcado ? "checked" : ""}> ${rotulo}</label>`;

  const todos = `<div class="linha peq-gap"><button type="button" class="link" data-todos="${attr}" data-v="1">Marcar todos</button><span class="mut">·</span><button type="button" class="link" data-todos="${attr}" data-v="0">Desmarcar todos</button></div>`;

  if (!pad.length) {
    return `${todos}<div class="chips">${X.membros.map(m => chip(m, true, nome(m))).join("")}</div>`;
  }

  const fora = X.membros.filter(m => !pad.includes(m.user_id));

  return `${todos}<div class="chips">${pad.map((id, i) => chip(X.membros.find(m => m.user_id === id), true, `<b class="num-av">${i + 1}</b> ${nome(X.membros.find(m => m.user_id === id))}`)).join("")}${fora.map(m => chip(m, false, nome(m))).join("")}</div>
    <p class="mut peq">Já marcados conforme os <b>avaliadores padrão</b>: o número é a posição de cada um (Avaliador 1, 2, 3…).</p>`;
}

function ligarTodos(root) {
  $$("[data-todos]", root).forEach(bt => {
    bt.onclick = () => {
      $$(`[data-${bt.dataset.todos}]`, root).filter(i => i.type === "checkbox").forEach(i => {
        if (i.checked !== (bt.dataset.v === "1")) {
          i.checked = bt.dataset.v === "1";
          i.dispatchEvent(new Event("input", { bubbles: true }));
          i.dispatchEvent(new Event("change", { bubbles: true }));
        }
      });
    };
  });
}

function adicionarAtletas(X, b) {
  const grupos = mesasAtivas(b.id);
  const fora = X.atletas.filter(a => a.bateria_id !== b.id && (!a.bateria_id || bateriaDe(a.bateria_id)?.status !== "finalizada"));
  const sem = fora.filter(a => !a.bateria_id).sort(cmpAtleta);
  const outras = X.baterias.filter(o => o.id !== b.id && o.status !== "finalizada")
    .map(o => ({ o, atl: fora.filter(a => a.bateria_id === o.id).sort(cmpAtleta) })).filter(x => x.atl.length);

  if (!fora.length) {
    toast("Não há atletas para adicionar: todos já estão nesta bateria ou em baterias finalizadas.", "erro");
    return;
  }

  const item = a => `<li class="item" data-busca="${esc(norm([a.nome, a.graduacao, a.professor_nome].join(" ")))}">
    <label class="esp-atl"><input type="checkbox" data-mover="${a.id}">
      <span class="cresce"><b>${esc(a.nome)}</b>${a.pcd ? ' <span class="chip azul">PCD</span>' : ""}
        <span class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></span></span></label></li>`;

  modal({
    titulo: `Adicionar atletas — ${b.nome}`,
    largo: true,
    corpo: `<div class="pilha">
      <p class="mut peq">Marque os atletas que vão entrar nesta bateria. Quem já está em outra bateria sai de lá e vem para cá, levando as notas que já tiver.</p>
      <div class="linha quebra"><input type="search" id="mBusca" class="cresce" placeholder="Buscar por nome, faixa ou professor" aria-label="Buscar atleta">
        <b id="mConta" class="mut">0 selecionado(s)</b></div>
      <div class="esp-lista">
        ${sem.length ? `<h3 class="rel-grupo">Sem bateria</h3><ul class="lista">${sem.map(item).join("")}</ul>` : ""}
        ${outras.map(x => `<h3 class="rel-grupo">Em ${esc(x.o.nome)}</h3><ul class="lista">${x.atl.map(item).join("")}</ul>`).join("")}
      </div>
      <label class="campo">Colocar no grupo
        <select id="mGrupo">
          <option value="">Distribuir nos grupos com menos atletas</option>
          ${grupos.map(g => `<option value="${g.id}">Grupo ${g.numero} — Avaliador ${g.numero} (${esc(nomeMembro(g.examinador_id))}) · ${atletasDoGrupo(g.id).length} atleta(s)</option>`).join("")}
        </select></label>
      ${b.status !== "preparando" ? `<p class="mut peq">A bateria já começou: o atleta passa a girar junto com o grupo escolhido.</p>` : ""}
    </div>`,
    acoes: [
      { texto: "Cancelar", classe: "alt" },
      {
        texto: "Adicionar",
        onClick: async d => {
          const sel = fora.filter(a => $(`[data-mover="${a.id}"]`, d).checked).sort(cmpAtleta);

          if (!sel.length) {
            toast("Selecione pelo menos um atleta.", "erro");
            return false;
          }

          const alvo = $("#mGrupo", d).value;
          const qtd = new Map(grupos.map(g => [g.id, atletasDoGrupo(g.id).length]));
          const ordem = new Map(grupos.map(g => [g.id, atletasDoGrupo(g.id).reduce((m, x) => Math.max(m, x.ordem || 0), 0)]));

          for (const a of sel) {
            const g = alvo || [...qtd.entries()].sort((x, y) => x[1] - y[1])[0][0];

            qtd.set(g, qtd.get(g) + 1);
            ordem.set(g, ordem.get(g) + 1);

            const { error } = await sb.from("atletas").update({ mesa_id: g, ordem: ordem.get(g) }).eq("id", a.id);

            if (error) {
              throw error;
            }
          }

          toast(`${sel.length} atleta(s) adicionado(s) à ${b.nome}.`);
          await atualizar(X);
        }
      }
    ],
    aoAbrir: d => {
      const conta = () => {
        $("#mConta", d).textContent = `${$$("[data-mover]", d).filter(i => i.checked).length} selecionado(s)`;
      };

      $$("[data-mover]", d).forEach(i => i.addEventListener("change", conta));
      $("#mBusca", d).oninput = e => {
        const t = norm(e.target.value);

        $$(".esp-lista li", d).forEach(li => {
          li.hidden = !!t && !li.dataset.busca.includes(t);
        });
      };
    }
  });
}

function definirAvaliadores(X) {
  const pad = padrao(X);
  const n = X.membros.length;

  modal({
    titulo: "Definir avaliadores",
    corpo: `<div class="pilha">
      <p class="mut peq">Escolha quem avalia neste exame e em qual posição cada um fica. Toda bateria nova já vem com esses avaliadores, nessa ordem: o Avaliador 1 recebe o Grupo 1, o Avaliador 2 recebe o Grupo 2 e assim por diante. Ainda dá para mudar em cada bateria.</p>
      <ul class="lista def-av">${X.membros.map(m => {
        const pos = pad.indexOf(m.user_id) + 1;

        return `<li class="item"><b class="cresce">${esc(m.nome || m.email)}</b>
          <select data-pos="${m.user_id}" aria-label="Posição de ${esc(m.nome || m.email)}">
            <option value="">Não avalia</option>
            ${Array.from({ length: n }, (_, i) => `<option value="${i + 1}" ${pos === i + 1 ? "selected" : ""}>Avaliador ${i + 1}</option>`).join("")}
          </select></li>`;
      }).join("")}</ul>
    </div>`,
    acoes: [
      { texto: "Cancelar", classe: "alt" },
      {
        texto: "Salvar",
        onClick: async d => {
          const escolhas = $$("[data-pos]", d).filter(s => s.value).map(s => ({ id: s.dataset.pos, pos: Number(s.value) }));
          const repetida = escolhas.find((e, i) => escolhas.findIndex(o => o.pos === e.pos) !== i);

          if (repetida) {
            toast(`Dois professores estão como Avaliador ${repetida.pos}. Cada posição só pode ter um.`, "erro");
            return false;
          }

          const lista = escolhas.sort((a, b) => a.pos - b.pos).map(e => e.id);
          const { error } = await sb.from("exames").update({ avaliadores: lista }).eq("id", X.id);

          if (error) {
            throw error;
          }

          X.ex.avaliadores = lista;
          toast(lista.length ? `Avaliadores padrão salvos (${lista.length}).` : "Avaliadores padrão removidos: as baterias voltam a vir com todos os professores.");
          await atualizar(X);
        }
      }
    ]
  });
}

function bateriaEspecial(X) {
  const livres = X.atletas.filter(a => !a.bateria_id).sort(cmpAtleta);
  const n = proximaOrdem(X);

  if (!livres.length) {
    toast("Todos os atletas já estão em baterias. Para montar uma bateria especial, tire os atletas da bateria em que estão.", "erro");
    return;
  }

  modal({
    titulo: "Criar bateria especial",
    largo: true,
    corpo: `<div class="pilha">
      <p class="mut peq">Escolha os atletas que vão formar uma bateria só deles, de qualquer graduação. Aparecem aqui os atletas que ainda não estão em nenhuma bateria.</p>
      <label class="campo">Nome da bateria<input id="eNome" maxlength="120" value="Bateria ${n} — Especial"></label>
      <div class="linha quebra"><input type="search" id="eBusca" class="cresce" placeholder="Buscar por nome, faixa ou professor" aria-label="Buscar atleta">
        <b id="eConta" class="mut">0 selecionado(s)</b></div>
      <ul class="lista esp-lista">${livres.map(a => `<li class="item" data-busca="${esc(norm([a.nome, a.graduacao, a.professor_nome, a.pcd ? "pcd" : ""].join(" ")))}">
        <label class="esp-atl"><input type="checkbox" data-esp="${a.id}">
          <span class="cresce"><b>${esc(a.nome)}</b>${a.pcd ? ' <span class="chip azul">PCD</span>' : ""}
            <span class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></span></span></label></li>`).join("")}</ul>
      <fieldset class="caixa"><legend>Notas avaliadas</legend>
        <div class="chips">${FASES.map(c => `<label class="chk"><input type="checkbox" data-enota="${c}" checked> ${COMP[c]}</label>`).join("")}</div>
        <p class="mut peq">A faixa branca nunca faz Kumitê, mesmo que ele esteja marcado.</p></fieldset>
      <fieldset class="caixa"><legend>Avaliadores</legend>
        ${chipsAvaliadores(X, "eex")}
        <p class="mut peq">Os atletas escolhidos são divididos igualmente entre os avaliadores marcados.</p></fieldset>
    </div>`,
    acoes: [
      { texto: "Cancelar", classe: "alt" },
      {
        texto: "Criar bateria",
        onClick: async d => {
          const sel = livres.filter(a => $(`[data-esp="${a.id}"]`, d).checked);
          const notas = $$("[data-enota]", d).filter(i => i.checked).map(i => i.dataset.enota);
          const ex = $$("[data-eex]", d).filter(i => i.checked).map(i => i.dataset.eex);
          const nome = $("#eNome", d).value.trim() || `Bateria ${n} — Especial`;

          if (!sel.length) {
            toast("Selecione pelo menos um atleta.", "erro");
            return false;
          }

          if (!notas.length) {
            toast("Marque pelo menos uma nota.", "erro");
            return false;
          }

          if (!ex.length) {
            toast("Marque pelo menos um avaliador.", "erro");
            return false;
          }

          const { error } = await sb.rpc("criar_baterias", { p_exame: X.id, p_plano: [planoBateria(nome, notas, sel, ex)] });

          if (error) {
            throw error;
          }

          toast(`${nome} criada com ${sel.length} atleta(s).`);
          await atualizar(X);
        }
      }
    ],
    aoAbrir: d => {
      ligarTodos(d);
      const conta = () => {
        $("#eConta", d).textContent = `${$$("[data-esp]", d).filter(i => i.checked).length} selecionado(s)`;
      };

      $$("[data-esp]", d).forEach(i => i.addEventListener("change", conta));
      $("#eBusca", d).oninput = e => {
        const t = norm(e.target.value);

        $$(".esp-lista li", d).forEach(li => {
          li.hidden = !!t && !li.dataset.busca.includes(t);
        });
      };
    }
  });
}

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
    const aviso = b.status === "finalizada" ? " As notas continuam salvas, mas os resultados desta bateria somem." : "";

    if (!await pedirSenha({ titulo: "Apagar bateria", texto: `Apagar <b>${esc(b.nome)}</b>? Os atletas dela voltam para “Sem bateria”.${aviso}<br><br>Para confirmar, digite a senha da sua conta.`, ok: "Apagar", email: X.perfil.email })) {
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

  if (st === "reiniciar") {
    if (!await pedirSenha({
      titulo: "Reiniciar bateria",
      texto: `Reiniciar <b>${esc(b.nome)}</b> do zero? Isso apaga as notas de ${b.notas.map(c => COMP[c]).join(", ")}, as confirmações, as faltas, os resultados e o cronômetro, e volta a bateria para “aguardando início”.<br><br>Os atletas continuam nos mesmos grupos e a nota teórica não muda.<br><br>Para confirmar, digite a senha da sua conta.`,
      ok: "Reiniciar",
      email: X.perfil.email
    })) {
      return;
    }

    return comBotao(bt, async () => {
      const { error } = await sb.rpc("reiniciar_bateria", { p_bateria: b.id });

      if (error) {
        throw error;
      }

      toast(`${b.nome} reiniciada. Toque em Iniciar quando estiver pronto.`);
      await atualizar(X);
    });
  }

  if (st === "em_andamento" && b.status === "preparando") {
    const semEx = mesas.filter(m => !m.examinador_id).length;

    if (!atl.length) {
      return toast("Esta bateria não tem atletas.", "erro");
    }

    if (semEx && !await confirmar(`${semEx} avaliador(es) estão sem professor escolhido. Iniciar mesmo assim?`, { titulo: "Iniciar bateria", ok: "Iniciar" })) {
      return;
    }
  }

  if (st === "finalizada") {
    const comps = X.ex.componentes.filter(c => c === "teorica" || b.notas.includes(c));
    const incompletos = atl.filter(a => !a.faltou && comps.some(c => (c === "teorica" ? a.nota_teorica : fazFase(a, c) ? X.notas[a.id]?.[c] : 0) == null));
    const msg = incompletos.length
      ? `<b>${incompletos.length}</b> atleta(s) estão com notas faltando (${incompletos.slice(0, 5).map(a => esc(a.nome)).join(", ")}${incompletos.length > 5 ? "…" : ""}). Eles ficam como <b>incompletos</b> até você lançar a nota que falta.<br><br>Finalizar e calcular as médias agora?`
      : "Finalizar a bateria e calcular as médias? Os avaliadores não poderão mais lançar notas.";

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

function editarAtleta(X, id) {
  const a = X.atletas.find(x => x.id === id);

  if (!a) {
    return;
  }

  const n = X.notas[a.id] || {};
  const destinos = X.baterias.filter(b => b.status !== "finalizada" || b.id === a.bateria_id);
  const b = bateriaDe(a.bateria_id);
  const notasDo = (b ? b.notas : FASES).filter(c => !(c === "kumite" && semKumite(a.graduacao)));

  modal({
    titulo: a.nome,
    corpo: `<div class="pilha">
      <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span><span>Teórica: ${a.nota_teorica != null ? fmtNota(a.nota_teorica) : "—"}</span></div>
      <label class="campo">Bateria e grupo
        <select id="eGrupo">
          <option value="">Sem bateria</option>
          ${destinos.map(d => {
            const ms = mesasAtivas(d.id);

            return `<optgroup label="${esc(d.nome)}">${ms.map((g, k) => {
              const agora = d.status === "preparando" ? g : mesaNaFase(g.id, d.fase);

              return `<option value="${g.id}" ${g.id === a.mesa_id ? "selected" : ""}>Grupo ${g.numero} — ${d.status === "preparando" ? "começa com o" : `agora com o`} Avaliador ${agora.numero} (${esc(nomeMembro(agora.examinador_id))})</option>`;
            }).join("")}</optgroup>`;
          }).join("")}
        </select></label>
      ${b && b.status !== "preparando" && b.status !== "finalizada" ? `<p class="mut peq">Ao trocar de grupo, o atleta passa a girar junto com o novo grupo.</p>` : ""}
      <label class="chk"><input type="checkbox" id="eFalta" ${a.faltou ? "checked" : ""}> Ausente</label>
      <fieldset class="caixa"><legend>Notas (como mestre você pode corrigir a qualquer momento)</legend>
        <div class="grade3">${notasDo.map(c => `<label class="campo">${COMP[c]}<input class="nota-in peq so-nota" inputmode="decimal" data-nota="${c}" value="${fmtNota(n[c])}" placeholder="—">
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

          for (const c of notasDo) {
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
            const num = g ? g.numero : 0;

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
