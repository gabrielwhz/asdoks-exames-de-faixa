# Uso no dia do exame

## Papéis

| Papel | O que faz |
| --- | --- |
| **Professor mestre** | Cria o exame, convida professores, monta e controla as baterias, corrige notas, finaliza e emite resultados e fichas. |
| **Professor convidado** | Cadastra os próprios alunos e, quando é avaliador de uma mesa, lança as notas nas fichas. Vê todos os atletas, notas e resultados. |

## 1. Criar o exame

Na tela inicial, **Criar exame**. Defina nome, data, local e a regra da média:

- **Notas que entram na média:** Kihon, Katá, Kumitê e Prova teórica.
- **Média mínima** para aprovação.
- **Casas decimais** (1 ou 2) e **arredondamento** (sempre para cima ou normal).
  Padrão: 1 casa, sempre para cima → 7,75 vira 7,8 · 7,25 vira 7,3 · 8,48 vira 8,5.

A aprovação é decidida pela média já arredondada. Mudar a regra depois recalcula os resultados já emitidos.

## 2. Convidar professores

Aba **Exame → Convidar professor**, pelo e-mail da conta. O convite aparece na tela inicial do professor convidado.

## 3. Cadastrar atletas

Aba **Atletas**:

- **Um por vez:** nome completo, idade, graduação (Verde e Roxa pedem o estágio: lisa, I, II ou III), nota da prova teórica e professor (preenchido com o nome da conta, com opção de alterar).
- **Vários de uma vez:** **Importar lista** e cole uma linha por atleta, como em mensagens do WhatsApp, Word ou colunas do Excel:

```
João Davi Ferreira Macedo - 6 anos - Laranja - 8,5
Ayala Passos Lima - 11 anos - Branca - 9
```

A conferência mostra em vermelho as linhas que não foram entendidas e ignora nomes já cadastrados.

Todas as listas seguem a ordem **graduação → idade → nome**. **Baixar PDF** gera a lista atual.

## 4. Montar as baterias (mestre)

Aba **Baterias → Gerar baterias**:

1. Marque as **graduações** da bateria (pode juntar mais de uma).
2. Marque as **notas avaliadas** (ex.: faixa branca sem Kumitê).
3. Informe o **máximo de atletas** da bateria. Se os atletas marcados passarem do limite, o sistema cria baterias equilibradas.
4. Marque os **avaliadores**. Cada um fica numa mesa fixa.

Os grupos são calculados automaticamente: atletas ÷ avaliadores. Confira a prévia, crie e repita para as demais graduações.

## 5. Rodízio

- Ao **Iniciar**, cada grupo começa na mesa de mesmo número e o **cronômetro** dispara.
- A cada **Girar grupos**, todos os grupos avançam uma mesa em ordem crescente (1 → 2 → 3 → 4 → 1). Assim cada atleta é avaliado por avaliadores diferentes em cada nota.
- A tabela **Rodízio** mostra em qual mesa e com qual avaliador cada grupo fica em cada rodada.
- **Desativar mesa** tira uma mesa do rodízio e distribui os atletas dela entre os outros grupos. **Reativar** devolve a mesa.

## 6. Fichas (avaliadores)

Aba **Fichas**: aparece o grupo que está na mesa do avaliador e somente a nota da rodada atual.

- O campo aceita apenas números de 0 a 10, com vírgula.
- A nota é salva ao passar para o próximo atleta e aparece para todos na hora.
- Com todas preenchidas, toque em **Confirmar notas**. Para corrigir antes do giro, toque em **Corrigir**.

O mestre só consegue girar e finalizar quando **todas as mesas confirmaram**. Se o aparelho de um avaliador falhar, o mestre pode usar **Confirmar pela mesa**.

## 7. Controle da bateria (mestre)

| Ação | Efeito |
| --- | --- |
| Pausar / Retomar | Bloqueia e libera o lançamento de notas. |
| Voltar rodada | Devolve os grupos para a mesa anterior. |
| Tocar no atleta | Troca de grupo, marca falta e corrige qualquer nota (mostra quem deu cada nota). |
| Avaliador da mesa | Troca quem avalia aquela mesa. |
| Reiniciar bateria | Apaga notas, confirmações, faltas, resultados e cronômetro. Mantém os atletas nos grupos. Pede a senha do mestre. |
| Apagar bateria | Devolve os atletas para "Sem bateria". Pede a senha do mestre. |

## 8. Resultados

Ao **Finalizar bateria**, as médias aparecem na aba **Resultados** para todos os professores.

- Filtros por professor e por nome.
- Gráfico **Tempo das baterias** com o tempo de cada bateria, total e média.
- **Baixar PDF:** resultado de todas as baterias finalizadas.
- **Baixar fichas preenchidas:** quando todas as baterias estiverem finalizadas, gera a ficha oficial da FBKI de cada atleta, com notas, avaliadores, média, "exame para" e aprovado/reprovado marcados. Respeita o filtro de professor.

O indicador **AO VIVO** no topo confirma que o aparelho está recebendo as mudanças em tempo real. Sem internet ele mostra *offline* e volta a sincronizar sozinho.
