import { $, esc, norm, cmpNome, cmpAtleta, faixaHTML, fmtNota, fmtMedia, COMP, regraTexto, ICONE, fmtData, comBotao, toast, semKumite } from "./lib.js";
import { atletasDaBateria, nomeMembro, mesaDe, cronHTML, cronFasesHTML } from "./exame.js";
import { baixarPDF } from "./pdf.js";
import { baixarFichas } from "./fichas-pdf.js";
import { graficoTemposHTML } from "./grafico-tempos.js";

const SIT = {
  aprovado: { t: "Aprovado", c: "verde" },
  reprovado: { t: "Reprovado", c: "verm" },
  faltou: { t: "Ausente", c: "" },
  incompleto: { t: "Notas faltando", c: "ouro" }
};

const compsDa = (X, b) => X.ex.componentes.filter(c => c === "teorica" || b.notas.includes(c));
const colunasDa = b => [...b.notas, "teorica"];
const naoFaz = (a, c) => c === "kumite" && semKumite(a.graduacao);
const avisoBranca = (b, linhas) => b.notas.includes("kumite") && linhas.some(a => semKumite(a.graduacao));

function linhasFiltradas(X, b) {
  const ui = X.ui.res;
  const q = norm(ui.busca);

  return atletasDaBateria(b.id)
    .filter(a => (!ui.prof || a.professor_nome === ui.prof) && (!q || norm(a.nome).includes(q)))
    .sort(cmpAtleta);
}

