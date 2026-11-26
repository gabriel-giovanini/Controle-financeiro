# Aurum — diretrizes para as próximas etapas

Stack: React 18 + Vite 5 + Tailwind 3.4 + Framer Motion 11. Rotas por hash (`src/App.jsx`). Sem backend na fase de teste.

## Regras de design (resumo do briefing)
- **Tokens:** só use `src/styles/tokens.css` (cores, espaços, raios, tempos) e `src/lib/motion.js` (molas). Nada de cor solta.
- **Cor:** marca = ouro champanhe `--brand-400` (#d8b878), escala 50–950. Fundo quase preto aquecido `--bg`. ~70% neutro / 20% superfície / 10% marca. Gradiente só radial na própria cor.
- **Texto:** branco quente com opacidade — 100% título, 85% corpo, 62% secundário, 50% rótulo (40% não passa AA neste fundo).
- **Tipografia:** Montserrat (títulos, números `tabular-nums`, kickers MAIÚSCULOS +0.25em) e DM Sans (corpo, botões). Títulos em 2 linhas, 2ª com `.dim`.
- **Forma:** campos 14px, cards 24px, destaque/modal 28px, botões pílula. Espaços da escala de 4.
- **Movimento:** mola em ações do usuário, `power4.out` em entradas, só `transform`/`opacity`. Animação CSS contínua e animação JS nunca no mesmo elemento (use wrappers). `MotionConfig reducedMotion="user"`.
- **Proibido:** cápsula com bolinha para texto estático (use kicker ou `.dot` + texto), faixas de alerta coloridas, emojis em títulos, gradiente roxo→azul, dados inventados apresentados como reais.
- **Estados:** todo vazio tem ilustração + frase + próxima ação; carregamento = skeleton; destrutivo = `ConfirmModal`; frequente = toast com "Desfazer".

## Arquitetura
- `src/lib/repo.js` é a única porta de dados da UI; `db.js` é o IndexedDB (fallback em memória).
- `src/lib/parser.js` lê CSV/OFX e lança `ParseError(code, title, hint)` com mensagens humanas.
- `src/lib/dedupe.js` só evita contar duas vezes o mesmo pagamento vindo de arquivos diferentes (mesmo valor + data + horário, ou FITID), comparando apenas com o que já está salvo. Nunca compara linhas do mesmo arquivo. É proteção silenciosa: não destacar na interface nem no marketing.
- `src/lib/insights.js` calcula resumo, categorias, recorrentes, dicas e as respostas do assistente demo.
- Classes de botão são montadas dinamicamente (`btn-${variant}`): mantenha o `safelist` do `tailwind.config.js`.
- Imports dentro de `src/lib` usam extensão `.js` (rodam também no Node para testes).
