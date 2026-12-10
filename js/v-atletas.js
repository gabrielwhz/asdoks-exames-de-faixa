// Aba "Atletas": cadastro e lista.

import { sb, $, $$, esc, norm, toast, erroTexto, confirmar, comBotao, faixaHTML, listaFaixasHTML, lerNota, fmtNota, ICONE } from "./lib.js";
import { bateriaDe, mesaDe, mesasDaBateria } from "./exame.js";

const podeEditar = (X, a) => X.mestre || a.created_by === X.me;

export function render(X, el) {
  const ui = X.ui.atl || (X.ui.atl = { busca: "", meus: !X.mestre, edit: null, profLivre: false, ult: { professor: X.perfil.nome || "", graduacao: "" } });
  const edit = ui.edit ? X.atletas.find(a => a.id === ui.edit) : null;

  if (ui.edit && !edit) {
    ui.edit = null;
  }

  const prof = edit ? (edit.professor_nome || "") : ui.ult.professor;
  const profLivre = ui.profLivre || !!edit;

  el.innerHTML = `<div class="cabeca"><div><h1>Atletas</h1><p class="mut">${X.mestre ? "Todos os atletas do exame." : "Cadastre seus alunos. Todos os professores veem a lista."}</p></div></div>
    <form class="cartao pilha" id="fAtl" novalidate>
      <h2>${edit ? "Editar atleta" : "Cadastrar atleta"}</h2>
      <label class="campo">Nome completo<input data-k="atl:nome" name="nome" maxlength="120" autocomplete="off" value="${esc(edit ? edit.nome : "")}"></label>
      <div class="grade3">
        <label class="campo">Idade<input data-k="atl:idade" name="idade" type="number" min="0" max="120" inputmode="numeric" value="${edit && edit.idade != null ? edit.idade : ""}"></label>
        <label class="campo">Graduação atual<input data-k="atl:grad" name="graduacao" list="faixasLista" maxlength="40" autocomplete="off" value="${esc(edit ? (edit.graduacao || "") : ui.ult.graduacao)}"></label>
        <label class="campo">Nota da prova teórica<input data-k="atl:teorica" name="teorica" inputmode="decimal" placeholder="0 a 10" value="${edit ? fmtNota(edit.nota_teorica) : ""}"></label>
      </div>
      <datalist id="faixasLista">${listaFaixasHTML()}</datalist>
      <div class="campo">Professor
        ${profLivre
          ? `<input data-k="atl:prof" name="professor" maxlength="120" autocomplete="off" value="${esc(prof)}">`
          : `<div class="prof-fixo"><b>${esc(prof || "—")}</b><button type="button" class="link" id="profAlterar">alterar</button></div>`}
      </div>
      <div class="linha">
        <button class="btn" type="submit" id="atlSalvar">${edit ? "Salvar alterações" : "Cadastrar atleta"}</button>
        ${edit ? `<button class="btn alt" type="button" id="atlCancelar">Cancelar</button>` : ""}
      </div>
    </form>
    <section class="cartao">
      <div class="linha quebra" style="margin-bottom:12px">
        <h2 id="atlConta" class="cresce"></h2>
        <div class="seg peq">
          <button type="button" data-meus="0" aria-selected="${!ui.meus}">Todos</button>
          <button type="button" data-meus="1" aria-selected="${ui.meus}">Meus</button>
        </div>
        <button type="button" class="btn alt peq nao-imprime" onclick="window.print()">${ICONE.imprimir} Imprimir</button>
      </div>
      <input type="search" id="atlBusca" class="nao-imprime" placeholder="Buscar por nome, professor ou faixa" value="${esc(ui.busca)}" aria-label="Buscar atleta">
      <div id="atlLista"></div>
    </section>`;

  const f = $("#fAtl", el);

  f.addEventListener("submit", e => {
    e.preventDefault();
    salvar(X, f, el);
  });

  const alt = $("#profAlterar", el);

  if (alt) {
    alt.onclick = () => {
      ui.profLivre = true;
      X.render();
      setTimeout(() => $("[name=professor]", el)?.select(), 30);
    };
  }

  const canc = $("#atlCancelar", el);

  if (canc) {
    canc.onclick = () => {
      ui.edit = null;
      limpar(el);
      X.render();
    };
  }

  $$("[data-meus]", el).forEach(b => {
    b.onclick = () => {
      ui.meus = b.dataset.meus === "1";
      X.render();
    };
  });

  $("#atlBusca", el).addEventListener("input", e => {
    ui.busca = e.target.value;
    pintarLista(X, el);
  });

  $("#atlLista", el).onclick = e => {
    const ed = e.target.closest("[data-edit]"), del = e.target.closest("[data-del]");

    if (ed) {
      ui.edit = ed.dataset.edit;
      limpar(el);
      X.render();
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => $("[name=nome]", el)?.focus({ preventScroll: true }), 300);
    }

    if (del) {
      remover(X, del.dataset.del, el);
    }
  };

  pintarLista(X, el);
}

