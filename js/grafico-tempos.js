// Gráfico de barras com o tempo gasto em cada bateria (já iniciada).

import { esc } from "./lib.js";
import { duracao } from "./exame.js";

const segundos = b => b.iniciada_em
  ? Math.max(0, Math.floor(((b.finalizada_em ? new Date(b.finalizada_em).getTime() : Date.now()) - new Date(b.iniciada_em).getTime()) / 1000))
  : null;

function fmt(s) {
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), seg = s % 60;
  const dd = n => String(n).padStart(2, "0");

  return h ? `${h}:${dd(m)}:${dd(seg)}` : `${dd(m)}:${dd(seg)}`;
}

export function graficoTemposHTML(X) {
  const lista = X.baterias.filter(b => b.iniciada_em).map(b => ({ b, s: segundos(b) }));

  if (!lista.length) {
    return "";
  }

  const max = Math.max(...lista.map(x => x.s), 1);
  const feitas = lista.filter(x => x.b.finalizada_em);
  const total = feitas.reduce((t, x) => t + x.s, 0);
  const media = feitas.length ? Math.round(total / feitas.length) : 0;
  const longa = feitas.length ? feitas.reduce((a, x) => (x.s > a.s ? x : a)) : null;

  return `<section class="cartao grafico-tempos">
    <h2>Tempo das baterias</h2>
    ${feitas.length ? `<div class="tempos-resumo">
        <div><small>Total</small><b>${fmt(total)}</b></div>
        <div><small>Média por bateria</small><b>${fmt(media)}</b></div>
        <div><small>Mais longa</small><b>${esc(longa.b.nome)}</b></div>
      </div>` : ""}
    <div class="barras" role="list">
      ${lista.map(({ b, s }) => `<div class="barra-linha" role="listitem">
        <span class="barra-rotulo" title="${esc(b.nome)}">${esc(b.nome)}</span>
        <span class="barra-trilho"><i class="${b.finalizada_em ? "" : "andando"}" style="width:${Math.max(2, Math.round(s / max * 100))}%"></i></span>
        <span class="barra-valor">${b.finalizada_em ? fmt(s) : `<span data-cron="${b.id}">⏱ ${duracao(b)}</span>`}</span>
      </div>`).join("")}
    </div>
    ${lista.some(x => !x.b.finalizada_em) ? `<p class="mut peq">Barras listradas: baterias ainda em andamento.</p>` : ""}
    ${feitas.length > 1 ? `<p class="mut peq">Média por atleta: ${fmt(Math.round(total / Math.max(1, feitas.reduce((t, x) => t + X.atletas.filter(a => a.bateria_id === x.b.id).length, 0))))}.</p>` : ""}
  </section>`;
}
