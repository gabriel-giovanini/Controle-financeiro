# PROMPT UNIVERSAL — Interfaces de nível premium

> Cole este prompt no início de qualquer projeto com interface: site, landing page, SaaS, painel, sistema interno, app Android/iOS, desktop.
> Preencha só o bloco **BRIEFING**. O resto é o padrão de qualidade, que vale sempre.

---

## BRIEFING (preencher)
- **Projeto:** [nome e o que ele faz em 1 frase]
- **Plataforma:** [site / SaaS web / app Android / iOS / desktop / sistema interno]
- **Público:** [quem usa e em que situação]
- **Cores da marca:** [cor principal] · [cor secundária, opcional] · [fundo: claro ou escuro]
- **Conteúdo e materiais:** [textos, fotos, produtos, dados, logos; onde estão]
- **O que precisa funcionar de verdade:** [funcionalidades]
- **O que pode ficar como "em breve":** [integrações futuras]

---

## PARTE 1 — SEJA CRIATIVO E OUSADO

Você não está montando um template. Está criando uma **experiência** que a pessoa vai lembrar.

1. **Estude o conteúdo antes de desenhar.** Pergunte-se: qual é a coisa mais interessante deste produto? O que dá para *tocar, girar, arrastar, revelar, comparar, montar*? A interação tem que nascer do conteúdo, não de uma receita. Exemplos de raciocínio:
   - Restaurante: montar o próprio prato camada por camada, ou o prato girar mostrando os ingredientes.
   - Finanças: o extrato "derretendo" e virando gráfico, com as categorias se separando como peças.
   - Salão de beleza: um antes/depois com divisor arrastável, ou um produto que gira e revela os ativos.
   - Imobiliária: planta que vira 3D ao rolar, ou cômodos que se acendem ao passar o mouse.
   - SaaS B2B: o problema do cliente sendo resolvido na tela, passo a passo, conforme a pessoa rola.
2. **Uma ideia central forte vale mais que dez efeitos soltos.** Escolha 1 ou 2 momentos "uau" e faça-os impecáveis. O resto serve a eles e fica calmo.
3. **Não copie padrões prontos.** Não é obrigatório carrossel, hero com setas ou a estrutura de nenhum site de referência. Use:
   - scroll que conta uma história;
   - objetos que respondem ao cursor ou ao toque;
   - transições entre telas que conectam um estado ao outro;
   - microinterações com personalidade;
   - composições editoriais assimétricas.
   
   Ouse, desde que sirva ao conteúdo.
4. **Em sistemas e SaaS a ousadia é outra:** fluidez, clareza e prazer de uso. Por exemplo:
   - painéis que se reorganizam com física;
   - números que contam até o valor;
   - edição direta no lugar, sem abrir formulário;
   - prévia ao vivo do que está sendo editado;
   - atalhos de teclado;
   - estados vazios bonitos que ensinam o próximo passo.
5. **Antes de codar, descreva em 5 a 8 linhas o conceito criativo** (a ideia central, o momento "uau" e como a interação nasce do conteúdo). Depois execute.

---

## PARTE 2 — COR

- **Use exatamente as cores do briefing.** Não invente uma paleta nova nem fique trocando a cor da interface sozinho.
- A partir da cor principal, gere uma escala de 50 a 950, ajustando a luminosidade e mantendo o tom. Defina tudo como **variáveis/tokens**: `--brand-50 … --brand-950`, `--bg`, `--surface`, `--surface-2`, `--border`, `--text`, `--text-muted`, `--text-subtle`, `--success`, `--warning`, `--danger`.
- **Proporção:** cerca de 70% neutros, 20% superfícies e texto, 10% cor da marca. A cor da marca aparece onde importa: o destaque principal, a ação primária, o elemento central e os dados que precisam saltar aos olhos.
- **Degradê:** quando usar, faça-o radial e com a própria cor da marca (claro no centro → tom médio → escuro nas bordas), como iluminação, não como enfeite. Nunca use o gradiente roxo→azul genérico.
- **Fundo escuro:** quase preto aquecido ou esfriado na direção da marca, nunca `#000` puro. Texto em branco com opacidades: 100% (título), 85% (corpo), 55% (secundário), 40% (rótulo sutil).
- **Fundo claro:** off-white levemente tingido pela marca, nunca `#fff` chapado em tela inteira. Texto em quase preto, com as mesmas opacidades.
- **Contraste:** mínimo AA (4.5:1 no texto, 3:1 em ícones e bordas de controles). Verifique.
- **Profundidade:** um brilho radial bem suave da cor da marca num canto do fundo (opacity .12–.18, blur grande) e um granulado sutil por cima (ruído SVG/feTurbulence, opacity .06–.09) tiram o aspecto "chapado de computador".

