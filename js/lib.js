// Utilitários compartilhados: Supabase, interface, notas e faixas.

import { SUPABASE_URL, SUPABASE_ANON_KEY, FAIXAS } from "./config.js";

export const configurado = /^https:\/\/.+/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;

export const sb = configurado
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  })
  : null;

// ---------------------------------------------------------------- DOM

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
export const cmpNome = (a, b) => String(a ?? "").localeCompare(String(b ?? ""), "pt-BR", { sensitivity: "base" });

export function iniciais(nome) {
  const p = String(nome || "?").trim().split(/\s+/);

  return ((p[0] || "?")[0] + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

export function fmtData(iso) {
  if (!iso) {
    return "";
  }

  const [a, m, d] = iso.split("-").map(Number);

  return new Date(a, m - 1, d).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
}

export function quando(iso) {
  const s = (Date.now() - new Date(iso)) / 1000;

  if (s < 60) {
    return "agora";
  }

  if (s < 3600) {
    return `há ${Math.floor(s / 60)} min`;
  }

  if (s < 86400) {
    return `há ${Math.floor(s / 3600)} h`;
  }

  return new Date(iso).toLocaleDateString("pt-BR");
}

// ---------------------------------------------------------------- ícones

const svg = d => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICONE = {
  ficha: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'),
  bateria: svg('<rect x="3" y="4" width="7" height="7" rx="1.5"/><rect x="14" y="4" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  atletas: svg('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.8 3 2.6 3.5 5.2"/>'),
  resultado: svg('<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>'),
  exame: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  voltar: svg('<path d="M15 18l-6-6 6-6"/>'),
  editar: svg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  lixo: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>'),
  cadeado: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'),
  mais: svg('<path d="M12 5v14M5 12h14"/>'),
  baixar: svg('<path d="M12 3v12M7 10l5 5 5-5M5 21h14"/>'),
  imprimir: svg('<path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/>'),
  play: svg('<path d="M7 4l13 8-13 8z"/>'),
  pausa: svg('<path d="M8 4v16M16 4v16"/>'),
  check: svg('<path d="M5 12l5 5L20 7"/>'),
  setas: svg('<path d="M7 7h11l-3-3M17 17H6l3 3"/>'),
  sair: svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>'),
  usuario: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>')
};

// ---------------------------------------------------------------- faixas

export function faixaIdx(g) {
  const i = FAIXAS.findIndex(f => norm(f.nome) === norm(g));

  return i < 0 ? 999 : i;
}

export function faixaHTML(g) {
  if (!g) {
    return `<span class="faixa">sem graduação</span>`;
  }

  const f = FAIXAS.find(x => norm(x.nome) === norm(g));

  return `<span class="faixa"><i style="background:${f ? f.cor : "#AAB2C2"}"></i>${esc(g)}</span>`;
}

// "Verde II" -> { base: "Verde", estagio: "II" }
const ESTAGIO = /^(.*?)\s+(I{1,3})$/;

export function separarFaixa(g) {
  const m = ESTAGIO.exec(String(g || "").trim());

  return m ? { base: m[1], estagio: m[2] } : { base: String(g || "").trim(), estagio: "" };
}

// Faixas do cadastro (sem estágio) e quais delas têm estágios.
export const FAIXAS_BASE = FAIXAS.map(f => f.nome).filter(n => !ESTAGIO.test(n));
export const estagiosDe = base => FAIXAS.map(f => separarFaixa(f.nome)).filter(x => x.base === base && x.estagio).map(x => x.estagio);

// Ordem padrão de todas as listas: graduação, depois idade (mais novo primeiro), depois nome.
const idadeOrd = a => (a.idade == null || a.idade === "" ? 999 : Number(a.idade));

export const cmpAtleta = (a, b) => faixaIdx(a.graduacao) - faixaIdx(b.graduacao) || cmpNome(a.graduacao, b.graduacao)
  || idadeOrd(a) - idadeOrd(b) || cmpNome(a.nome, b.nome);
export const ordenarAtletas = lista => [...lista].sort(cmpAtleta);

// ---------------------------------------------------------------- notas

export const COMP = { kihon: "Kihon", kata: "Katá", kumite: "Kumitê", teorica: "Teórica" };
export const FASES = ["kihon", "kata", "kumite"];

// Campos de nota (classe "so-nota"): aceitam só números e uma vírgula, de 0 a 10, até 2 casas.
export function limparNota(txt) {
  let t = String(txt ?? "").replace(/\./g, ",").replace(/[^0-9,]/g, "");
  const i = t.indexOf(",");

  if (i >= 0) {
    t = t.slice(0, i + 1) + t.slice(i + 1).replace(/,/g, "").slice(0, 2);
  }

  t = t.replace(/^0+(?=\d)/, "");

  return t;
}

const notaValida = t => t === "" || (Number(t.replace(",", ".")) <= 10 && !/^10,\d*[1-9]/.test(t));

document.addEventListener("beforeinput", e => {
  const el = e.target;

  if (!el.classList || !el.classList.contains("so-nota") || !e.data) {
    return;
  }

  if (/[^0-9.,]/.test(e.data)) {
    e.preventDefault();
  }
}, true);

document.addEventListener("input", e => {
  const el = e.target;

  if (!el.classList || !el.classList.contains("so-nota")) {
    return;
  }

  const t = limparNota(el.value);

  if (notaValida(t)) {
    el.dataset.ultimaValida = t;

    if (t !== el.value) {
      el.value = t;
    }
  } else {
    el.value = el.dataset.ultimaValida ?? "";
    el.classList.add("treme");
    setTimeout(() => el.classList.remove("treme"), 300);
  }
}, true);

// "8,5" -> 8.5 | "" -> null | inválido -> NaN
export function lerNota(txt) {
  const t = String(txt ?? "").trim().replace(",", ".");

  if (t === "") {
    return null;
  }

  const n = Number(t);

  return Number.isFinite(n) && n >= 0 && n <= 10 ? Math.round(n * 100) / 100 : NaN;
}

export function fmtNota(n) {
  return n == null || n === "" || isNaN(n) ? "" : String(Number(Number(n).toFixed(2))).replace(".", ",");
}

// Mesmo cálculo do banco de dados (para mostrar a prévia na tela).
// Média escrita com as casas decimais do exame (ex.: 1 casa -> "7,8"; 2 casas -> "7,75").
export function fmtMedia(v, ex) {
  if (v == null || v === "" || isNaN(v)) {
    return "";
  }

  return Number(v).toFixed(ex?.casas_decimais ?? 2).replace(".", ",");
}

export function calcularMedia(valores, componentes, minima, casas = 2, arred = "cima") {
  const usadas = componentes.filter(c => COMP[c]);
  const faltam = usadas.filter(c => valores[c] == null || valores[c] === "");

  if (!usadas.length || faltam.length) {
    return { media: null, aprovado: null, faltam };
  }

  const soma = usadas.reduce((s, c) => s + Number(valores[c]), 0);
  // mesmo arredondamento do banco: casas decimais do exame, para cima ou normal
  const f = 10 ** casas;
  const bruto = Math.round(soma * f * 1e6 / usadas.length) / 1e6;
  const media = (arred === "cima" ? Math.ceil(bruto) : Math.round(bruto)) / f;

  return { media, aprovado: media >= Number(minima), faltam: [] };
}

export function regraTexto(ex) {
  const n = ex.componentes.length;

  const casas = ex.casas_decimais ?? 2;
  const arred = (ex.arredondamento ?? "cima") === "cima" ? "para cima" : "arredondamento normal";

  return `Média = (${ex.componentes.map(c => COMP[c]).join(" + ")}) ÷ ${n}, com ${casas} casa${casas > 1 ? "s" : ""} decimal${casas > 1 ? "is" : ""} (${arred}) · aprovado com ${fmtNota(ex.media_minima)} ou mais`;
}

// ---------------------------------------------------------------- scripts sob demanda

const scripts = {};

export function carregarScript(url) {
  if (!scripts[url]) {
    scripts[url] = new Promise((ok, falha) => {
      const sc = document.createElement("script");

      sc.src = url;
      sc.onload = ok;
      sc.onerror = () => {
        delete scripts[url];
        falha(new Error("Não foi possível carregar o gerador de PDF. Verifique a internet."));
      };
      document.head.appendChild(sc);
    });
  }

  return scripts[url];
}

// Confere a senha da conta do mestre antes de uma ação perigosa.
export function pedirSenha({ titulo, texto, ok = "Confirmar", email }) {
  return new Promise(res => {
    let liberado = false;
    const d = modal({
      titulo,
      corpo: `<div class="pilha"><p>${texto}</p>
        <label class="campo">Sua senha<input type="password" id="senhaConf" autocomplete="current-password"></label></div>`,
      acoes: [
        { texto: "Cancelar", classe: "alt" },
        {
          texto: ok,
          classe: "perigo",
          onClick: async dd => {
            const senha = $("#senhaConf", dd).value;

            if (!senha) {
              toast("Digite sua senha.", "erro");
              return false;
            }

            const { error } = await sb.auth.signInWithPassword({ email, password: senha });

            if (error) {
              toast(/Invalid login/i.test(error.message) ? "Senha incorreta." : erroTexto(error), "erro");
              $("#senhaConf", dd).select();
              return false;
            }

            liberado = true;
          }
        }
      ],
      aoAbrir: dd => setTimeout(() => $("#senhaConf", dd).focus(), 50)
    });

    d.addEventListener("close", () => res(liberado));
  });
}

// ---------------------------------------------------------------- avisos

let toastBox;

export function toast(msg, tipo = "ok") {
  if (!toastBox) {
    toastBox = document.createElement("div");
    toastBox.className = "toasts";
    toastBox.setAttribute("role", "status");
    toastBox.setAttribute("aria-live", "polite");
    document.body.appendChild(toastBox);
  }

  while (toastBox.children.length >= 3) {
    toastBox.firstElementChild.remove();
  }

  const t = document.createElement("div");

  t.className = "toast " + tipo;
  t.textContent = msg;
  toastBox.appendChild(t);
  setTimeout(() => t.classList.add("sai"), tipo === "erro" ? 5200 : 2800);
  setTimeout(() => t.remove(), tipo === "erro" ? 5600 : 3200);
}

export function erroTexto(e) {
  const m = String(e?.message || e || "");

  if (/Failed to fetch|NetworkError|Load failed|network/i.test(m)) {
    return "Sem conexão com a internet. Tente de novo.";
  }

  if (/Invalid login credentials/i.test(m)) {
    return "E-mail ou senha incorretos.";
  }

  if (/Email not confirmed/i.test(m)) {
    return "Confirme seu e-mail pelo link que enviamos antes de entrar.";
  }

  if (/User already registered/i.test(m)) {
    return "Já existe uma conta com esse e-mail.";
  }

  if (/Password should be at least/i.test(m)) {
    return "A senha precisa ter pelo menos 6 caracteres.";
  }

  if (/row-level security|permission denied/i.test(m)) {
    return "Você não tem permissão para fazer isso.";
  }

  if (/relation .* does not exist|Could not find the (table|function)/i.test(m)) {
    return "O banco de dados ainda não foi configurado (rode o schema.sql no Supabase).";
  }

  if (/JWT|session/i.test(m)) {
    return "Sua sessão expirou. Entre de novo.";
  }

  return m || "Algo deu errado.";
}

// ---------------------------------------------------------------- janelas

export function modal({ titulo, corpo, acoes = [], largo = false, aoAbrir }) {
  const d = document.createElement("dialog");

  d.className = "modal" + (largo ? " largo" : "");
  d.innerHTML = `<div class="modal-topo"><h2>${esc(titulo)}</h2>
      <button type="button" class="ic-btn" data-fechar aria-label="Fechar">✕</button></div>
    <div class="modal-corpo">${corpo}</div>
    ${acoes.length ? `<div class="modal-acoes">${acoes.map((a, i) => `<button type="button" class="btn ${a.classe || ""}" data-acao="${i}">${a.texto}</button>`).join("")}</div>` : ""}`;

  document.body.appendChild(d);
  d.addEventListener("close", () => d.remove());
  d.querySelector("[data-fechar]").onclick = () => d.close();
  d.addEventListener("click", e => {
    if (e.target === d) {
      d.close();
    }
  });

  acoes.forEach((a, i) => {
    d.querySelector(`[data-acao="${i}"]`).onclick = async ev => {
      if (!a.onClick) {
        return d.close();
      }

      const r = await comBotao(ev.currentTarget, () => a.onClick(d));

      if (r !== false) {
        d.close();
      }
    };
  });

  d.showModal();

  if (aoAbrir) {
    aoAbrir(d);
  }

  return d;
}

export function confirmar(html, { titulo = "Confirmar", ok = "Confirmar", perigo = false } = {}) {
  return new Promise(res => {
    let r = false;
    const d = modal({
      titulo,
      corpo: `<p>${html}</p>`,
      acoes: [
        { texto: "Cancelar", classe: "alt" },
        {
          texto: ok,
          classe: perigo ? "perigo" : "",
          onClick: () => {
            r = true;
          }
        }
      ]
    });

    d.addEventListener("close", () => res(r));
  });
}

export async function comBotao(btn, fn) {
  if (!btn || btn.disabled) {
    return;
  }

  btn.disabled = true;
  btn.classList.add("ocupado");

  try {
    return await fn();
  } catch (e) {
    toast(erroTexto(e), "erro");
    return false;
  } finally {
    btn.disabled = false;
    btn.classList.remove("ocupado");
  }
}