export function render(X, el) {
  const ui = X.ui.res || (X.ui.res = { prof: "", busca: "" });
  const fin = X.baterias.filter(b => b.status === "finalizada");
  const pend = X.baterias.filter(b => b.status !== "finalizada");
  const todos = Object.values(X.resultados);
  const conta = s => todos.filter(r => r.situacao === s).length;
  const profs = [...new Set(X.atletas.map(a => a.professor_nome || ""))].filter(Boolean).sort(cmpNome);

  el.innerHTML = `<div class="cabeca"><div><h1>Resultados</h1><p class="mut">${esc(regraTexto(X.ex))}</p></div>
      <div class="linha quebra">
        ${fin.length ? `<button type="button" class="btn alt" id="rPdf">${ICONE.baixar} Baixar PDF</button>` : ""}
        ${fin.length ? `<button type="button" class="btn" id="rFichas" ${pend.length ? "disabled" : ""}>${ICONE.ficha} Baixar fichas preenchidas</button>` : ""}
      </div></div>
    ${fin.length && pend.length ? `<p class="mut peq">As fichas preenchidas ficam disponíveis quando todas as baterias forem finalizadas.</p>` : ""}
    <div class="placar">
      <div class="cartao num-card verde"><b>${conta("aprovado")}</b><span>Aprovados</span></div>
      <div class="cartao num-card verm"><b>${conta("reprovado")}</b><span>Reprovados</span></div>
      <div class="cartao num-card"><b>${conta("faltou")}</b><span>Ausentes</span></div>
      <div class="cartao num-card ouro"><b>${conta("incompleto")}</b><span>Notas faltando</span></div>
    </div>
    ${pend.length ? `<p class="mut">Aguardando finalizar: ${pend.map(b => esc(b.nome)).join(", ")}.</p>` : ""}
    ${graficoTemposHTML(X)}
    ${fin.length ? `<div class="linha quebra filtros">
        <input type="search" id="rBusca" class="cresce" placeholder="Buscar atleta" value="${esc(ui.busca)}" aria-label="Buscar atleta">
        <select id="rProf" aria-label="Filtrar por professor"><option value="">Todos os professores</option>
          ${profs.map(p => `<option ${p === ui.prof ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>
      </div><div id="rTabelas"></div>`
    : `<div class="vazio"><h3>Nenhum resultado ainda</h3><p>As médias são calculadas quando o professor mestre finaliza cada bateria.</p></div>`}`;

  if (!fin.length) {
    return;
  }

  const pintar = () => {
    $("#rTabelas", el).innerHTML = fin.map(b => {
      const linhas = linhasFiltradas(X, b);
      const cols = colunasDa(b);
      const comps = compsDa(X, b);

      if (!linhas.length) {
        return "";
      }

      return `<section class="cartao tabela-res"><div class="linha quebra"><h2 class="cresce">${esc(b.nome)}</h2>${cronHTML(b)}</div>
        ${cronFasesHTML(b)}
        <p class="mut peq">Média = (${comps.map(c => COMP[c]).join(" + ")}) ÷ ${comps.length}${avisoBranca(b, linhas) ? ". Faixa branca não faz Kumitê: a média dela não conta essa nota." : ""}</p>
        <div class="rolagem"><table class="tab">
          <thead><tr><th>Atleta</th><th>Professor</th>${cols.map(c => `<th class="n ${comps.includes(c) ? "" : "fora"}">${COMP[c]}</th>`).join("")}<th class="n">Média</th><th>Situação</th></tr></thead>
          <tbody>${linhas.map(a => {
            const r = X.resultados[a.id];
            const s = SIT[r?.situacao] || { t: "—", c: "" };

            return `<tr><td><b>${esc(a.nome)}</b><div class="meta">${faixaHTML(a.graduacao)}</div></td>
              <td>${esc(a.professor_nome || "—")}</td>
              ${cols.map(c => naoFaz(a, c) ? `<td class="n fora" title="Faixa branca não faz Kumitê">×</td>` : `<td class="n ${comps.includes(c) ? "" : "fora"}">${r && r[c] != null ? fmtNota(r[c]) : "—"}</td>`).join("")}
              <td class="n"><b>${r && r.media != null ? fmtMedia(r.media, X.ex) : "—"}</b></td>
              <td><span class="chip ${s.c}">${s.t}</span></td></tr>`;
          }).join("")}</tbody></table></div></section>`;
    }).join("") || `<p class="mut vazio-mini">Nenhum atleta encontrado.</p>`;
  };

  $("#rBusca", el).addEventListener("input", e => {
    ui.busca = e.target.value;
    pintar();
  });

  $("#rProf", el).onchange = e => {
    ui.prof = e.target.value;
    pintar();
  };

  $("#rPdf", el).onclick = e => comBotao(e.currentTarget, () => pdfResultados(X, fin));

  const bf = $("#rFichas", el);

  if (bf) {
    bf.onclick = () => comBotao(bf, () => pdfFichas(X, fin));
  }

  pintar();
}

function pdfResultados(X, fin) {
  const ui = X.ui.res;
  const secoes = fin.map(b => {
    const cols = colunasDa(b);
    const comps = compsDa(X, b);
    const linhas = linhasFiltradas(X, b).map(a => {
      const r = X.resultados[a.id];

      return [a.nome, a.graduacao || "-", a.professor_nome || "-",
        ...cols.map(c => naoFaz(a, c) ? "x" : r && r[c] != null ? fmtNota(r[c]) : "-"),
        r && r.media != null ? fmtMedia(r.media, X.ex) : "-",
        (SIT[r?.situacao] || { t: "-" }).t];
    });

    return {
      titulo: `${b.nome}  (média = ${comps.map(c => COMP[c]).join(" + ")} / ${comps.length}${avisoBranca(b, linhasFiltradas(X, b)) ? "; faixa branca sem Kumitê" : ""})`,
      colunas: ["Atleta", "Graduação", "Professor", ...cols.map(c => COMP[c]), "Média", "Situação"],
      linhas,
      estilos: Object.fromEntries([...cols.map((_, i) => [3 + i, { halign: "center" }]), [3 + cols.length, { halign: "center", fontStyle: "bold" }]]),
      destaque: (linha, col) => col === linha.length - 1 ? (linha[col] === "Aprovado" ? [30, 138, 85] : linha[col] === "Reprovado" ? [200, 35, 47] : null) : null
    };
  }).filter(s => s.linhas.length);

  if (!secoes.length) {
    return toast("Nenhum atleta encontrado com esse filtro.", "erro");
  }

  const todos = secoes.flatMap(s => s.linhas);
  const qtd = t => todos.filter(l => l[l.length - 1] === t).length;

  return baixarPDF({
    titulo: `${X.ex.nome} - Resultados`,
    subtitulo: [X.ex.data ? fmtData(X.ex.data) : "", X.ex.local, ui.prof ? `Professor: ${ui.prof}` : ""].filter(Boolean).join(" - "),
    resumo: `Aprovados: ${qtd("Aprovado")}   Reprovados: ${qtd("Reprovado")}   Ausentes: ${qtd("Ausente")}   Notas faltando: ${qtd("Notas faltando")}   (mínima ${fmtNota(X.ex.media_minima)})`,
    arquivo: `Resultados - ${X.ex.nome}`,
    paisagem: true,
    secoes
  });
}

function pdfFichas(X, fin) {
  const ui = X.ui.res;
  const [a4, m4, d4] = (X.ex.data || "").split("-");
  const data = X.ex.data ? `${d4}/${m4}/${a4}` : "";
  const atletas = fin.flatMap(b => linhasFiltradas(X, b).map(a => {
    const r = X.resultados[a.id] || {};
    const n = X.notas[a.id] || {};
    const g = mesaDe(a.mesa_id);
    const por = k => (n[k + "_por"] ? nomeMembro(n[k + "_por"]) : "");

    return {
      nome: a.nome,
      idade: a.idade,
      graduacao: a.graduacao,
      teorica: a.nota_teorica,
      notas: {
        kihon: b.notas.includes("kihon") ? n.kihon : null,
        kata: b.notas.includes("kata") ? n.kata : null,
        kumite: b.notas.includes("kumite") && !semKumite(a.graduacao) ? n.kumite : null,
        kihon_por: por("kihon"),
        kata_por: por("kata"),
        kumite_por: por("kumite")
      },
      media: r.media != null ? fmtMedia(r.media, X.ex) : null,
      situacao: r.situacao,
      extra: [b.nome, g ? `Grupo ${g.numero}` : "", `Prof. ${a.professor_nome || "-"}`, r.situacao === "faltou" ? "AUSENTE" : ""].filter(Boolean).join(" - ")
    };
  }));

  if (!atletas.length) {
    return toast("Nenhum atleta encontrado com esse filtro.", "erro");
  }

  return baixarFichas({
    exame: X.ex.nome,
    data,
    atletas,
    arquivo: `Fichas preenchidas - ${X.ex.nome}${ui.prof ? ` - ${ui.prof}` : ""}`
  });
}
