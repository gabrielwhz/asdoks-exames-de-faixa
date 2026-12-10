// Entrada do site: login, rotas, tela inicial e perfil.

import { APP_NOME } from "./config.js";
import { sb, configurado, $, esc, fmtData, quando, iniciais, toast, erroTexto, modal, comBotao, ICONE } from "./lib.js";
import { formExameHTML, lerFormExame } from "./form-exame.js";
import { abrirExame, fecharExame } from "./exame.js";

const app = $("#app");

// Estado global da sessão
export const G = { user: null, perfil: null };

// ---------------------------------------------------------------- rotas

async function rotear() {
  if (!configurado) {
    return telaConfig();
  }

  const { data: { session } } = await sb.auth.getSession();

  if (!session) {
    fecharExame();
    return telaLogin();
  }

  if (!G.user || G.user.id !== session.user.id) {
    G.user = session.user;
    await carregarPerfil();
  }

  const partes = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

  if (partes[0] === "exame" && partes[1]) {
    return abrirExame(app, G, partes[1], partes[2], partes[3]);
  }

  fecharExame();
  telaInicio();
}

window.addEventListener("hashchange", rotear);

async function carregarPerfil() {
  const { data } = await sb.from("profiles").select("*").eq("id", G.user.id).maybeSingle();

  G.perfil = data || {
    id: G.user.id,
    nome: G.user.user_metadata?.nome || G.user.email.split("@")[0],
    email: G.user.email
  };
}

// ---------------------------------------------------------------- telas sem login

function telaConfig() {
  app.innerHTML = `<main class="centro"><div class="cartao pilha" style="max-width:520px">
    <img src="img/logo.svg" width="56" height="56" alt="">
    <h1>Falta configurar</h1>
    <p>Abra o arquivo <b>js/config.js</b> e cole a <b>Project URL</b> e a chave <b>anon public</b> do seu projeto do Supabase.
    O passo a passo está no LEIA-ME.</p></div></main>`;
}

function telaLogin(modo = "entrar") {
  document.title = APP_NOME;

  app.innerHTML = `<main class="centro"><div class="cartao login pilha">
    <div class="marca-login"><img src="img/logo.svg" width="56" height="56" alt=""><div><h1>${esc(APP_NOME)}</h1><p class="mut">Exames de faixa ao vivo, com todos os professores conectados.</p></div></div>
    <div class="seg" role="tablist">
      <button type="button" role="tab" data-modo="entrar" aria-selected="${modo === "entrar"}">Entrar</button>
      <button type="button" role="tab" data-modo="criar" aria-selected="${modo === "criar"}">Criar conta</button>
    </div>
    <form id="fLogin" class="pilha" novalidate>
      ${modo === "criar" ? `<label class="campo">Seu nome (aparece como professor)<input name="nome" autocomplete="name" required maxlength="80"></label>` : ""}
      <label class="campo">E-mail<input name="email" type="email" autocomplete="email" required></label>
      <label class="campo">Senha<input name="senha" type="password" autocomplete="${modo === "criar" ? "new-password" : "current-password"}" required minlength="6"></label>
      <button class="btn grande" type="submit">${modo === "criar" ? "Criar conta" : "Entrar"}</button>
      ${modo === "entrar" ? `<button class="link" type="button" id="esqueci">Esqueci minha senha</button>` : ""}
    </form></div></main>`;

  app.querySelectorAll("[data-modo]").forEach(b => {
    b.onclick = () => telaLogin(b.dataset.modo);
  });

  const f = $("#fLogin");

  f.addEventListener("submit", e => {
    e.preventDefault();
    comBotao(f.querySelector("[type=submit]"), async () => {
      const email = f.email.value.trim().toLowerCase(), senha = f.senha.value;

      if (!/^\S+@\S+\.\S+$/.test(email)) {
        return toast("Digite um e-mail válido.", "erro");
      }

      if (senha.length < 6) {
        return toast("A senha precisa ter pelo menos 6 caracteres.", "erro");
      }

      if (modo === "criar") {
        const nome = f.nome.value.trim();

        if (!nome) {
          return toast("Digite seu nome.", "erro");
        }

        const { data, error } = await sb.auth.signUp({
          email,
          password: senha,
          options: { data: { nome }, emailRedirectTo: location.href.split("#")[0] }
        });

        if (error) {
          throw error;
        }

        if (!data.session) {
          app.innerHTML = `<main class="centro"><div class="cartao pilha" style="max-width:460px"><h1>Confirme seu e-mail</h1>
            <p>Enviamos um link para <b>${esc(email)}</b>. Abra o link e depois entre com sua senha.</p>
            <button class="btn" type="button" id="voltarLogin">Voltar para entrar</button></div></main>`;
          $("#voltarLogin").onclick = () => telaLogin("entrar");
        }

        return;
      }

      const { error } = await sb.auth.signInWithPassword({ email, password: senha });

      if (error) {
        throw error;
      }
    });
  });

  const esq = $("#esqueci");

  if (esq) {
    esq.onclick = () => comBotao(esq, async () => {
      const email = f.email.value.trim().toLowerCase();

      if (!/^\S+@\S+\.\S+$/.test(email)) {
        f.email.focus();
        return toast("Digite seu e-mail no campo acima e toque de novo em “Esqueci minha senha”.", "erro");
      }

      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.href.split("#")[0] });

      if (error) {
        throw error;
      }

      toast("Se existir uma conta com esse e-mail, enviamos um link para criar uma senha nova.");
    });
  }
}

