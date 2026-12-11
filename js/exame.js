import { sb, $, $$, esc, toast, erroTexto, ICONE, fmtData, cmpNome, cmpAtleta, semKumite } from "./lib.js";
import { topoHTML, ligarTopo } from "./app.js";
import * as vFichas from "./v-fichas.js";
import * as vBaterias from "./v-baterias.js";
import * as vAtletas from "./v-atletas.js";
import * as vResultados from "./v-resultados.js";
import * as vExame from "./v-exame.js";

const ABAS = [
  { k: "fichas", nome: "Fichas", ic: ICONE.ficha, v: vFichas },
  { k: "baterias", nome: "Baterias", ic: ICONE.bateria, v: vBaterias },
  { k: "atletas", nome: "Atletas", ic: ICONE.atletas, v: vAtletas },
  { k: "resultados", nome: "Resultados", ic: ICONE.resultado, v: vResultados },
  { k: "exame", nome: "Exame", ic: ICONE.exame, v: vExame }
];

let X = null;

export function fecharExame() {
  if (!X) {
    return;
  }

  clearInterval(X.timer);
  clearTimeout(X.agenda);

  if (X.canal) {
    sb.removeChannel(X.canal);
  }

  document.removeEventListener("visibilitychange", X.aoVoltar);
  X = null;
}

export async function abrirExame(root, G, id, aba, sub) {
  if (X && X.id === id && X.render) {
    X.aba = aba || X.aba;
    X.sub = sub || null;
    window.scrollTo(0, 0);
    return X.render(true);
  }

  if (X && X.id === id) {
    X.aba = aba || X.aba;
    X.sub = sub || null;
    return;
  }

  fecharExame();

  X = {
    id,
    root,
    me: G.user.id,
    perfil: G.perfil,
    aba: aba || null,
    sub: sub || null,
    ex: null,
    mestre: false,
    membros: [],
    convites: [],
    atletas: [],
    baterias: [],
    mesas: [],
    notas: {},
    resultados: {},
    confirmacoes: [],
    ui: {},
    aoVivo: false
  };

  root.innerHTML = `${topoHTML({ voltar: "#/", titulo: "Carregando…" })}<main class="pagina"><p class="carregando">Carregando o exame…</p></main>`;
  ligarTopo(root);

  const ok = await recarregar();

  if (!ok || !X) {
    return;
  }

  if (!X.aba) {
    X.aba = minhasMesasAtivas().length ? "fichas" : X.mestre ? "baterias" : "atletas";
  }

  X.render = render;
  X.recarregar = recarregar;
  X.avisar = avisar;

  montarShell();
  render(true);
  conectar();
}

function recarregar() {
  const alvo = X;

  if (!alvo) {
    return Promise.resolve(false);
  }

  alvo.fila = (alvo.fila || Promise.resolve()).then(() => carregar(alvo), () => carregar(alvo));
  return alvo.fila;
}

async function carregar(alvo) {
  if (X !== alvo) {
    return false;
  }

  const id = alvo.id;
  const [ex, mem, atl, bat, mes, nts, res, conf] = await Promise.all([
    sb.from("exames").select("*").eq("id", id).maybeSingle(),
    sb.from("exame_membros").select("*").eq("exame_id", id),
    sb.from("atletas").select("*").eq("exame_id", id),
    sb.from("baterias").select("*").eq("exame_id", id).order("ordem"),
    sb.from("mesas").select("*").eq("exame_id", id).order("numero"),
    sb.from("notas").select("*").eq("exame_id", id),
    sb.from("resultados").select("*").eq("exame_id", id),
    sb.from("confirmacoes").select("*").eq("exame_id", id)
  ]);

  if (X !== alvo) {
    return false;
  }

  const erro = [ex, mem, atl, bat, mes, nts, res, conf].find(r => r.error);

  if (erro) {
    if (!alvo.ex) {
      alvo.root.innerHTML = `${topoHTML({ voltar: "#/", titulo: "Erro" })}<main class="pagina"><div class="aviso erro">${esc(erroTexto(erro.error))}</div></main>`;
      ligarTopo(alvo.root);
    } else {
      setAoVivo(false);
    }

    return false;
  }

  if (!ex.data) {
    fecharExame();
    toast("Este exame não existe mais ou você não faz parte dele.", "erro");
    location.hash = "#/";
    return false;
  }

  alvo.ex = ex.data;
  alvo.mestre = ex.data.owner_id === alvo.me;
  alvo.membros = mem.data.sort((a, b) => (a.papel === "mestre" ? -1 : b.papel === "mestre" ? 1 : cmpNome(a.nome, b.nome)));
  alvo.atletas = atl.data.sort(cmpAtleta);
  alvo.baterias = ordenarPorAtletas(bat.data, b => alvo.atletas.findIndex(a => a.bateria_id === b.id), (a, b) => a.ordem - b.ordem);
  alvo.mesas = mes.data;
  alvo.notas = Object.fromEntries(nts.data.map(n => [n.atleta_id, n]));
  alvo.resultados = Object.fromEntries(res.data.map(r => [r.atleta_id, r]));
  alvo.confirmacoes = conf.data;

  if (alvo.mestre) {
    const cv = await sb.from("exame_convites").select("*").eq("exame_id", id).order("created_at", { ascending: false });

    alvo.convites = cv.data || [];
  }

  return true;
}