---

## PARTE 3 — TIPOGRAFIA (o coração do visual)

**Fontes padrão** (se a marca não tiver as suas):
- **Montserrat** (500–900) para títulos, números, valores, logo, rótulos e navegação;
- **DM Sans** (400/500/700) para texto corrido, botões e campos.

No Android/iOS, embarque as fontes no app. Nunca deixe cair na fonte do sistema sem querer.

**Escala:**

| Uso | Fonte / peso | Tamanho | Entrelinha | Espaçamento entre letras |
|---|---|---|---|---|
| Título herói | Montserrat 800 | `clamp(2.2rem, 4vw, 4.6rem)` · app: 34–40sp | 1.02 | -0.02em |
| Título de página | Montserrat 800 | 24–32px | 1.1 | -0.02em |
| Título de card/seção | Montserrat 700 | 18–22px | 1.2 | -0.01em |
| Kicker (acima do título) | Montserrat 700, MAIÚSCULAS | 11–12px | 1 | **+0.25em** |
| Rótulo de campo | Montserrat 700, MAIÚSCULAS | 11px | 1 | +0.14em |
| Corpo | DM Sans 400 | 15–16px | 1.6–1.65 | 0 |
| Secundário | DM Sans 400 | 13–14px | 1.5 | 0 |
| Número/valor grande | Montserrat 700–800, **tabular-nums** | 36–64px | 1 | -0.01em |
| Botão | DM Sans 600 | 14px | 1 | 0 |

**Regras:**
- Títulos quebrados em **2 linhas curtas e fortes**, de propósito (ex.: "Seu cardápio, / do seu jeito."). A segunda linha pode ficar com 45% de opacidade para criar hierarquia.
- Combo assinatura: **kicker** espaçado em cima (`CATEGORIA · ITEM`), título pesado e apertado, corpo leve e arejado. É esse contraste de peso e espaçamento que dá a cara premium.
- Números sempre com `font-variant-numeric: tabular-nums`, para que não "pulem" ao animar. Um valor de comparação fica menor, riscado e com 55% de opacidade logo abaixo.
- Corpo com no máximo **60–70 caracteres por linha** e no máximo 3–4 linhas por bloco em telas de impacto.
- `-webkit-font-smoothing: antialiased`. Nada de texto justificado, nada de sublinhado decorativo e no máximo 2 famílias de fonte.
- **Palavra gigante em contorno** (opcional, para telas de impacto): Montserrat 900, enorme, sem preenchimento, com borda de 2px a ~13% de opacidade, atrás do elemento principal.

---

## PARTE 4 — ESPAÇAMENTO, GRID E FORMA

- **Base de 4px.** Use só estes valores: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96, 128.
- **Respiro:**
  - margem lateral de 16px no celular, 32px no tablet e 5vw no desktop (máx. ~1500px de conteúdo);
  - entre seções grandes, 96–128px;
  - dentro de cards, 20–32px;
  - entre itens relacionados, 8–12px.
  
  Na dúvida, **mais espaço**. Telas cheias parecem baratas.
- **Grid:** 12 colunas no desktop, 4 no celular, gutter de 20–24px. Composições de impacto podem ser assimétricas (texto à esquerda, elemento central, dado à direita), mas sempre alinhadas a uma grade invisível.
- **Raio de borda (consistente):**
  - campos: 14px;
  - cards e painéis: 24px;
  - cards de destaque e modais: 28px;
  - botões e controles: totalmente arredondados (pílula).
- **Superfícies em fundo escuro:**
  - painel `rgba(255,255,255,.035)` com borda de 1px `rgba(255,255,255,.08)`;
  - elevação 2 com fundo `.06`;
  - sombras só em elementos flutuantes, longas e suaves (ex.: `0 14px 30px -10px rgba(0,0,0,.45)`).