function pedirNovaSenha() {
  modal({
    titulo: "Criar nova senha",
    corpo: `<label class="campo">Nova senha<input id="novaSenha" type="password" autocomplete="new-password" minlength="6"></label>`,
    acoes: [{
      texto: "Salvar senha",
      onClick: async d => {
        const s = $("#novaSenha", d).value;

        if (s.length < 6) {
          toast("A senha precisa ter pelo menos 6 caracteres.", "erro");
          return false;
        }

        const { error } = await sb.auth.updateUser({ password: s });

        if (error) {
          throw error;
        }

        toast("Senha alterada.");
      }
    }]
  });
}

// ---------------------------------------------------------------- cabeçalho

export function topoHTML({ titulo = APP_NOME, voltar = null, sub = "", extra = "" } = {}) {
  return `<header class="topo">
    ${voltar ? `<a class="ic-btn claro" href="${voltar}" aria-label="Voltar">${ICONE.voltar}</a>` : `<img src="img/logo.svg" width="34" height="34" alt="">`}
    <div class="topo-titulo"><b>${esc(titulo)}</b>${sub ? `<small>${sub}</small>` : ""}</div>
    ${extra}
    <button type="button" class="avatar-btn" data-perfil aria-label="Seu perfil">${esc(iniciais(G.perfil?.nome))}</button>
  </header>`;
}

export function ligarTopo(root) {
  const b = $("[data-perfil]", root);

  if (b) {
    b.onclick = abrirPerfil;
  }
}

function abrirPerfil() {
  modal({
    titulo: "Seu perfil",
    corpo: `<div class="pilha">
      <label class="campo">Seu nome (usado como professor nos cadastros)<input id="pNome" maxlength="80" value="${esc(G.perfil.nome || "")}"></label>
      <p class="mut peq">${esc(G.user.email)}</p>
      <button type="button" class="btn alt" id="pSair">${ICONE.sair} Sair da conta</button></div>`,
    acoes: [
      { texto: "Fechar", classe: "alt" },
      {
        texto: "Salvar",
        onClick: async d => {
          const nome = $("#pNome", d).value.trim();

          if (!nome) {
            toast("Digite seu nome.", "erro");
            return false;
          }

          const { error } = await sb.from("profiles").update({ nome }).eq("id", G.user.id);

          if (error) {
            throw error;
          }

          G.perfil.nome = nome;
          toast("Nome atualizado.");
          rotear();
        }
      }
    ],
    aoAbrir: d => {
      $("#pSair", d).onclick = async () => {
        d.close();
        fecharExame();
        await sb.auth.signOut();
        G.user = null;
        G.perfil = null;
        location.hash = "#/";
        rotear();
      };
    }
  });
}

// ---------------------------------------------------------------- tela inicial

