// Aba "Resultados": médias calculadas ao finalizar cada bateria, visíveis para todos.

import { $, $$, esc, norm, cmpNome, faixaHTML, fmtNota, COMP, regraTexto, ICONE, fmtData } from "./lib.js";
import { atletasDaBateria } from "./exame.js";

const SIT = {
  aprovado: { t: "Aprovado", c: "verde" },
  reprovado: { t: "Reprovado", c: "verm" },
  faltou: { t: "Faltou", c: "" },
  incompleto: { t: "Notas faltando", c: "ouro" }
};

export function render(X, el) {
  const ui = X.ui.res || (X.ui.res = { prof: "", busca: "" });
  const fin = X.baterias.filter(b => b.status === "finalizada");
  const pend = X.baterias.filter(b => b.status !== "finalizada");
  const todos = Object.values(X.resultados);
  const conta = s => todos.filter(r => r.situacao === s).length;
  const profs = [...new Set(X.atletas.map(a => a.professor_nome || ""))].filter(Boolean).sort(cmpNome);

  el.innerHTML = `<div class="so-imprime"><h1>${esc(X.ex.nome)}</h1><p>${esc([X.ex.data ? fmtData(X.ex.data) : "", X.ex.local].filter(Boolean).join(" · "))}</p></div>
    <div class="cabeca"><div><h1>Resultados</h1><p class="mut">${esc(regraTexto(X.ex))}</p></div>
      <button type="button" class="btn alt nao-imprime" onclick="window.print()">${ICONE.imprimir} Imprimir / PDF</button></div>
    <div class="placar">
      <div class="cartao num-card verde"><b>${conta("aprovado")}</b><span>Aprovados</span></div>
      <div class="cartao num-card verm"><b>${conta("reprovado")}</b><span>Reprovados</span></div>
      <div class="cartao num-card"><b>${conta("faltou")}</b><span>Faltas</span></div>
      <div class="cartao num-card ouro"><b>${conta("incompleto")}</b><span>Notas faltando</span></div>
    </div>
    ${pend.length ? `<p class="mut nao-imprime">Aguardando finalizar: ${pend.map(b => esc(b.nome)).join(", ")}.</p>` : ""}
    ${fin.length ? `<div class="linha quebra nao-imprime filtros">
        <input type="search" id="rBusca" class="cresce" placeholder="Buscar atleta" value="${esc(ui.busca)}" aria-label="Buscar atleta">
        <select id="rProf" aria-label="Filtrar por professor"><option value="">Todos os professores</option>
          ${profs.map(p => `<option ${p === ui.prof ? "selected" : ""}>${esc(p)}</option>`).join("")}</select>
      </div><div id="rTabelas"></div>`
    : `<div class="vazio"><h3>Nenhum resultado ainda</h3><p>As médias são calculadas quando o professor mestre finaliza cada bateria.</p></div>`}`;

  if (!fin.length) {
    return;
  }

  const pintar = () => {
    const q = norm(ui.busca);

    $("#rTabelas", el).innerHTML = fin.map(b => {
      const linhas = atletasDaBateria(b.id)
        .filter(a => (!ui.prof || a.professor_nome === ui.prof) && (!q || norm(a.nome).includes(q)))
        .sort((a, c) => cmpNome(a.nome, c.nome));

      if (!linhas.length) {
        return "";
      }

      return `<section class="cartao tabela-res"><h2>${esc(b.nome)}</h2>
        <div class="rolagem"><table class="tab">
          <thead><tr><th>Atleta</th><th>Professor</th>${Object.keys(COMP).map(c => `<th class="n ${X.ex.componentes.includes(c) ? "" : "fora"}">${COMP[c]}</th>`).join("")}<th class="n">Média</th><th>Situação</th></tr></thead>
          <tbody>${linhas.map(a => {
            const r = X.resultados[a.id];
            const s = SIT[r?.situacao] || { t: "—", c: "" };

            return `<tr><td><b>${esc(a.nome)}</b><div class="meta">${faixaHTML(a.graduacao)}</div></td>
              <td>${esc(a.professor_nome || "—")}</td>
              ${Object.keys(COMP).map(c => `<td class="n ${X.ex.componentes.includes(c) ? "" : "fora"}">${r && r[c] != null ? fmtNota(r[c]) : "—"}</td>`).join("")}
              <td class="n"><b>${r && r.media != null ? fmtNota(r.media) : "—"}</b></td>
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

  pintar();
}