- **Vidro fosco (glassmorphism):** com moderação. Só em controles flutuando sobre imagem ou cor (menu, setas, seletores): fundo branco 14%, borda branca 22%, `blur(16px) saturate(140%)` e brilho interno no topo (`inset 0 1px 0 rgba(255,255,255,.25)`). Nunca em blocos grandes nem em elementos que se movem.
- **Toque e clique:** área mínima de 44×44px (48dp no Android).

---

## PARTE 5 — COMPONENTES (linguagem única para tudo)

- **Botão primário:**
  - pílula sólida em contraste máximo (branco no escuro, ou a cor da marca), texto escuro em DM Sans 600 e uma seta `›` no fim;
  - no hover, o espaço entre o texto e a seta abre (8 → 14px);
  - no clique, `scale .95`.
- **Botão secundário:** pílula translúcida (`white/7%`) com borda sutil. Botão perigoso: vermelho translúcido, nunca vermelho sólido gritando.
- **Botão de ícone:** círculo de 40–44px, translúcido.
- **Navegação:** um **indicador sólido que desliza com mola** até o item ativo (pílula branca atrás do item no menu horizontal ou na sidebar). O item ativo inverte a cor do texto.
- **Seletores de opção** (tamanho, plano, período): círculos ou pílulas lado a lado. O ativo fica sólido com sombra; os outros, translúcidos com borda fina. Ao clicar, o seletor dá um "pulo" (mola) e os valores dependentes **contam animados** até o novo número.
- **Campos:**
  - fundo `white/5%`, borda `white/12%`, raio de 14px;
  - no foco, a borda vai para `white/45%` e ganha um anel suave de 4px;
  - o rótulo fica em cima, em kicker;
  - mensagens de erro em linha, em texto, sem caixa vermelha.
- **Switch:** trilho em pílula; a bolinha desliza com overshoot (`cubic-bezier(.3,1.6,.5,1)`); ligado = verde ou cor da marca.
- **Modal:** fundo escurecido com blur leve; o card entra com mola (`y 40 → 0`, `scale .94 → 1`) e fecha com Esc, clique fora ou botão. A confirmação destrutiva usa um modal próprio, nunca o `alert/confirm` nativo.
- **Toast/feedback:** pílula sólida no rodapé, entra com mola e sai sozinha em cerca de 2,5s. Um indicador "Salvo ✓" discreto aparece e some após cada alteração.
- **Tabelas:**
  - cabeçalho em kicker;
  - linhas separadas por bordas de 6% de opacidade;
  - números alinhados à direita e tabular;
  - status como **quadradinho de 8px colorido + texto**.
- **Estado vazio:** ilustração ou ícone grande, uma frase do que acontece aqui e o botão da próxima ação. Nunca uma tela em branco ou um "Nenhum dado".
- **Carregamento:** skeletons com brilho deslizando no lugar de spinners. Ações otimistas: a interface atualiza na hora e confirma depois.
- **Imagens de produto e objetos:**
  - PNG/WebP sem fundo, recortado;
  - todos normalizados para o **mesmo tamanho visual** (caixa quadrada fixa, `object-fit: contain`, objeto ocupando ~85% da caixa);
  - `drop-shadow` suave;
  - quando faltar uma imagem, um placeholder bonito gerado na cor da marca, nunca o ícone de imagem quebrada.

---

## PARTE 6 — MOVIMENTO (é o que faz parecer caro)

**Princípios:**
1. Todo movimento tem motivo: mostrar de onde algo veio, para onde foi ou o que mudou.
2. **Física de mola** em tudo o que o usuário provoca (trocar item, abrir modal, mover indicador, soltar algo arrastado). Curvas suaves (`power3/power4.out`) para entradas de conteúdo.
3. A resposta ao toque ou clique começa em **menos de 100ms**.
4. As animações são **interrompíveis**: o usuário nunca espera a animação terminar para agir (libere a próxima ação em ~0.85s, mesmo com a mola ainda assentando).
5. Anime **só `transform` e `opacity`** (no app: translation, scale, rotation, alpha). Nada de animar largura, altura, top/left, sombra ou blur a cada frame.

**Tempos e curvas (tokens):**

