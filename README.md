<div align="center">

<img src="img/logo.svg" width="96" height="96" alt="Exame de Faixa">

# Exame de Faixa

**Sistema para exames de graduação de karatê em tempo real.**
Vários professores conectados no mesmo exame, fichas virtuais, rodízio entre mesas, médias automáticas e emissão das fichas oficiais da federação.

[Instalação](docs/INSTALACAO.md) · [Uso no dia do exame](docs/USO.md) · [Aplicativos](docs/APLICATIVOS.md)

</div>

---

## Visão geral

O professor mestre cria o exame, convida outros professores e cada um cadastra os próprios alunos. No dia do exame, os atletas são divididos em baterias e grupos, os grupos giram entre as mesas de avaliação e cada avaliador lança as notas pelo celular. Tudo aparece ao vivo para todos os professores e, ao final, o sistema calcula as médias e gera os resultados e as fichas oficiais preenchidas em PDF.

| Baterias (mestre) | Fichas (avaliador) |
| --- | --- |
| ![Controle da bateria](docs/imagens/bateria.png) | ![Ficha virtual no celular](docs/imagens/fichas.png) |

| Atletas | Resultados |
| --- | --- |
| ![Lista de atletas](docs/imagens/atletas.png) | ![Resultados e tempo das baterias](docs/imagens/resultados.png) |

## Funcionalidades

**Exame e equipe**
- Exames com professor mestre e professores convidados por e-mail.
- Regra da média configurável: notas que entram (Kihon, Katá, Kumitê e prova teórica), média mínima, casas decimais e arredondamento.

**Atletas**
- Cadastro com graduação e estágios (Verde e Roxa I, II, III), idade, nota teórica e professor.
- Importação de listas coladas do WhatsApp, Word ou Excel, com conferência antes de importar.
- Ordenação padrão por graduação, idade e nome. Lista exportável em PDF.

**Baterias e rodízio**
- Geração automática por graduações escolhidas, limite de atletas e avaliadores disponíveis.
- Notas avaliadas por bateria (ex.: faixa branca sem Kumitê).
- Rodízio crescente entre mesas fixas (1 → 2 → 3 → … → 1), com tabela do rodízio.
- Pausar, voltar rodada, trocar atleta de grupo, marcar falta, trocar avaliador, desativar mesa.
- Reiniciar e apagar bateria protegidos pela senha do mestre.
- Cronômetro por bateria e gráfico com o tempo de cada uma.

**Fichas virtuais**
- Cada avaliador vê apenas o grupo da sua mesa e apenas a nota da rodada atual.
- Campo de nota restrito a números de 0 a 10.
- Confirmação obrigatória de cada mesa antes de girar ou finalizar.

**Resultados**
- Médias calculadas no banco ao finalizar a bateria e recalculadas automaticamente após correções.
- Resultados visíveis para todos, com filtros e exportação em PDF.
- Fichas oficiais da FBKI preenchidas (notas, avaliadores, média, "exame para" e aprovação), geradas a partir dos modelos da federação.

**Plataformas**
- Site responsivo, instalável na tela inicial do celular.
- Aplicativos para Android (APK), iPhone (IPA), Windows e macOS gerados automaticamente pelo GitHub Actions.

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Interface | HTML, CSS e JavaScript (módulos ES), sem etapa de build |
| Banco, login e tempo real | [Supabase](https://supabase.com) (PostgreSQL, Auth, Realtime, RLS) |
| Hospedagem | GitHub Pages |
| PDFs | [jsPDF](https://github.com/parallax/jsPDF) e jsPDF-AutoTable |
| Celular | [Capacitor](https://capacitorjs.com) |
| Computador | [Electron](https://www.electronjs.org) e electron-builder |

## Estrutura

```
.
├── index.html               Página única do site
├── manifest.webmanifest     Instalação como app (PWA)
├── css/app.css              Estilos
├── js/
│   ├── config.js            Supabase, nome do app e faixas
│   ├── app.js               Login, rotas e tela inicial
│   ├── exame.js             Estado do exame, tempo real e rodízio
│   ├── v-fichas.js          Aba Fichas (avaliadores)
│   ├── v-baterias.js        Aba Baterias (mestre)
│   ├── v-atletas.js         Aba Atletas e importação de listas
│   ├── v-resultados.js      Aba Resultados
│   ├── v-exame.js           Aba Exame: equipe, convites e ajustes
│   ├── form-exame.js        Formulário de dados e regras do exame
│   ├── grafico-tempos.js    Gráfico de tempo das baterias
│   ├── pdf.js               PDFs de listas e resultados
│   ├── fichas-pdf.js        Fichas oficiais preenchidas
│   ├── fichas-modelos.js    Modelos das fichas da federação
│   └── lib.js               Utilidades, ícones, notas e janelas
├── img/                     Logos e ícones
├── database/schema.sql      Banco completo: tabelas, regras de acesso e funções
├── app/
│   ├── mobile/              Projeto Capacitor (Android e iPhone)
│   └── desktop/             Projeto Electron (Windows e macOS)
├── docs/                    Instalação, uso e aplicativos
└── .github/workflows/       Geração automática dos aplicativos
```

## Como começar

1. Crie um projeto no Supabase e rode [`database/schema.sql`](database/schema.sql).
2. Preencha a URL e a chave pública do Supabase em [`js/config.js`](js/config.js).
3. Publique o repositório no GitHub Pages.

O passo a passo completo está em [docs/INSTALACAO.md](docs/INSTALACAO.md).

## Segurança

- Todas as tabelas usam Row Level Security: cada professor só acessa os exames de que participa.
- Lançamento de notas, confirmações, rodízio e cálculo de médias são validados no banco, não apenas na interface.
- Ações destrutivas (apagar ou reiniciar bateria) exigem a senha do professor mestre.

## Licença

Distribuído sob a licença MIT. Veja [LICENSE](LICENSE).