async function telaInicio() {
  document.title = APP_NOME;
  app.innerHTML = `${topoHTML()}<main class="pagina">
    <div class="cabeca"><div><h1>Olá, ${esc((G.perfil.nome || "").split(" ")[0] || "professor")}</h1><p class="mut">Seus exames de faixa</p></div>
      <button type="button" class="btn" id="btnCriar">${ICONE.mais} Criar exame</button></div>
    <div id="convites"></div>
    <div id="lista"><p class="carregando">Carregando…</p></div></main>`;

  ligarTopo(app);
  $("#btnCriar").onclick = criarExame;

  const [ex, cv] = await Promise.all([
    sb.from("exames").select("*").order("data", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }),
    sb.from("exame_convites").select("*").eq("convidado_id", G.user.id).eq("status", "pendente").order("created_at", { ascending: false })
  ]);

  if (!$("#lista")) {
    return;
  }

  if (ex.error) {
    $("#lista").innerHTML = `<div class="aviso erro">${esc(erroTexto(ex.error))}</div>`;
    return;
  }

  $("#convites").innerHTML = (cv.data || []).map(c => `<div class="cartao convite">
      <div><b>Convite para um exame</b><p><b>${esc(c.convidado_por_nome || "Um professor")}</b> convidou você para o exame <b>${esc(c.exame_nome || "")}</b>.</p>
      <small class="mut">${esc(quando(c.created_at))}</small></div>
      <div class="linha"><button class="btn alt peq" data-resp="${c.id}" data-ok="0">Recusar</button><button class="btn peq" data-resp="${c.id}" data-ok="1">Aceitar</button></div>
    </div>`).join("");

  $("#convites").onclick = e => {
    const b = e.target.closest("[data-resp]");

    if (b) {
      comBotao(b, async () => {
        const aceitar = b.dataset.ok === "1";
        const { data, error } = await sb.rpc("responder_convite", { p_convite: b.dataset.resp, p_aceitar: aceitar });

        if (error) {
          throw error;
        }

        if (aceitar) {
          toast("Convite aceito.");
          location.hash = `#/exame/${data}`;
        } else {
          telaInicio();
        }
      });
    }
  };

  const lista = ex.data;

  if (!lista.length) {
    $("#lista").innerHTML = `<div class="vazio"><h3>Nenhum exame ainda</h3>
      <p>Crie um exame de faixa para cadastrar alunos e convidar outros professores. Se alguém convidou você, o convite aparece aqui em cima.</p></div>`;
    return;
  }

  $("#lista").innerHTML = `<div class="grade-cartoes">${lista.map(e => `<a class="cartao exame-card" href="#/exame/${e.id}">
      <span class="logo-ex">${esc(iniciais(e.nome))}</span>
      <div><h3>${esc(e.nome)}</h3><p class="mut">${esc([e.data ? fmtData(e.data) : "Data a definir", e.local].filter(Boolean).join(" · "))}</p>
      <span class="chip ${e.owner_id === G.user.id ? "ouro" : ""}">${e.owner_id === G.user.id ? "Professor mestre" : "Professor convidado"}</span></div></a>`).join("")}</div>`;
}

function criarExame() {
  modal({
    titulo: "Criar exame de faixa",
    largo: true,
    corpo: formExameHTML({}),
    acoes: [
      { texto: "Cancelar", classe: "alt" },
      {
        texto: "Criar exame",
        onClick: async d => {
          let dados;

          try {
            dados = lerFormExame(d);
          } catch (e) {
            toast(e.message, "erro");
            return false;
          }

          const { data, error } = await sb.from("exames").insert({ ...dados, owner_id: G.user.id }).select("id").single();

          if (error) {
            throw error;
          }

          location.hash = `#/exame/${data.id}/atletas`;
        }
      }
    ],
    aoAbrir: d => setTimeout(() => $("[name=nome]", d).focus(), 50)
  });
}

// ---------------------------------------------------------------- início

if (configurado) {
  sb.auth.onAuthStateChange((evento, sessao) => {
    if (evento === "PASSWORD_RECOVERY") {
      setTimeout(pedirNovaSenha, 300);
    }

    if (evento === "SIGNED_IN" && !G.user) {
      rotear();
    }

    if (evento === "SIGNED_OUT") {
      G.user = null;
      rotear();
    }

    if (sessao && G.user && sessao.user.id === G.user.id) {
      G.user = sessao.user;
    }
  });
}

rotear();