| Token | Uso | Web (GSAP) | Valor |
|---|---|---|---|
| `instant` | hover, press | `power2.out` | 120–200ms |
| `quick` | saída de elementos | `power3.in` | 300–400ms |
| `enter` | entrada de conteúdo | `power4.out` | 700–900ms |
| `spring` | ações do usuário | `elastic.out(1, 0.62)` | 1.2–1.5s |
| `spring-soft` | indicadores, modais | `elastic.out(1, 0.8)` | 0.6–0.7s |
| `stagger` | listas e grupos | — | 40–80ms entre itens |

**Equivalências da mola (`spring`) em outras plataformas:**
- **Framer Motion / React:** `{ type: "spring", stiffness: 260, damping: 18 }`
- **Jetpack Compose:** `spring(dampingRatio = 0.55f, stiffness = Spring.StiffnessMediumLow)`
- **SwiftUI:** `.spring(response: 0.55, dampingFraction: 0.62)`
- **Flutter:** `SpringSimulation(SpringDescription(mass: 1, stiffness: 260, damping: 20), …)`

**Repertório de efeitos** (usar onde fizer sentido, não todos ao mesmo tempo):
- **Texto que sobe da máscara:** cada linha dentro de um container com `overflow: hidden` entra de `yPercent 110 → 0` em stagger. Na troca, a linha antiga sobe para -110 e a nova vem de baixo.
- **Contagem de números:** os valores animam do antigo para o novo (~0.7–1.4s, `power3.out`), formatados em cada frame.
- **Objeto flutuante com sombra no chão:**
  - levitação contínua (Y 0 → -16/-22px, ~4s, ease-in-out);
  - uma sombra oval separada embaixo, que diminui e clareia quando o objeto sobe;
  - mesma duração, para a profundidade parecer real.
- **Tilt 3D e parallax:** o elemento central inclina seguindo o cursor (±18–26°, com `perspective` 1200–1300px e `quickTo`). Os elementos de fundo se movem no sentido oposto, mais devagar. Só com mouse/trackpad; no celular, use o giroscópio ou nada.
- **Troca com física:** o item atual sai deslizando e girando; o novo entra com mola pela direção oposta; a sombra "perde" e "recebe" o objeto.
- **Objeto voando até o destino:** ao adicionar algo (carrinho, favoritos, pasta), um clone voa em arco até o ícone de destino, que dá um "pulo".
- **Entrada da tela:** cabeçalho desce → elemento principal entra com mola → títulos sobem das máscaras → o resto aparece em stagger. Uma única timeline, de no máximo ~1.5s.
- **Reveal no scroll:** elementos sobem 24–40px com fade ao entrar na tela, uma vez só.
- **Feedback em edição:** um campo salvo pisca suavemente em verde e volta, com uma mola discreta.
- **Regra técnica:** a animação contínua (CSS keyframes) e a animação de interação (GSAP/JS) **nunca ficam no mesmo elemento**. Use um wrapper para cada uma, senão uma apaga o transform da outra.

**Acessibilidade de movimento:** respeite `prefers-reduced-motion` ("Remover animações" no Android/iOS). Nesse caso, desligue só o que é contínuo ou decorativo (levitação, tilt, parallax) e mantenha as transições funcionais, mais curtas.

---

## PARTE 7 — INTERAÇÃO E USABILIDADE

- **Várias formas de fazer a mesma coisa:** clique, **teclado** (← → para navegar, Esc para fechar, `/` para buscar, Enter para confirmar) e **gesto** (arrastar/swipe acima de 50px, com `touch-action: pan-y` para não travar a rolagem).
- **Cada elemento interativo tem 4 estados visíveis:** normal, hover, pressionado e foco. O foco de teclado é um anel visível e bonito, nunca removido.
- **Edição direta no lugar sempre que possível** (clicar no preço e editar ali, arrastar para reordenar), com **prévia ao vivo** do resultado.
- Ações destrutivas pedem confirmação. Ações frequentes não; elas têm "desfazer".
- **Nada trava:** nenhum clique fica sem resposta e nenhuma animação bloqueia a interface. Proteja com uma trava (`busy`) que tenha um timeout de segurança.
- **Responsivo de verdade:** projete o celular junto, não depois. Teste em 375px, 768px, 1024px e 1440px+. Sem rolagem horizontal. No celular, a sidebar vira gaveta e as composições assimétricas empilham.

