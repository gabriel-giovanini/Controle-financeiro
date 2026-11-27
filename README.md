# Aurum — Controle de finanças (fase de teste)

SaaS web onde a pessoa envia o extrato do banco e ele vira painel, categorias, gráficos e dicas.
**Fase de teste:** todos os planos grátis, dados no navegador (IndexedDB), assistente em modo demonstração. Tudo que aparece de banco, empresa, valor e preço é fictício ou provisório.

## Rodar

```powershell
npm install
```

```powershell
npm run dev
```

Abra http://localhost:5173. Para gerar a versão final: `npm run build` (sai em `dist/`, pode ser servida por qualquer hospedagem estática).

## Telas

| Rota | O que tem |
|---|---|
| `#/` | Landing. Herói "o extrato que derrete" (toca uma vez sozinho ao abrir e para no gráfico; "Ver de novo" repete), como funciona com demo de escolher categoria, recursos, planos |
| `#/entrar`, `#/criar-conta` | Login e cadastro com validação inline, força da senha, Caps Lock, bloqueio após 5 tentativas |
| `#/app/visao-geral` | Resultado, entradas/saídas (contagem animada), fluxo mensal, rosca por categoria, dicas, maiores gastos, recorrentes |
| `#/app/orcamento` | Orçamento: limite mensal por categoria (digitar e sair do campo), "Sugerir pela média" dos últimos meses, quanto falta e quanto dá para gastar por dia; aparece também no Mês a mês |
| `#/app/extratos` | Envio (arrastar/clicar), leitura, mapeamento manual de colunas, revisão antes de salvar, histórico com desfazer |
| `#/app/lancamentos` | Busca (`/`), filtros, edição direta da descrição, apagar com desfazer, novo lançamento (`N`). Clicar na categoria abre "Detalhar gasto": escolher a categoria à mão, escrever o que foi a compra e marcar "Todas as compras nesta loja pertencem a …" |
| `#/app/mes` | Mês a mês: faixa de meses (← → ou arrastar), calendário pintado pelo gasto de cada dia (clique mostra o que saiu), entrou/saiu com variação sobre o mês anterior, destaques (dia mais caro, lugar que mais voltou, gastou mais/menos em), para onde foi (clicável → Lançamentos do mês) e maiores gastos. As colunas do gráfico mensal da Visão geral abrem o mês |
| `#/app/planilha` | Planilha editável (data, descrição, o que foi, categoria, valor) por mês. Enter desce, Tab avança, Esc desfaz; última linha cria lançamento (sem sinal = saída, `+` = entrada); totais; baixar CSV para Excel |
| `#/app/lugares` | Cada loja com quantas compras e quanto gastou (ordenar por compras, gasto ou A–Z); abre as compras e permite fixar a categoria da loja |
| `#/app/assistente` | Chat de demonstração com respostas calculadas dos dados |
| `#/app/planos` | Troca de plano (grátis) e formulário de pagamento desativado |
| `#/app/conta` | Nome, backup JSON (exportar/restaurar), apagar dados, excluir conta |

Atalhos: `1`–`9` e `0` navegam, `H` esconde/mostra os valores (modo discreto), `←` `→` trocam o mês em Mês a mês, `Esc` limpa a seleção em Lançamentos, `U` envia extrato, `/` busca, `N` novo lançamento, `?` lista de atalhos, `Esc` fecha.

## Mesmo pagamento em dois arquivos

Proteção silenciosa em `src/lib/dedupe.js`, para quando a pessoa envia dois arquivos que pegam o mesmo pagamento (ex.: extratos com períodos que se sobrepõem):

- Só compara com o que **já está salvo**. Linhas iguais dentro do mesmo arquivo são compras diferentes e entram todas.
- É o mesmo pagamento quando tem o mesmo código do banco (FITID, no OFX) ou **mesmo valor + mesma data + mesmo horário** (até 1 min). Sem horário em algum dos dois, exige também a descrição quase igual.
- Cada lançamento salvo absorve no máximo um recebido (dois cafés iguais no arquivo novo e um salvo → entra um).

