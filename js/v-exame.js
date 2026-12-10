// Aba "Exame": informações, equipe de professores, convites e ajustes.

import { sb, $, $$, esc, toast, erroTexto, confirmar, comBotao, iniciais, quando, fmtData, regraTexto } from "./lib.js";
import { formExameHTML, lerFormExame } from "./form-exame.js";

export function render(X, el) {
  const ex = X.ex;
  const nAtl = uid => X.atletas.filter(a => a.created_by === uid).length;
  const pend = X.convites.filter(c => c.status === "pendente");
  const rec = X.convites.filter(c => c.status === "recusado");

  el.innerHTML = `<div class="cabeca"><div><h1>${esc(ex.nome)}</h1>
      <p class="mut">${esc([ex.data ? fmtData(ex.data) : "Data a definir", ex.local].filter(Boolean).join(" · "))}</p></div></div>
    <div class="cartao regra"><b>Regra da média</b><p>${esc(regraTexto(ex))}</p></div>

    <section class="cartao">
      <h2>Professores (${X.membros.length})</h2>
      <ul class="lista">${X.membros.map(m => `<li class="item">
        <span class="avatar">${esc(iniciais(m.nome || m.email))}</span>
        <div class="cresce"><b>${esc(m.nome || "Sem nome")}</b>${m.user_id === X.me ? ' <span class="mut">(você)</span>' : ""}
          <div class="meta"><span>${esc(m.email || "")}</span><span>${nAtl(m.user_id)} atleta(s)</span></div></div>
        ${m.papel === "mestre" ? '<span class="chip ouro">Mestre</span>' : X.mestre ? `<button type="button" class="link perigo" data-rm="${m.user_id}">Remover</button>` : ""}
      </li>`).join("")}</ul>

      ${X.mestre ? `<form id="fConv" class="pilha" style="margin-top:16px" novalidate>
          <label class="campo">Convidar professor (e-mail da conta dele)
            <div class="linha"><input data-k="conv:email" name="email" type="email" placeholder="professor@email.com" class="cresce" autocomplete="off">
            <button class="btn" type="submit" id="convBtn">Convidar</button></div></label>
          <p class="mut peq">O professor precisa já ter criado a conta. O convite aparece na tela inicial dele. Professores convidados cadastram os próprios alunos e lançam as notas das mesas em que forem examinadores.</p>
        </form>
        ${pend.length ? `<h3>Aguardando resposta</h3><ul class="lista">${pend.map(c => `<li class="item"><span class="avatar">✉</span>
          <div class="cresce"><b>${esc(c.convidado_nome || c.email)}</b><div class="meta"><span>${esc(c.email || "")}</span><span>enviado ${esc(quando(c.created_at))}</span></div></div>
          <button type="button" class="link perigo" data-cc="${c.id}">Cancelar</button></li>`).join("")}</ul>` : ""}
        ${rec.length ? `<h3>Recusaram</h3><ul class="lista">${rec.map(c => `<li class="item"><span class="avatar">–</span>
          <div class="cresce"><b>${esc(c.convidado_nome || c.email)}</b></div>
          <button type="button" class="link" data-cc="${c.id}">Apagar</button></li>`).join("")}</ul>` : ""}` : ""}
    </section>

    ${X.mestre ? `<section class="cartao pilha"><h2>Ajustes do exame</h2><div id="fEx">${formExameHTML(ex)}</div>
        <div><button class="btn" type="button" id="exSalvar">Salvar ajustes</button></div>
        <p class="mut peq">Se mudar a regra da média, os resultados das baterias já finalizadas são recalculados sozinhos.</p></section>
      <section class="cartao perigo-box pilha"><h2>Excluir exame</h2>
        <p class="mut">Apaga o exame com atletas, baterias, notas e resultados. Não dá para desfazer.</p>
        <div><button class="btn perigo" type="button" id="exExcluir">Excluir este exame</button></div></section>`
      : `<section class="cartao pilha"><h2>Sair do exame</h2><p class="mut">Você deixa de ver este exame. Os atletas que você cadastrou continuam nele.</p>
        <div><button class="btn alt" type="button" id="exSair">Sair do exame</button></div></section>`}`;

  el.onclick = e => {
    const rm = e.target.closest("[data-rm]"), cc = e.target.closest("[data-cc]");

    if (rm) {
      removerMembro(X, rm.dataset.rm);
    }

    if (cc) {
      apagarConvite(X, cc.dataset.cc);
    }
  };

  if (!X.mestre) {
    $("#exSair", el).onclick = async () => {
      if (!await confirmar("Sair deste exame?", { titulo: "Sair do exame", ok: "Sair", perigo: true })) {
        return;
      }

      const { error } = await sb.from("exame_membros").delete().eq("exame_id", X.id).eq("user_id", X.me);

      if (error) {
        return toast(erroTexto(error), "erro");
      }

      X.avisar();
      location.hash = "#/";
    };

    return;
  }

  $("#fConv", el).addEventListener("submit", e => {
    e.preventDefault();

    const inp = e.target.email;
    const email = inp.value.trim().toLowerCase();

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      inp.focus();
      return toast("Digite um e-mail válido.", "erro");
    }

    comBotao($("#convBtn", el), async () => {
      const { data, error } = await sb.rpc("convidar_professor", { p_exame: X.id, p_email: email });

      if (error) {
        throw error;
      }

      toast(`Convite enviado para ${data}.`);
      delete inp.dataset.sujo;
      await X.recarregar();
      X.render();
    });
  });

  $("#exSalvar", el).onclick = e => comBotao(e.currentTarget, async () => {
    let dados;

    try {
      dados = lerFormExame($("#fEx", el));
    } catch (err) {
      return toast(err.message, "erro");
    }

    const { error } = await sb.from("exames").update(dados).eq("id", X.id);

    if (error) {
      throw error;
    }

    $$("[data-sujo]", el).forEach(i => delete i.dataset.sujo);
    toast("Ajustes salvos.");
    await X.recarregar();
    X.avisar();
    X.render();
  });

  $("#exExcluir", el).onclick = async () => {
    if (!await confirmar(`Excluir o exame <b>${esc(ex.nome)}</b> com todos os dados?`, { titulo: "Excluir exame", ok: "Excluir", perigo: true })) {
      return;
    }

    const { error } = await sb.from("exames").delete().eq("id", X.id);

    if (error) {
      return toast(erroTexto(error), "erro");
    }

    X.avisar();
    location.hash = "#/";
  };
}

async function removerMembro(X, uid) {
  const m = X.membros.find(x => x.user_id === uid);

  if (!m) {
    return;
  }

  const mesas = X.mesas.filter(x => x.examinador_id === uid).length;
  const aviso = mesas ? ` Ele é examinador de ${mesas} mesa(s); essas mesas ficam sem examinador.` : "";

  if (!await confirmar(`Remover <b>${esc(m.nome || m.email)}</b> do exame? Os atletas que ele cadastrou continuam.${aviso}`, { titulo: "Remover professor", ok: "Remover", perigo: true })) {
    return;
  }

  if (mesas) {
    await sb.from("mesas").update({ examinador_id: null }).eq("exame_id", X.id).eq("examinador_id", uid);
  }

  const { error } = await sb.from("exame_membros").delete().eq("exame_id", X.id).eq("user_id", uid);

  if (error) {
    return toast(erroTexto(error), "erro");
  }

  toast("Professor removido.");
  await X.recarregar();
  X.avisar();
  X.render();
}

async function apagarConvite(X, id) {
  const { error } = await sb.from("exame_convites").delete().eq("id", id);

  if (error) {
    return toast(erroTexto(error), "erro");
  }

  await X.recarregar();
  X.render();
}