function conectar() {
  const alvo = X;
  const agendar = () => {
    clearTimeout(alvo.agenda);
    alvo.agenda = setTimeout(async () => {
      if (X !== alvo) {
        return;
      }

      if (await recarregar()) {
        render();
      }
    }, 250);
  };

  let canal = sb.channel(`exame-${alvo.id}`, { config: { broadcast: { self: false } } });

  ["atletas", "baterias", "mesas", "notas", "resultados", "exame_membros", "confirmacoes"].forEach(t => {
    canal = canal.on("postgres_changes", { event: "*", schema: "public", table: t, filter: `exame_id=eq.${alvo.id}` }, agendar);
  });

  canal = canal
    .on("postgres_changes", { event: "*", schema: "public", table: "exames", filter: `id=eq.${alvo.id}` }, agendar)
    .on("broadcast", { event: "sync" }, agendar);

  canal.subscribe(st => {
    if (X !== alvo) {
      return;
    }

    setAoVivo(st === "SUBSCRIBED");

    if (st === "SUBSCRIBED") {
      agendar();
    }
  });

  alvo.canal = canal;

  alvo.timer = setInterval(() => {
    if (!document.hidden) {
      agendar();
    }
  }, 20000);

  alvo.aoVoltar = () => {
    if (!document.hidden) {
      agendar();
    }
  };

  document.addEventListener("visibilitychange", alvo.aoVoltar);
}

function avisar() {
  if (X && X.canal) {
    X.canal.send({ type: "broadcast", event: "sync", payload: {} });
  }
}

function setAoVivo(on) {
  if (!X) {
    return;
  }

  X.aoVivo = on;

  const el = $("#aoVivo", X.root);

  if (el) {
    el.className = "ao-vivo" + (on ? " on" : "");
    el.title = on ? "Conectado: as mudanças aparecem na hora" : "Reconectando…";
    el.querySelector("span").textContent = on ? "ao vivo" : "offline";
  }
}

export function minhasMesasAtivas(x = X) {
  return x.mesas.filter(m => m.ativa !== false && m.examinador_id === x.me && ["em_andamento", "pausada"].includes(bateriaDe(m.bateria_id, x)?.status));
}

export function ordenarPorAtletas(lista, primeiro, desempate) {
  const pos = new Map(lista.map(i => [i, primeiro(i)]));
  const p = i => (pos.get(i) < 0 ? Infinity : pos.get(i));

  return [...lista].sort((a, b) => p(a) - p(b) || desempate(a, b));
}

export const bateriaDe = (id, x = X) => x.baterias.find(b => b.id === id);
export const mesaDe = (id, x = X) => x.mesas.find(m => m.id === id);
export const mesasDaBateria = (bid, x = X) => x.mesas.filter(m => m.bateria_id === bid)
  .sort((a, b) => a.numero - b.numero || String(a.created_at).localeCompare(String(b.created_at)));

export const mesasAtivas = (bid, x = X) => mesasDaBateria(bid, x).filter(m => m.ativa !== false);

