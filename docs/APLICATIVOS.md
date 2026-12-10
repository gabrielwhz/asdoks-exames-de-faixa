# Aplicativos do Exame de Faixa (Android, iPhone, Windows e macOS)

Os aplicativos **abrem o mesmo site** publicado no GitHub Pages, dentro de uma janela própria, com ícone e tela cheia.
Por isso eles são exatamente iguais ao site: mesmo login, mesmo banco (Supabase), mesmas permissões e tudo ao vivo.

- Mudou algo no site? Os apps já mostram a mudança na próxima vez que abrirem. **Não precisa gerar os apps de novo.**
- Só é preciso gerar de novo se você mexer na pasta `app/`.
- Os apps precisam de internet (como o site). Sem conexão aparece a tela "Sem conexão" com o botão "Tentar de novo".
- **Baixar PDF:** no computador, o app pergunta onde salvar. No celular, abre a janela de salvar/compartilhar (salvar em Arquivos, mandar no WhatsApp etc.).

---

## 1. Gerar os aplicativos (uma vez)

Os instaladores são gerados de graça pelo próprio GitHub (GitHub Actions), porque compilar para Android, iPhone, Windows e Mac exige ferramentas de cada sistema.

1. Copie para o seu repositório do site as pastas **`app/`** e **`.github/`** (a `.github` começa com ponto; no Windows ela pode ficar escondida, ative "Itens ocultos" no Explorador).
2. Faça commit e push.
3. No GitHub, abra a aba **Actions**. Se aparecer um aviso para ativar os workflows, clique em ativar.
4. O workflow **"Gerar aplicativos"** começa sozinho depois do push (ou clique nele e em **Run workflow**). Leva de 10 a 20 minutos.
5. Quando terminar (bolinha verde), vá na página inicial do repositório → **Releases** (lado direito) → **Aplicativos Exame de Faixa**. Lá estão os 4 arquivos:
   - `Exame-de-Faixa-Android.apk`
   - `Exame-de-Faixa-iPhone.ipa`
   - `Exame-de-Faixa-win-x64.exe`
   - `Exame-de-Faixa-mac-universal.dmg`

O endereço do site é descoberto sozinho (`https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`).
Se o site estiver em outro endereço (domínio próprio, por exemplo), crie em **Settings → Secrets and variables → Actions → aba Variables** uma variável **`SITE_URL`** com o endereço completo e rode o workflow de novo.

---

## 2. Instalar em cada aparelho

### Android (APK)
1. No celular, abra a página do Release e baixe `Exame-de-Faixa-Android.apk`.
2. Toque no arquivo baixado. Se pedir, permita **"Instalar apps desconhecidos"** para o navegador/Arquivos.
3. Se o Play Protect avisar, toque em **"Mais detalhes → Instalar mesmo assim"** (o aviso aparece porque o app não está na Play Store).

### Windows (.exe)
1. Baixe e abra `Exame-de-Faixa-win-x64.exe`.
2. Se aparecer "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo** (o aviso aparece porque o app não tem certificado pago).
3. Siga o instalador. Fica um atalho na Área de Trabalho.

### macOS (.dmg)
1. Baixe e abra `Exame-de-Faixa-mac-universal.dmg` e arraste o app para **Aplicativos**. Funciona em Mac Intel e Apple Silicon (M1, M2, M3…).
2. Na primeira vez, o Mac bloqueia por não ser da App Store. Vá em **Ajustes do Sistema → Privacidade e Segurança**, role até o aviso do "Exame de Faixa" e clique em **Abrir Mesmo Assim**.
3. Se aparecer que o app está "danificado", abra o **Terminal** e rode:
   `xattr -cr "/Applications/Exame de Faixa.app"`
   e abra de novo.

### iPhone e iPad (.ipa)
A Apple só deixa instalar apps de fora da App Store com uma assinatura da Apple. As opções são:

- **Mais simples e sem prazo (recomendado):** abra o site no **Safari** → botão **Compartilhar** → **Adicionar à Tela de Início**. Fica com ícone, abre em tela cheia e funciona igual ao app. Nunca expira.
- **Com o arquivo .ipa e um Apple ID gratuito:** instale com o **Sideloadly** (Windows ou Mac, gratuito) ou **AltStore**: conecte o iPhone no computador, arraste o `.ipa` para o Sideloadly e entre com seu Apple ID. No iPhone, ative o **Modo de Desenvolvedor** (Ajustes → Privacidade e Segurança) e confie no perfil em Ajustes → Geral → VPN e Gerenciamento de Dispositivos.
  Com Apple ID gratuito, o app **para de abrir depois de 7 dias** e precisa ser reinstalado (o Sideloadly/AltStore faz isso de novo).
- **Sem prazo de 7 dias:** só com a conta de desenvolvedor da Apple (US$ 99 por ano). Com ela dá para distribuir pelo TestFlight para até 10.000 pessoas.

---

## 3. Bom saber

- **Avisos de segurança** (Android, Windows e Mac) são normais em apps instalados fora das lojas e sem certificado pago. O app não pede nenhuma permissão especial.
- **Login:** o app usa a mesma conta do site. Recomendado deixar **Confirm email desligado** no Supabase (Authentication → Sign In / Providers → Email), porque links de e-mail abrem no navegador e não no app.
- **Repositório privado:** o GitHub dá 2.000 minutos grátis por mês e o Mac conta 10 vezes (uma geração completa usa cerca de 200 a 300 minutos). Repositório público: grátis e sem limite.
- **Estrutura da pasta `app/`:**
  - `mobile/` — Android e iPhone (Capacitor). `configurar.js` grava o endereço do site.
  - `desktop/` — Windows e macOS (Electron). `main.js` abre o site; `offline.html` é a tela sem conexão.

E na raiz: `.github/workflows/aplicativos.yml`, a receita que o GitHub usa para gerar os 4 instaladores.
