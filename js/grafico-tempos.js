import { esc, COMP } from "./lib.js";
import { duracao, fmtSeg, tempoFase, temTempos } from "./exame.js";

const FASES = ["kihon", "kata", "kumite"];

const segundos = b => b.iniciada_em
  ? Math.max(0, Math.floor(((b.finalizada_em ? new Date(b.finalizada_em).getTime() : Date.now()) - new Date(b.iniciada_em).getTime()) / 1000))
  : null;

export function graficoTemposHTML(X) {
  const lista = X.baterias.filter(b => b.iniciada_em).map(b => ({ b, s: segundos(b), fases: temTempos(b) ? b.notas.map(f => ({ f, s: tempoFase(b, f) })) : [] }));

  if (!lista.length) {
    return "";
  }

  const max = Math.max(...lista.map(x => x.s), 1);
  const feitas = lista.filter(x => x.b.finalizada_em);
  const total = feitas.reduce((t, x) => t + x.s, 0);
  const media = feitas.length ? Math.round(total / feitas.length) : 0;
  const longa = feitas.length ? feitas.reduce((a, x) => (x.s > a.s ? x : a)) : null;
  const porFase = FASES.map(f => {
    const v = feitas.flatMap(x => x.fases.filter(y => y.f === f && y.s > 0).map(y => y.s));

    return { f, n: v.length, media: v.length ? Math.round(v.reduce((a, s) => a + s, 0) / v.length) : 0 };
  }).filter(x => x.n);
  const usadas = FASES.filter(f => lista.some(x => x.fases.some(y => y.f === f)));

  return `<section class="cartao grafico-tempos">
    <h2>Tempo das baterias</h2>
    ${feitas.length ? `<div class="tempos-resumo">
        <div><small>Total</small><b>${fmtSeg(total)}</b></div>
        <div><small>Média por bateria</small><b>${fmtSeg(media)}</b></div>
        <div><small>Mais longa</small><b>${esc(longa.b.nome)}</b></div>
      </div>` : ""}
    ${porFase.length ? `<div class="tempos-resumo fases">${porFase.map(x => `<div class="f-${x.f}"><small><i></i>Média de ${COMP[x.f]}</small><b>${fmtSeg(x.media)}</b></div>`).join("")}</div>` : ""}
    ${usadas.length ? `<div class="legenda-fases">${usadas.map(f => `<span class="f-${f}"><i></i>${COMP[f]}</span>`).join("")}</div>` : ""}
    <div class="barras" role="list">
      ${lista.map(({ b, s, fases }) => {
        const titulo = fases.length ? fases.map(y => `${COMP[y.f]} ${fmtSeg(y.s)}`).join(" · ") : "";
        const partes = fases.length
          ? fases.filter(y => y.s > 0).map(y => `<i class="f-${y.f} ${!b.finalizada_em && b.fase === y.f ? "andando" : ""}" style="width:${y.s / max * 100}%"></i>`).join("")
          : `<i class="${b.finalizada_em ? "" : "andando"}" style="width:${Math.max(2, Math.round(s / max * 100))}%"></i>`;

        return `<div class="barra-linha" role="listitem">
        <span class="barra-rotulo" title="${esc(b.nome)}">${esc(b.nome)}</span>
        <span class="barra-trilho ${fases.length ? "empilhada" : ""}" title="${esc(titulo)}" aria-label="${esc(titulo)}">${partes}</span>
        <span class="barra-valor">${b.finalizada_em ? fmtSeg(s) : `<span data-cron="${b.id}">⏱ ${duracao(b)}</span>`}</span>
        ${fases.length ? `<span class="barra-fases">${fases.map(y => `<span class="f-${y.f}"><i></i>${COMP[y.f]} ${fmtSeg(y.s)}</span>`).join("")}</span>` : ""}
      </div>`;
      }).join("")}
    </div>
    ${lista.some(x => !x.b.finalizada_em) ? `<p class="mut peq">Barras listradas: baterias ainda em andamento.</p>` : ""}
    ${feitas.length > 1 ? `<p class="mut peq">Média por atleta: ${fmtSeg(Math.round(total / Math.max(1, feitas.reduce((t, x) => t + X.atletas.filter(a => a.bateria_id === x.b.id).length, 0))))}.</p>` : ""}
  </section>`;
}
