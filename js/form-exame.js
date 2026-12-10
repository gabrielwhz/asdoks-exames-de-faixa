// Formulário com os dados e as regras do exame (usado ao criar e em Ajustes).

import { $, $$, esc, COMP, fmtNota, lerNota } from "./lib.js";

export function formExameHTML(ex = {}) {
  const comps = ex.componentes || ["kihon", "kata", "kumite", "teorica"];

  return `<div class="pilha">
    <label class="campo">Nome do exame
      <input data-k="ex:nome" name="nome" maxlength="120" required value="${esc(ex.nome || "")}" placeholder="Ex.: Exame de faixa — dezembro 2026"></label>
    <div class="grade2">
      <label class="campo">Data<input data-k="ex:data" name="data" type="date" value="${esc(ex.data || "")}"></label>
      <label class="campo">Local<input data-k="ex:local" name="local" maxlength="160" value="${esc(ex.local || "")}" placeholder="Ex.: CT Cruz"></label>
    </div>
    <fieldset class="caixa"><legend>Cálculo da média</legend>
      <p class="mut peq">Marque as notas que entram na média. O sistema soma as notas marcadas e divide pela quantidade marcada.</p>
      <div class="chips">${Object.keys(COMP).map(c => `<label class="chk"><input data-k="ex:comp:${c}" type="checkbox" name="comp" value="${c}" ${comps.includes(c) ? "checked" : ""}> ${COMP[c]}</label>`).join("")}</div>
      <div class="grade-auto">
        <label class="campo">Média mínima para aprovação
          <input data-k="ex:media" name="media_minima" class="so-nota" inputmode="decimal" value="${fmtNota(ex.media_minima ?? 7)}"></label>
        <label class="campo">Casas decimais da média
          <select data-k="ex:casas" name="casas_decimais">
            <option value="1" ${(ex.casas_decimais ?? 1) === 1 ? "selected" : ""}>1 casa (ex.: 7,8)</option>
            <option value="2" ${ex.casas_decimais === 2 ? "selected" : ""}>2 casas (ex.: 7,75)</option>
          </select></label>
        <label class="campo">Arredondamento
          <select data-k="ex:arred" name="arredondamento">
            <option value="cima" ${(ex.arredondamento ?? "cima") === "cima" ? "selected" : ""}>Sempre para cima (7,25 → 7,3 · 8,41 → 8,5)</option>
            <option value="normal" ${ex.arredondamento === "normal" ? "selected" : ""}>Normal (7,25 → 7,3 · 8,41 → 8,4)</option>
          </select></label>
      </div>
      <p class="mut peq">A aprovação é decidida pela média já arredondada.</p>
    </fieldset>
  </div>`;
}

export function lerFormExame(root) {
  const nome = $("[name=nome]", root).value.trim();

  if (!nome) {
    $("[name=nome]", root).focus();
    throw new Error("Escreva o nome do exame.");
  }

  const componentes = $$("[name=comp]:checked", root).map(i => i.value);

  if (!componentes.length) {
    throw new Error("Marque pelo menos uma nota para entrar na média.");
  }

  const media = lerNota($("[name=media_minima]", root).value);

  if (media == null || isNaN(media)) {
    $("[name=media_minima]", root).focus();
    throw new Error("A média mínima precisa ser um número de 0 a 10.");
  }

  return {
    nome,
    data: $("[name=data]", root).value || null,
    local: $("[name=local]", root).value.trim() || null,
    componentes,
    media_minima: media,
    casas_decimais: Number($("[name=casas_decimais]", root).value),
    arredondamento: $("[name=arredondamento]", root).value
  };
}
