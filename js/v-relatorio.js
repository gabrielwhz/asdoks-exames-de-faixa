import { sb, $, $$, esc, norm, toast, erroTexto, faixaHTML, cmpAtleta, ICONE, comBotao, fmtData } from "./lib.js";
import { mesasAtivas, atletasDaBateria, atletasDoGrupo, nomeMembro, statusHTML, ordenarPorAtletas } from "./exame.js";
import { baixarPDF, imprimir } from "./pdf.js";

const PRESENCA = { presente: "Presente", ausente: "Ausente", pendente: "" };

const presencaDe = a => a.presenca || (a.faltou ? "ausente" : "pendente");

function blocos(X) {
  const lista = X.baterias.map(b => {
    const grupos = ordenarPorAtletas(mesasAtivas(b.id), m => X.atletas.findIndex(a => a.mesa_id === m.id), (a, c) => a.numero - c.numero).map(m => ({
      titulo: `Grupo ${m.numero} · Avaliador: ${nomeMembro(m.examinador_id)}`,
      atletas: atletasDoGrupo(m.id)
    }));
    const soltos = atletasDaBateria(b.id).filter(a => !grupos.some(g => g.atletas.includes(a)));

    if (soltos.length) {
      grupos.push({ titulo: "Sem grupo", atletas: soltos.sort(cmpAtleta) });
    }

    return { b, grupos, atletas: grupos.flatMap(g => g.atletas) };
  });
  const sem = X.atletas.filter(a => !a.bateria_id).sort(cmpAtleta);

  if (sem.length) {
    lista.push({ b: null, grupos: [{ titulo: "", atletas: sem }], atletas: sem });
  }

  return lista;
}

function contar(atletas) {
  const c = { presente: 0, ausente: 0, pendente: 0 };

  atletas.forEach(a => {
    c[presencaDe(a)] += 1;
  });

  return c;
}

const contagemHTML = c => `<span class="chip verde">${c.presente} presente(s)</span><span class="chip verm">${c.ausente} ausente(s)</span>${c.pendente ? `<span class="chip">${c.pendente} a confirmar</span>` : ""}`;

function linhaHTML(a, travada) {
  const p = presencaDe(a);

  return `<li class="item pres-linha ${p}" data-busca="${esc(norm([a.nome, a.graduacao, a.professor_nome].join(" ")))}">
    <div class="cresce"><b>${esc(a.nome)}</b>${a.pcd ? ` <span class="chip azul" title="${esc(a.pcd_obs || "Pessoa com deficiência")}">PCD</span>` : ""}
      <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : ""}</span><span>Prof. ${esc(a.professor_nome || "—")}</span></div></div>
    <div class="seg peq presenca" role="group" aria-label="Presença de ${esc(a.nome)}">
      <button type="button" class="p-sim" data-pres="${a.id}" data-v="presente" aria-pressed="${p === "presente"}" ${travada ? "disabled" : ""}>Presente</button>
      <button type="button" class="p-nao" data-pres="${a.id}" data-v="ausente" aria-pressed="${p === "ausente"}" ${travada ? "disabled" : ""}>Ausente</button>
    </div>
  </li>`;
}