---

## PARTE 8 — PROIBIDO (cara de IA / template)

- Textos estáticos dentro de **cápsulas com borda e bolinha** ("• EM BREVE", "• NOVO", "• BETA", status em pílula colorida). Use texto simples, kicker ou quadradinho + texto. (Pílula só é permitida em **controles clicáveis** e toasts.)
- Faixas de aviso coloridas com ícone de alerta para tudo. Prefira uma frase discreta no fluxo do conteúdo.
- Emojis em títulos, "✨" para IA, ícones de foguete e coisas do tipo.
- Gradiente roxo→azul, glow neon genérico, cards todos iguais em grade 3×3 sem hierarquia, ilustrações 3D genéricas de banco de imagem.
- Título centralizado + subtítulo + dois botões como única ideia do herói.
- Sombras pesadas em tudo, bordas grossas, mais de 2 fontes, texto cinza claro ilegível.
- Dados, depoimentos, números ou informações **inventados como se fossem reais**. Use placeholders claramente provisórios e marque o que é exemplo.

---

## PARTE 9 — FUNCIONALIDADES "EM BREVE"

- A interface aparece **completa e bonita**, com controles desabilitados (opacidade ~45%) e uma frase curta e humana: "Chega em breve." ou "Disponível quando o pagamento online for ativado."
- **Separe os dados de demonstração:** comece com um estado vazio bonito, com a ação "Usar dados de exemplo", em vez de encher a tela de números falsos.
- Deixe a arquitetura pronta para o futuro: uma camada de dados com `load()`/`save()` (ou um repositório/serviço) que hoje usa armazenamento local e amanhã troca por API sem mexer na interface.

---

## PARTE 10 — STACK POR PLATAFORMA (padrão, salvo pedido diferente)

- **Site / landing:** HTML + Tailwind (CDN 3.4.16) + GSAP 3.12.5 (cdnjs). Deve abrir com dois cliques no `index.html`, sem build, quando possível.
- **SaaS / web app:** React + Vite + Tailwind + Framer Motion (ou GSAP), com tokens de design num único arquivo.
- **Android:** Kotlin + Jetpack Compose, Material 3 **customizado** com estes tokens (fontes embarcadas, `MaterialTheme` próprio, animações com `spring`), sem a cara padrão do Material.
- **iOS:** SwiftUI com fontes embarcadas e `.spring`.
- **Multiplataforma:** Flutter com `ThemeData` customizado e animações com física.
- Em qualquer plataforma: um arquivo de **tokens** (cores, tipografia, espaçamentos, raios, sombras, tempos/curvas de movimento) e um `CLAUDE.md`/README com estas diretrizes resumidas para manter a consistência nas próximas etapas.

---

## PARTE 11 — ANTES DE ENTREGAR (checklist obrigatório)

1. **Abra e use de verdade:** navegue por todas as telas e teste cada interação (clique, teclado, gesto), cada formulário e cada estado vazio, de erro e de carregamento.
2. **Console/logcat sem erros.** Um erro de script derruba as animações: confira isso primeiro se "não está animando".
3. **Performance:** ~60fps nas animações e nenhuma tarefa longa (>50ms) durante as interações. Imagens otimizadas (WebP, ≤1000px no elemento principal, ≤300KB) e pré-carregadas.
4. **Responsivo:** teste nas 4 larguras citadas, sem rolagem horizontal e sem texto cortado ou sobreposto.
5. **Acessibilidade:** contraste AA, foco visível, rótulos em botões de ícone, alvos de 44px e redução de movimento respeitada.
6. **Consistência:** conferir que a tela só usa os tokens (cores, espaçamentos, raios, tempos) e que nenhum item da Parte 8 apareceu.
7. **Mande prints** do desktop e do celular e explique em poucas linhas o conceito criativo e o que ficou "em breve".

---

**Resumo do padrão:** cor da marca usada com intenção, tipografia pesada e apertada contra corpo leve e arejado, muito espaço, profundidade sutil, movimento com física de mola que responde na hora, e uma ideia criativa central que nasce do conteúdo. Bonito, rápido, honesto e impossível de confundir com template.
