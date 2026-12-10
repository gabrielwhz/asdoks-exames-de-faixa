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

1. **Mestre** cria o exame e define a regra da média: quais notas entram, a média mínima, quantas casas decimais (1 ou 2) e o arredondamento (sempre para cima ou normal). O padrão é 1 casa, para cima: 7,75 → 7,8 · 7,25 → 7,3 · 8,48 → 8,5.
2. **Mestre** convida os professores pelo e-mail da conta deles (aba **Exame**). Eles aceitam na tela inicial.
3. **Todos** cadastram seus alunos na aba **Atletas**: nome completo, idade, graduação (lista; Verde e Roxa pedem também o estágio: lisa, I, II ou III), nota da prova teórica e professor (vem com o nome da conta, com opção de *alterar*). Para cadastrar vários de uma vez, use **Importar lista** e cole a lista (do WhatsApp, Word ou Excel), uma linha por atleta: *Nome - Idade - Faixa - Nota Teórica* (a nota pode ficar de fora). As listas aparecem sempre por graduação, depois idade, depois nome. O botão **Baixar PDF** gera a lista.
4. **Mestre** abre **Baterias → Gerar baterias** (só o mestre vê essa aba):
   - marca quais **graduações** entram na bateria;
   - marca quais **notas** a bateria avalia (ex.: faixa branca sem Kumitê);
   - define quantos **atletas** cabem na bateria;
   - marca os **avaliadores** (cada um fica numa mesa fixa).
   Os grupos são calculados sozinhos: atletas ÷ avaliadores. Confere a prévia, cria, e repete para as outras graduações.
5. **Mestre** abre a bateria e toca em **Iniciar**. Rodada 1: cada grupo está na sua mesa. O **cronômetro** da bateria começa nessa hora e para quando ela for finalizada. Se faltar um avaliador, use **Desativar mesa**: ela sai do rodízio e os atletas do grupo dela vão para as outras mesas.
6. **Avaliadores** abrem **Fichas**: aparece o grupo que está na mesa deles e só a nota da rodada atual. O campo aceita só números de 0 a 10 (com vírgula). Depois de preencher todos, tocam em **Confirmar notas**. Se errarem, tocam em **Corrigir** antes do giro.
7. Os grupos giram sempre para a próxima mesa (1 → 2 → 3 → 4 → 1). **Mestre** só consegue **Girar grupos** quando todas as mesas confirmaram. Na última rodada aparece **Finalizar bateria**, que também exige todas as confirmações. Se o celular de um avaliador falhar, o mestre pode usar **Confirmar pela mesa**.
8. **Mestre** também pode pausar, voltar uma rodada, trocar avaliador, trocar atleta de grupo, marcar falta e corrigir qualquer nota. **Apagar** ou **Reiniciar** uma bateria pede a senha da conta do mestre. Reiniciar zera notas, confirmações, faltas, resultados e cronômetro, mas mantém os atletas nos mesmos grupos.
9. Ao finalizar, as médias aparecem em **Resultados** para todos (média só com as notas daquela bateria + teórica, arredondada como foi definido no exame). O gráfico **Tempo das baterias** (em Resultados e em Baterias) mostra quanto durou cada uma, o total e a média. O botão **Baixar PDF** gera o resultado. Quando **todas** as baterias estiverem finalizadas, o botão **Baixar fichas preenchidas** gera a ficha oficial da FBKI de cada atleta, com notas, avaliadores, média e aprovado/reprovado marcados.

O indicador **AO VIVO** no topo mostra que o aparelho está recebendo as mudanças na hora. Se a internet cair, ele vira *offline* e volta a sincronizar sozinho.

## Personalizar

- **Faixas e cores:** `js/config.js` (lista `FAIXAS`, na ordem do exame; estágios escritos como "Verde I", "Verde II"…).
- **Nome do app:** `APP_NOME` em `js/config.js` e o `<title>` do `index.html`.

## Bom saber

- O Supabase gratuito **pausa o projeto após 7 dias sem uso**. Antes de um exame, abra o site uns dias antes; se estiver pausado, entre no painel do Supabase e clique em *Restore*.
- Teste com 2 celulares antes do exame real (um como mestre, outro como professor).