Os que já estavam salvos ficam fora por padrão; na revisão aparecem numa aba "Já salvos" (só quando existem) e podem ser mantidos um a um. Reenviar o mesmo arquivo é detectado pelo hash do conteúdo.

## Erros tratados

Arquivo vazio, > 10 MB, PDF, Excel, imagem, binário; codificação UTF-8 ou Windows-1252; qualquer separador (`; , tab |`); preâmbulo antes do cabeçalho; linhas de saldo; datas BR/US/ISO/compactas, datas inválidas (31/02); valores com R$, ponto/vírgula, parênteses, D/C, colunas de crédito e débito separadas; colunas não reconhecidas → mapeamento manual com prévia ao vivo; extrato com "Histórico" e "Descrição" (usa a Descrição como nome e guarda o Histórico como tipo da operação, que também ajuda a categorizar); descrição em colunas fixas ("NOME   CIDADE   BRA") fica só com o nome; lançamentos salvos sem nome (descrição virou data numa versão antiga) → aviso no topo com "Corrigir nomes": reenviar o mesmo arquivo preenche os nomes nos lançamentos que já existem (casando data + valor), sem duplicar e mantendo observação e categoria escolhida à mão, com desfazer; nenhuma linha válida; navegador sem armazenamento (modo memória com aviso); cota cheia; falha no meio do salvamento (desfaz o parcial); erro de renderização (tela de recuperação); outra aba alterou os dados (sincroniza); cliques repetidos (travas com timeout).

## Quando sair da fase de teste

A interface só fala com estes arquivos — troque o miolo deles e mantenha as mesmas funções:

| Trocar | Arquivo | Como |
|---|---|---|
| Banco de dados oficial | `src/lib/repo.js` (e `db.js`) | Reimplemente as funções com `fetch` para sua API |
| Login real | `src/lib/auth.js` | `signUp`, `signIn`, `currentUser`, `updateUser`, `deleteUser` |
| Sua IA no chat | `src/pages/app/Assistant.jsx` → `ask()` | Chame sua API e devolva `{ text }`. Nunca coloque a chave da IA no front-end: use um endpoint seu |
| Pagamento | `src/pages/app/Plans.jsx` + `src/lib/plans.js` | Ligue o formulário ao provedor e mude `TEST_PHASE` |
| Categorização por IA | `src/lib/categorize.js` → `categorize()` | Mesma assinatura |

## Conta de teste local

Criadas durante os testes no navegador interno (só existem no IndexedDB dele): `ana@exemplo.test` / `Demo-Aurum-2026` (porta 5174) e `teste@exemplo.test` / `Teste-Aurum-2026` (porta 5173).

## Lojas e categoria fixa

`merchantName()` em `src/lib/categorize.js` tira da descrição o que não é o nome do lugar ("Compra cartão", "IFD*", "PAG*", "Pix enviado", números, "Ltda", ".com"). Lugares agrupa por esse nome.

Por padrão cada compra é categorizada sozinha e pode ser trocada uma a uma (ex.: Americanas pode ser mercado numa compra e casa em outra). Se a pessoa marcar "Todas as compras nesta loja pertencem a …", a regra fica em `user.learned['loja:<nome>']`, muda as compras dessa loja que já estão salvas e vale para os próximos extratos (tem prioridade sobre as palavras-chave). Desmarcar remove a regra sem mexer nas compras. A observação de cada compra fica em `transaction.note`.

## Para o dia a dia

- **Não contar nos totais:** no detalhe de um lançamento (ou em vários de uma vez) marque "Não contar nos totais" para transferências entre as próprias contas, aplicações e reembolsos. O lançamento continua na lista, riscado, mas sai de gráficos, somas, Lugares e orçamento (`transaction.ignored`).
- **Seleção em massa:** em Lançamentos, marque as caixas (ou a do cabeçalho para todos os visíveis) e use a barra que aparece: mudar categoria, não contar / voltar a contar, apagar (com confirmação). Tudo com Desfazer.
- **Modo discreto:** botão de olho (barra lateral ou topo no celular) ou tecla `H`. Todo valor vira "R$ •••"; células de valor da Planilha e limites do Orçamento ficam bloqueados enquanto isso. Fica salvo neste navegador.
- **Backup** em Conta inclui os limites do orçamento.