export const atletasDoGrupo = (mid, x = X) => x.atletas.filter(a => a.mesa_id === mid).sort(cmpAtleta);

export function mesaNaFase(mesaGrupo, fase, x = X) {
  const m = mesaDe(mesaGrupo, x);

  if (!m) {
    return null;
  }

  const ms = mesasAtivas(m.bateria_id, x);
  const i = ms.findIndex(q => q.id === m.id);

  if (i < 0) {
    return null;
  }

  const rot = Math.max(0, bateriaDe(m.bateria_id, x).notas.indexOf(fase));

  return ms[(i + rot) % ms.length];
}

export function grupoNaMesa(mesaId, fase, x = X) {
  const m = mesaDe(mesaId, x);

  if (!m) {
    return null;
  }

  const ms = mesasAtivas(m.bateria_id, x);
  const i = ms.findIndex(q => q.id === m.id);
  const n = ms.length;

  if (i < 0) {
    return null;
  }

  const rot = Math.max(0, bateriaDe(m.bateria_id, x).notas.indexOf(fase));

  return ms[((i - rot) % n + n) % n];
}

export function atletasNaMesaAgora(mesaId, x = X) {
  const m = mesaDe(mesaId, x);
  const b = m && bateriaDe(m.bateria_id, x);
  const g = b ? grupoNaMesa(m.id, b.fase, x) : null;

  return g ? atletasDoGrupo(g.id, x) : [];
}

export const confirmado = (mesaId, fase, x = X) => x.confirmacoes.some(c => c.mesa_id === mesaId && c.fase === fase);

export function pendentes(b, x = X) {
  return mesasAtivas(b.id, x).filter(m => atletasNaMesaAgora(m.id, x).some(a => fazFase(a, b.fase)) && !confirmado(m.id, b.fase, x));
}

export const fazFase = (a, f) => !a.faltou && !(f === "kumite" && semKumite(a.graduacao));

export const atletasDaBateria = (bid, x = X) => x.atletas.filter(a => a.bateria_id === bid);

export function nomeMembro(uid, x = X) {
  if (!uid) {
    return "Sem avaliador";
  }

  const m = x.membros.find(p => p.user_id === uid);

  return m ? (m.nome || m.email) : "Professor removido";
}

const STATUS = {
  preparando: { t: "Aguardando início", c: "" },
  em_andamento: { t: "Em andamento", c: "verde" },
  pausada: { t: "Pausada", c: "ouro" },
  finalizada: { t: "Finalizada", c: "azul" }
};

export const statusTexto = s => STATUS[s]?.t || s;

export const statusHTML = s => `<span class="chip ${STATUS[s]?.c || ""}">${STATUS[s]?.t || s}</span>`;

function montarShell() {
  X.root.innerHTML = `<div id="topoEx"></div>
    <nav class="bnav" aria-label="Seções do exame">${ABAS.map(a => `<a href="#/exame/${X.id}/${a.k}" data-aba="${a.k}">${a.ic}<span>${a.nome}</span><i class="ponto" hidden></i></a>`).join("")}</nav>
    <main class="pagina com-nav" id="conteudo"></main>`;
}

