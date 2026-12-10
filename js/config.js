// =====================================================================
// CONFIGURAÇÃO — preencha com os dados do SEU projeto do Supabase
// Supabase > Project Settings > API (ou Data API)
// =====================================================================

export const SUPABASE_URL = "https://bfemarfuiuqmgogmpesd.supabase.co";        // ex.: https://abcdefgh.supabase.co
export const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJmZW1hcmZ1aXVxbWdvZ21wZXNkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY4NjIzMDEsImV4cCI6MjExMjQzODMwMX0.9XOQjEbpQFFoA5BCJGVXZiWGlLZNWt3euGt7TcBv09M"; // chave "anon public" (pode ficar no site)

export const APP_NOME = "Exame de Faixa";

// Graduações na ordem do exame (usadas no cadastro, na ordenação das listas e nas baterias).
// Estágios (I, II, III) aparecem no cadastro como opção da faixa lisa correspondente.
export const FAIXAS = [
  { nome: "Branca", cor: "#FFFFFF" },
  { nome: "Amarela", cor: "#F2C200" },
  { nome: "Vermelha", cor: "#D12A3A" },
  { nome: "Laranja", cor: "#F07D16" },
  { nome: "Verde", cor: "#1E8A55" },
  { nome: "Verde I", cor: "#1E8A55" },
  { nome: "Verde II", cor: "#1E8A55" },
  { nome: "Verde III", cor: "#1E8A55" },
  { nome: "Roxa", cor: "#6B3FA0" },
  { nome: "Roxa I", cor: "#6B3FA0" },
  { nome: "Roxa II", cor: "#6B3FA0" },
  { nome: "Roxa III", cor: "#6B3FA0" },
  { nome: "Marrom", cor: "#7A4A22" },
  { nome: "Preta", cor: "#111111" }
];
