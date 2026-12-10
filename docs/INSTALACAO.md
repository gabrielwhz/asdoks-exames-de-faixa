# Instalação

O sistema roda inteiro em serviços gratuitos: **Supabase** (banco de dados, login e tempo real) e **GitHub Pages** (site).

## 1. Projeto no Supabase

1. Em [supabase.com](https://supabase.com), clique em **New project**.
2. Dê um nome (ex.: `exame-faixa`), crie uma senha para o banco e escolha a região **South America (São Paulo)**.
3. Aguarde o projeto ficar pronto (1 a 2 minutos).

> Use um projeto exclusivo para o Exame de Faixa. O plano gratuito permite dois projetos ativos.

## 2. Banco de dados

1. No projeto, abra **SQL Editor → New query**.
2. Cole o conteúdo de [`database/schema.sql`](../database/schema.sql) e clique em **Run**.
3. O resultado esperado é `Success. No rows returned`.

O arquivo pode ser executado novamente a qualquer momento: ele cria apenas o que falta e atualiza funções e regras, sem apagar dados. Sempre que houver uma versão nova do `schema.sql`, basta rodá-la por cima.

## 3. Ligar o site ao Supabase

1. No Supabase, abra **Project Settings → API** (ou **Data API**).
2. Copie a **Project URL** e a chave **anon public** (ou **publishable**).
3. Cole os dois valores em [`js/config.js`](../js/config.js):

```js
export const SUPABASE_URL = "https://abcdefgh.supabase.co";
export const SUPABASE_ANON_KEY = "eyJhbGciOi...";
```

A chave anon é pública por natureza. Quem protege os dados são as regras de acesso (RLS) do banco: cada professor só vê os exames de que participa.

## 4. Publicar no GitHub Pages

1. Envie os arquivos para um repositório no GitHub.
2. Em **Settings → Pages**, escolha **Deploy from a branch → main → / (root)** e salve.
3. Em 1 a 2 minutos o site estará em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

## 5. Login

No Supabase, em **Authentication → URL Configuration**:

- **Site URL:** o endereço do site publicado.
- **Redirect URLs:** adicione o mesmo endereço.

Recomendado: em **Authentication → Sign In / Providers → Email**, desligue **Confirm email**. Assim o professor cria a conta e já entra, sem depender do envio de e-mail (o plano gratuito tem limite baixo de envios por hora).

## 6. Instalar no celular sem loja

- **Android (Chrome):** menu ⋮ → **Instalar app** / **Adicionar à tela inicial**.
- **iPhone (Safari):** **Compartilhar → Adicionar à Tela de Início**.

Para gerar os instaladores (APK, IPA, Windows e macOS), veja [APLICATIVOS.md](APLICATIVOS.md).

## Personalização

| O quê | Onde |
| --- | --- |
| Faixas, ordem e cores | `FAIXAS` em `js/config.js` (estágios escritos como "Verde I", "Verde II"…) |
| Nome do app | `APP_NOME` em `js/config.js` e `<title>` no `index.html` |
| Modelos das fichas da federação | `js/fichas-modelos.js` |

## Manutenção

- O Supabase gratuito **pausa o projeto após 7 dias sem uso**. Abra o site alguns dias antes do exame; se estiver pausado, clique em **Restore** no painel do Supabase.
- Faça um teste com dois aparelhos (um como mestre e outro como professor) antes do exame real.
- Se o site mostrar "Você não tem permissão", rode o `database/schema.sql` mais recente.