function render(trocouAba = false) {
  if (!X || !X.ex) {
    return;
  }

  const aba = ABAS.find(a => a.k === X.aba) || ABAS[0];

  X.aba = aba.k;
  document.title = `${X.ex.nome} — Exame de Faixa`;

  $("#topoEx", X.root).innerHTML = topoHTML({
    voltar: "#/",
    titulo: X.ex.nome,
    sub: esc([X.ex.data ? fmtData(X.ex.data) : "", X.mestre ? "Professor mestre" : "Professor"].filter(Boolean).join(" · ")),
    extra: `<span id="aoVivo" class="ao-vivo${X.aoVivo ? " on" : ""}"><i></i><span>${X.aoVivo ? "ao vivo" : "offline"}</span></span>`
  });
  ligarTopo(X.root);

  $$(".bnav a", X.root).forEach(a => {
    a.setAttribute("aria-current", a.dataset.aba === aba.k ? "page" : "false");
  });

  const ponto = $('.bnav a[data-aba="fichas"] .ponto', X.root);

  if (ponto) {
    ponto.hidden = !minhasMesasAtivas().length;
  }

  const el = $("#conteudo", X.root);

  const guardados = {};

  if (!trocouAba) {
    $$("[data-k]", el).forEach(i => {
      if (i.dataset.sujo) {
        guardados[i.dataset.k] = i.type === "checkbox" ? i.checked : i.value;
      }
    });
  }

  const ativo = document.activeElement;
  const foco = !trocouAba && ativo && el.contains(ativo) && ativo.dataset.k ? ativo.dataset.k : null;
  let cursor = null;

  try {
    cursor = foco ? [ativo.selectionStart, ativo.selectionEnd] : null;
  } catch (e) { }

  const rolagem = window.scrollY;

  aba.v.render(X, el);

  Object.entries(guardados).forEach(([k, v]) => {
    const i = el.querySelector(`[data-k="${CSS.escape(k)}"]`);

    if (i) {
      if (i.type === "checkbox") {
        i.checked = v;
      } else {
        i.value = v;
      }

      i.dataset.sujo = "1";
      i.dispatchEvent(new Event("restaurado"));
    }
  });

  if (foco) {
    const i = el.querySelector(`[data-k="${CSS.escape(foco)}"]`);

    if (i && !i.disabled) {
      i.focus({ preventScroll: true });

      try {
        if (cursor) {
          i.setSelectionRange(cursor[0], cursor[1]);
        }
      } catch (e) { }
    }
  }

  if (!trocouAba) {
    window.scrollTo(0, rolagem);
  }
}

export function duracao(b, agora = Date.now()) {
  if (!b.iniciada_em) {
    return null;
  }

  const fim = b.finalizada_em ? new Date(b.finalizada_em).getTime() : agora;

  return fmtSeg(Math.max(0, Math.floor((fim - new Date(b.iniciada_em).getTime()) / 1000)));
}

export function fmtSeg(t) {
  const s = Math.round(t);
  const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), seg = Math.floor(s % 60);
  const dd = n => String(n).padStart(2, "0");

  return h ? `${h}:${dd(m)}:${dd(seg)}` : `${dd(m)}:${dd(seg)}`;
}

export function tempoFase(b, f, agora = Date.now()) {
  const base = Number((b.tempos || {})[f] || 0);
  const correndo = b.fase === f && b.fase_desde && !b.finalizada_em && b.status !== "preparando";

  return Math.max(0, base + (correndo ? (agora - new Date(b.fase_desde).getTime()) / 1000 : 0));
}

export const temTempos = b => b.notas.some(f => tempoFase(b, f) > 0);

export const cronFasesHTML = b => b.iniciada_em && temTempos(b)
  ? `<span class="crons-fase">${b.notas.map(f => `<span class="cron-fase ${b.fase === f && !b.finalizada_em ? "atual" : ""}"><small>${{ kihon: "Kihon", kata: "Katá", kumite: "Kumitê" }[f]}</small><b data-cron-fase="${b.id}" data-f="${f}">${fmtSeg(tempoFase(b, f))}</b></span>`).join("")}</span>`
  : "";

export const cronHTML = b => b.iniciada_em
  ? `<span class="cron ${b.finalizada_em ? "parado" : ""}" data-cron="${b.id}" title="${b.finalizada_em ? "Duração da bateria" : "Tempo desde o início"}">⏱ ${duracao(b)}</span>`
  : "";

setInterval(() => {
  if (!X) {
    return;
  }

  document.querySelectorAll("[data-cron]").forEach(el => {
    const b = bateriaDe(el.dataset.cron);

    if (b && !b.finalizada_em) {
      el.textContent = `⏱ ${duracao(b)}`;
    }
  });

  document.querySelectorAll("[data-cron-fase]").forEach(el => {
    const b = bateriaDe(el.dataset.cronFase);

    if (b && !b.finalizada_em && b.fase === el.dataset.f) {
      el.textContent = fmtSeg(tempoFase(b, el.dataset.f));
    }
  });
}, 1000);

document.addEventListener("input", e => {
  if (e.target.dataset && e.target.dataset.k) {
    e.target.dataset.sujo = "1";
  }
}, true);

document.addEventListener("change", e => {
  if (e.target.dataset && e.target.dataset.k) {
    e.target.dataset.sujo = "1";
  }
}, true);
