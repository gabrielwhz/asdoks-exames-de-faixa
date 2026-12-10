# Exame de Faixa — passo a passo

Site para exames de faixa ao vivo: o professor mestre cria o exame, convida professores, monta as baterias e controla tudo; os examinadores lançam as notas nas fichas virtuais e todos veem na hora.

Tudo roda de graça: **Supabase** (banco de dados, login e tempo real) + **GitHub Pages** (o site).

---

## 1. Criar o projeto no Supabase (novo, separado do Shiai Manager)

1. Em https://supabase.com → **New project**. Dê um nome (ex.: `exame-faixa`), crie uma senha do banco e escolha a região **South America (São Paulo)**.
2. Espere o projeto ficar pronto (1 a 2 minutos).

> Use um projeto **novo**. O plano gratuito permite 2 projetos ativos, então o Shiai Manager continua funcionando no dele.

## 2. Criar as tabelas

1. No projeto novo: **SQL Editor → New query**.
2. Cole o conteúdo inteiro de `sql/schema.sql` e clique em **Run**.
3. Deve aparecer "Success". Pode rodar de novo no futuro se eu mandar uma versão nova: ele não apaga dados.
4. Se aparecer "Você não tem permissão" no site, rode o `schema.sql` mais atual de novo: ele libera as tabelas para o site (desde 2026 o Supabase não faz isso sozinho).

## 3. Ligar o site ao Supabase

1. No Supabase: **Project Settings → API** (ou **Data API**).
2. Copie a **Project URL** e a chave **anon public**.
3. Abra `js/config.js` e cole nos dois lugares indicados.

A chave anon pode ficar no site: quem protege os dados são as regras do banco (cada professor só vê os exames de que participa).

## 4. Publicar no GitHub Pages

1. Crie um repositório novo no GitHub (ex.: `exame-faixa`) e envie todos os arquivos desta pasta (a pasta `sql` é opcional).
2. No repositório: **Settings → Pages → Source: Deploy from a branch → main / (root) → Save**.
3. Em 1 a 2 minutos o site fica em `https://SEU-USUARIO.github.io/exame-faixa/`.

## 5. Ajustar o login no Supabase

1. **Authentication → URL Configuration**:
   - **Site URL**: o endereço do seu site (ex.: `https://SEU-USUARIO.github.io/exame-faixa/`).
   - **Redirect URLs**: adicione o mesmo endereço.
2. (Opcional, mais prático) **Authentication → Sign In / Providers → Email**: desligue **Confirm email**. Assim o professor cria a conta e já entra, sem esperar e-mail. O e-mail gratuito do Supabase tem limite baixo de envios por hora.

## 6. Usar no celular como aplicativo

Antes de virar APK, o site já pode ser instalado:

- **Android (Chrome):** abra o site → menu ⋮ → **Adicionar à tela inicial / Instalar app**.
- **iPhone (Safari):** abra o site → botão Compartilhar → **Adicionar à Tela de Início**.

Ele abre em tela cheia, com ícone próprio.

---

## Como funciona no dia do exame

1. **Mestre** cria o exame (aba inicial → *Criar exame*) e define a regra da média (quais notas entram e a média mínima).
2. **Mestre** convida os professores pelo e-mail da conta deles (aba **Exame**). Eles aceitam na tela inicial.
3. **Todos** cadastram seus alunos na aba **Atletas**: nome completo, idade, graduação, nota da prova teórica e professor (vem com o nome da conta, com opção de *alterar*).
4. **Mestre** abre **Baterias → Gerar baterias**:
   - marca **quais graduações** entram nesta bateria (ex.: Amarela e Laranja juntas);
   - define **quantos atletas** cabem na bateria (se os atletas marcados passarem do limite, o sistema cria mais de uma bateria, com tamanhos equilibrados);
   - marca os **avaliadores** (cada um fica numa mesa fixa).
   Os grupos são calculados sozinhos: atletas da bateria ÷ avaliadores (ex.: 50 ÷ 10 = grupos de 5). Confere a prévia, cria, e repete para as outras graduações.
5. **Mestre** abre a bateria e toca em **Iniciar**. Rodada 1: **Kihon** — cada grupo está na sua mesa e todos os grupos são avaliados ao mesmo tempo.
6. **Examinadores** abrem a aba **Fichas**: aparece o grupo que está na mesa deles e só o campo da nota da rodada atual. Digitam e passam para o próximo atleta; a nota é salva e aparece para todos.
7. **Mestre** toca em **Girar grupos → Katá**: todos os grupos andam uma mesa (o Grupo 1 vai para a Mesa 2, o Grupo 2 para a Mesa 3… e o último volta para a Mesa 1). As fichas de todos os celulares trocam sozinhas. Depois, **Girar grupos → Kumitê**. Assim cada atleta é avaliado por 3 examinadores diferentes (com 3 mesas ou mais).
8. **Mestre** controla ao vivo:
   - pausa e retoma (pausada, ninguém lança nota);
   - volta uma rodada, se girou cedo demais;
   - toca num atleta para trocar de grupo, marcar falta ou corrigir qualquer nota (aparece quem deu cada nota);
   - troca o examinador de uma mesa.
   A tabela **Rodízio** mostra em que mesa e com qual examinador cada grupo fica em cada rodada.
9. **Mestre** toca em **Finalizar bateria**: o sistema calcula as médias e mostra aprovados e reprovados na aba **Resultados**, para todos os professores. Se uma nota for corrigida depois, o resultado é recalculado sozinho. *Reabrir* volta a bateria para lançamento.

O indicador **AO VIVO** no topo mostra que o aparelho está recebendo as mudanças na hora. Se a internet cair, ele vira *offline* e volta a sincronizar sozinho.

## Personalizar

- **Faixas e cores:** `js/config.js` (lista `FAIXAS`, na ordem do exame).
- **Nome do app:** `APP_NOME` em `js/config.js` e o `<title>` do `index.html`.

## Bom saber

- O Supabase gratuito **pausa o projeto após 7 dias sem uso**. Antes de um exame, abra o site uns dias antes; se estiver pausado, entre no painel do Supabase e clique em *Restore*.
- Teste com 2 celulares antes do exame real (um como mestre, outro como professor).