function limpar(el) {
  $$("[data-sujo]", el).forEach(i => delete i.dataset.sujo);
}

function pintarLista(X, el) {
  const ui = X.ui.atl;
  const q = norm(ui.busca);
  const base = ui.meus ? X.atletas.filter(a => a.created_by === X.me) : X.atletas;
  const lista = base.filter(a => !q || norm(a.nome).includes(q) || norm(a.professor_nome).includes(q) || norm(a.graduacao).includes(q));

  $("#atlConta", el).textContent = `${ui.meus ? "Meus atletas" : "Atletas"} (${base.length})`;

  const box = $("#atlLista", el);

  if (!base.length) {
    box.innerHTML = `<p class="mut vazio-mini">${ui.meus ? "Você ainda não cadastrou atletas neste exame." : "Nenhum atleta cadastrado ainda."}</p>`;
    return;
  }

  if (!lista.length) {
    box.innerHTML = `<p class="mut vazio-mini">Nenhum atleta encontrado.</p>`;
    return;
  }

  box.innerHTML = `<ul class="lista">${lista.map(a => {
    const b = bateriaDe(a.bateria_id), m = mesaDe(a.mesa_id);
    const g = m ? mesasDaBateria(m.bateria_id).findIndex(x => x.id === m.id) + 1 : 0;
    const onde = b ? `${esc(b.nome)}${g ? ` · Grupo ${g}` : ""}` : "Sem bateria";

    return `<li class="item">
      <div class="cresce">
        <b>${esc(a.nome)}</b>${a.faltou ? ' <span class="chip verm">Faltou</span>' : ""}
        <div class="meta">${faixaHTML(a.graduacao)}<span>${a.idade != null ? a.idade + " anos" : "idade —"}</span><span>Teórica: ${a.nota_teorica != null ? fmtNota(a.nota_teorica) : "—"}</span></div>
        <div class="meta"><span>Prof. ${esc(a.professor_nome || "—")}</span><span>${onde}</span></div>
      </div>
      ${podeEditar(X, a) ? `<div class="acoes nao-imprime">
        <button type="button" class="ic-btn" data-edit="${a.id}" aria-label="Editar ${esc(a.nome)}">${ICONE.editar}</button>
        <button type="button" class="ic-btn perigo" data-del="${a.id}" aria-label="Remover ${esc(a.nome)}">${ICONE.lixo}</button></div>` : ""}
    </li>`;
  }).join("")}</ul>`;
}

async function salvar(X, f, el) {
  const ui = X.ui.atl;
  const nome = f.nome.value.trim().replace(/\s+/g, " ");
  const idade = f.idade.value === "" ? null : parseInt(f.idade.value, 10);
  const graduacao = f.graduacao.value.trim();
  const teorica = lerNota(f.teorica.value);
  const professor = (f.professor ? f.professor.value : ui.ult.professor).trim();

  const falta = (campo, msg) => {
    f[campo]?.focus();
    toast(msg, "erro");
  };

  if (!nome) {
    return falta("nome", "Escreva o nome completo do atleta.");
  }

  if (idade == null || isNaN(idade) || idade < 0 || idade > 120) {
    return falta("idade", "Informe a idade do atleta.");
  }

  if (!graduacao) {
    return falta("graduacao", "Informe a graduação atual do atleta.");
  }

  if (Number.isNaN(teorica)) {
    return falta("teorica", "A nota da prova teórica precisa ser de 0 a 10 (pode deixar em branco).");
  }

  if (!professor) {
    return falta("professor", "Informe o nome do professor.");
  }

  const dados = { nome, idade, graduacao, nota_teorica: teorica, professor_nome: professor };

  await comBotao($("#atlSalvar", el), async () => {
    if (ui.edit) {
      const { error } = await sb.from("atletas").update(dados).eq("id", ui.edit);

      if (error) {
        throw error;
      }

      toast("Atleta atualizado.");
      ui.edit = null;
    } else {
      const { error } = await sb.from("atletas").insert({ ...dados, exame_id: X.id, created_by: X.me });

      if (error) {
        throw error;
      }

      ui.ult = { professor, graduacao };
      toast(`${nome} cadastrado.`);
    }

    limpar(el);
    await X.recarregar();
    X.avisar();
    X.render();
    $("[name=nome]", el)?.focus();
  });
}

async function remover(X, id, el) {
  const a = X.atletas.find(x => x.id === id);

  if (!a) {
    return;
  }

  const extra = a.bateria_id ? " Ele sai da bateria e as notas dele são apagadas." : "";

  if (!await confirmar(`Remover <b>${esc(a.nome)}</b> do exame?${extra}`, { titulo: "Remover atleta", ok: "Remover", perigo: true })) {
    return;
  }

  const { error } = await sb.from("atletas").delete().eq("id", id);

  if (error) {
    return toast(erroTexto(error), "erro");
  }

  if (X.ui.atl.edit === id) {
    X.ui.atl.edit = null;
    limpar(el);
  }

  toast("Atleta removido.");
  await X.recarregar();
  X.avisar();
  X.render();
}