export function relatorioHTML(X) {
  const ui = X.ui.rel || (X.ui.rel = { busca: "" });
  const bl = blocos(X);
  const geral = contar(X.atletas);

  if (!X.atletas.length) {
    return `<div class="vazio"><h3>Nenhum atleta cadastrado</h3><p>Os atletas aparecem aqui, divididos por bateria, assim que forem cadastrados.</p></div>`;
  }

  return `<section class="cartao pilha">
      <div class="linha quebra"><h2 class="cresce">Relatório de atletas</h2>
        <button type="button" class="btn alt peq" id="relImprimir">${ICONE.ficha} Imprimir</button>
        <button type="button" class="btn alt peq" id="relPdf">${ICONE.baixar} Baixar PDF</button></div>
      <p class="mut peq">Todos os atletas que vão participar, divididos por bateria e grupo, do mais graduado para o menos graduado. Marque <b>Presente</b> ou <b>Ausente</b>: o atleta ausente fica como falta e não precisa de nota.</p>
      <div class="meta">${contagemHTML(geral)}<span>${X.atletas.length} atleta(s) no total</span></div>
      <input type="search" id="relBusca" data-k="rel:busca" placeholder="Buscar por nome, faixa ou professor" value="${esc(ui.busca)}" aria-label="Buscar atleta no relatório">
    </section>
    ${bl.map(({ b, grupos, atletas }) => {
      const travada = b && b.status === "finalizada";

      return `<section class="cartao rel-bat">
        <div class="linha quebra"><h2 class="cresce">${b ? esc(b.nome) : "Sem bateria"}</h2>${b ? statusHTML(b.status) : ""}</div>
        <div class="meta">${contagemHTML(contar(atletas))}</div>
        ${travada ? `<p class="mut peq">Bateria finalizada: a presença não pode mais ser alterada.</p>` : ""}
        ${grupos.map(g => `${g.titulo ? `<h3 class="rel-grupo">${esc(g.titulo)}</h3>` : ""}
          ${g.atletas.length ? `<ul class="lista">${g.atletas.map(a => linhaHTML(a, travada)).join("")}</ul>` : `<p class="mut vazio-mini">Nenhum atleta neste grupo.</p>`}`).join("")}
      </section>`;
    }).join("")}`;
}

function filtrar(el, termo) {
  const t = norm(termo);

  $$(".pres-linha", el).forEach(li => {
    li.hidden = !!t && !li.dataset.busca.includes(t);
  });
}

export function ligarRelatorio(X, el) {
  const ui = X.ui.rel || (X.ui.rel = { busca: "" });
  const busca = $("#relBusca", el);

  if (!busca) {
    return;
  }

  busca.oninput = () => {
    ui.busca = busca.value;
    filtrar(el, ui.busca);
  };
  filtrar(el, ui.busca);

  $("#relPdf", el).onclick = e => comBotao(e.currentTarget, () => baixarPDF(dadosRelatorio(X)));
  $("#relImprimir", el).onclick = e => comBotao(e.currentTarget, () => imprimir(dadosRelatorio(X)));

  $$("[data-pres]", el).forEach(bt => {
    bt.onclick = async () => {
      const a = X.atletas.find(x => x.id === bt.dataset.pres);

      if (!a) {
        return;
      }

      const antes = { presenca: a.presenca, faltou: a.faltou };
      const v = presencaDe(a) === bt.dataset.v ? "pendente" : bt.dataset.v;

      a.presenca = v;
      a.faltou = v === "ausente";
      X.render();

      const { error } = await sb.rpc("marcar_presenca", { p_atleta: a.id, p_presenca: v });

      if (error) {
        Object.assign(a, antes);
        X.render();
        toast(erroTexto(error), "erro");
        return;
      }

      X.avisar();
    };
  });
}

function dadosRelatorio(X) {
  const geral = contar(X.atletas);
  const secoes = [];

  blocos(X).forEach(({ b, grupos }) => {
    grupos.forEach(g => {
      if (!g.atletas.length) {
        return;
      }

      secoes.push({
        titulo: [b ? b.nome : "Sem bateria", g.titulo].filter(Boolean).join(" - "),
        colunas: ["#", "Nome", "Idade", "Faixa", "Professor", "Presença"],
        linhas: g.atletas.map((a, i) => [String(i + 1), a.nome, a.idade != null ? String(a.idade) : "", a.graduacao || "", a.professor_nome || "", PRESENCA[presencaDe(a)]])
      });
    });
  });

  return {
    titulo: "Relatório de atletas",
    subtitulo: [X.ex.nome, X.ex.data ? fmtData(X.ex.data) : "", X.ex.local || ""].filter(Boolean).join(" - "),
    resumo: `${X.atletas.length} atleta(s): ${geral.presente} presente(s), ${geral.ausente} ausente(s)${geral.pendente ? `, ${geral.pendente} a confirmar` : ""}.`,
    secoes,
    arquivo: `Relatorio ${X.ex.nome}`
  };
}
