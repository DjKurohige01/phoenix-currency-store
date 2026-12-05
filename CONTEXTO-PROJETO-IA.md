# CONTEXTO COMPLETO DO PROJETO — PHOENIX STORE (HANDOFF PARA IA)

> **Objetivo deste arquivo:** permitir que qualquer modelo de IA (Antigravity, Claude, Gemini, ChatGPT, Cursor, etc.) ou desenvolvedor entenda imediatamente 100% da arquitetura, estado atual, regras de negócio e fluxo de deploy da **PhoenixStore**, sem depender de conversas anteriores.

---

## 1. Visão Geral & Identidade Visual

- **Nome:** **PhoenixStore** — Loja multi-jogos de **Currency (Moedas)**, **Itens** e **Services** (Leveling, Boost, Carry).
- **Stack Técnica:** HTML5 + JavaScript puro estático (sem bundler/build step), **Tailwind CSS via CDN**, ícones **Lucide via CDN**, fonte **Poppins** e cliente **`@supabase/supabase-js@2` via CDN**.
- **Identidade Visual:**
  - Fundo dark editorial: `#09090c` / `#07070a`, cards `#101014` e `#121216`, imagem de fundo contínua `./assets/bg.jpg`.
  - Cor primária (destaque): Laranja vibrante `#f97316` (`hsl(24 95% 53%)`).
  - Arte principal da marca: `./assets/phoenix-logo.png`, `./assets/phoenix-bird.png` e `./assets/favicon.png`.

---

## 2. Mapa de Arquivos Ativos

Pasta raiz do projeto: `C:\Users\denne\Music\Phoenix Store\phoenix-currency-store`

### Arquivos Principais (Produção)
- **`index.html`** — **Página Inicial / Apresentação** integrada à loja:
  - **Header unificado:** links para `Quem Somos`, `Loja` (`./loja.html`), `Referências` (`#referencias`), `Entrega` (`./loja.html#como-funciona`), `Dúvidas` (`./loja.html#duvidas`), Discord e botão `Comprar Agora`.
  - **Hero Full-Width:** título de impacto + arte animada da Fênix (`./assets/phoenix-bird.png`).
  - **Seção `#jogos-servicos` (Vídeo + Carrossel de Cards):**
    - Layout `xl:grid-cols-12`: no mobile o vídeo aparece primeiro (`order-1`) e os cards logo abaixo (`order-2`); no desktop o vídeo fica à esquerda (`xl:col-span-6`) e os cards à direita (`xl:col-span-6`).
    - Vídeo `./assets/apresentacao-phoenix.mp4` com controles próprios de Play/Pause, Mute e barra de volume.
    - Carrossel contínuo de cards verticais finos (`w-[170px] sm:w-[185px] xl:w-[188px]`), lendo dinamicamente `window.PHOENIX_STORE_DATA.games` (apenas jogos com `bannerActive !== false`), sempre mantendo **Path of Exile 2 (`poe2`) em 1º lugar**, com setas laterais (`‹` / `›`), pausa automática ao passar o mouse e rolagem contínua suave quando o mouse sai.
  - **Seção `#referencias` (posicionada logo abaixo dos cards e acima de Quem Somos):**
    - Carrossel marquee infinito em CSS (`60s linear infinite`, pausa no `:hover` e `:focus-within`).
    - Selo `+ de 10k de negociações no Discord` + 5 estrelas laranjas + **13 avaliações reais** do Discord com avatares recortados em `./assets/reviews/av-01.jpg` a `av-14.jpg` (o comentário `pablocav` / `av-04` foi removido a pedido; textos limpos sem `+ref` e sem `@menções`).
  - **Seção `#quem-somos` + 4 Pilares (grid 2×2) + CTA Final + Rodapé + WhatsApp flutuante + Modal de Pop-up Promocional** (sincronizado com o Admin).

- **`loja.html`** — **Catálogo Completo, Carrinho & Checkout WhatsApp**:
  - Abas de seleção de jogo + dropdown de **Liga / Versão / Servidor** à direita + abas de categoria (`Currency`, `Services`, `Itens`, `Tudo`) + busca.
  - **Jogos `status: "ativo"`:** exibem cards de produtos com cálculo em tempo real, presets rápidos de quantidade, carrinho lateral e checkout que gera código `#PHX-XXXX`, abre mensagem formatada no WhatsApp e grava o pedido no Relatório de Vendas.
  - **Jogos `status: "em_breve"`:** exibem card "sob encomenda" com botão **Cotar no WhatsApp**, já preenchendo automaticamente `Nome do Jogo (Liga/Versão selecionada no dropdown)`.
  - **Desconto Automático no PIX:** pode ser ativado/desativado e ter porcentagem ajustada no Admin. Quando desativado (`pixDiscountEnabled: false`), toda menção ao desconto PIX desaparece 100% da interface (hero, cards, FAQ e checkout).
  - **Cupons de Desconto:** quando um cupom válido é aplicado no carrinho, o desconto automático do PIX é **desconsiderado** (vale apenas o desconto do cupom).

- **`admin.html`** — **Painel de Gestão & Vendas**:
  - Controle de acesso por perfil: **`admin`** (Denner `dennerinfo@gmail.com` e Rafa `rafa.ubberalles1@gmail.com`) e **`seller`** (vendedor, vê apenas Vendas, Produtos e Jogos).
  - **Abas:**
    1. `📊 Relatório de Vendas (WhatsApp)` — KPIs, filtro por data/período, busca por `#PHX-XXXX`/IGN, lançar venda manual, copiar resumo diário e exportar CSV.
    2. `🏷️ Produtos, Serviços & Estoque` — criar/editar/pausar/excluir itens e ajuste rápido de preço/estoque.
    3. `🎮 Jogos & Ligas` — ativar/colocar jogo em breve na loja (`status`), **ativar/ocultar banner do jogo na home (`bannerActive`)**, e modal de criar/editar jogo com **upload de imagem do banner** (redimensionado/comprimido via Canvas para máx. `600×900` JPEG) informando o formato recomendado: **`600×900 px (vertical 2:3) — PNG, JPG ou WEBP`**.
    4. `🎁 Pop-up & Cupons` *(Admin)* — switch e `%` do Desconto PIX, Pop-up promocional (vale tanto para `index.html` quanto para `loja.html`) e gerenciador de cupons.
    5. `👥 Equipe & Usuários` *(Admin)* — cadastrar vendedores/admins, trocar perfil e redefinir senha.
    6. `⚙️ Configurações & Supabase` *(Admin)* — WhatsApp, Discord, tempo médio de entrega e reset de catálogo.

- **`catalog-config.js`** — **Catálogo Base (`window.PHOENIX_STORE_DATA`) alinhado à CNL Gaming**:
  - Contém **4 categorias** (`currency`, `items`, `topup`, `services`) e **12 jogos** (11 ativos na loja e apenas `diablo2r` em `em_breve`; todos com `bannerActive: true`, cards `600×900` em `./assets/` e ícones reais em `./assets/icons/`):
    1. `poe2` — **Path of Exile 2** (`ativo`, 8 Currency + 13 Itens, ligas Forbidden Rites, Runes of Aldur, Early Access)
    2. `poe1` — **Path of Exile 1** (`ativo`, 18 Currency + 35 Itens, ligas Covens of Umbra, Standard, Allflame, PS/XBOX)
    3. `diablo4` — **Diablo IV** (`ativo`, 1 Currency + 11 Itens S16: Boss Keys, Crux e 7 Flawless Horadric Gems)
    4. `diablo2r` — **Diablo II: Resurrected** (`em_breve`, 0 produtos — não comercializado na CNL Gaming)
    5. `hero_siege` — **Hero Siege** (`ativo`, 1 Currency)
    6. `marvel_rivals` — **Marvel Rivals** (`ativo`, 6 Recargas `topup` de Lattices via UID)
    7. `last_epoch` — **Last Epoch** (`ativo`, 2 Currency Standard/HC)
    8. `torchlight_infinite` — **Torchlight Infinite** (`ativo`, 2 Currency Flame Elementium S14)
    9. `runescape` — **RuneScape** (`ativo`, 2 Currency: OSRS e RS3)
    10. `aion2` — **Aion 2** (`ativo`, 5 Currency Kinah por região: LA, NA East, NA West, EU, Asia)
    11. `wow` — **World of Warcraft** (`ativo`, 7 Currency + 19 Kits de Profissões para Midnight, Classic Anniversary/HC e MoP Classic)
    12. `albion` — **Albion Online** (`ativo`, 3 Currency Silver + 3 Adept's Tome of Insight para West/EU/East)
  - Produtos existentes de PoE 1 e PoE 2 mantiveram seus preços originais; todos os novos produtos importados da CNL Gaming entraram com `pricePerUnit: 0` (`"Sob Consulta"`) e `stockQty: 999` para precificação posterior no `admin.html`. `loja.html` filtra por `gameId`, `categoryId` e `leagueIds` (quando definido).

- **`store-sync.js`** — **Sincronização em Tempo Real (`window.PhoenixSync`)**:
  - Faz merge entre `catalog-config.js`, `localStorage`, `BroadcastChannel` (`phoenix_store_sync_v1`) e **Supabase** (`https://vzwuhkjspssqbstblloa.supabase.co` — tabelas `games`, `products`, `orders` e `store_config` com chaves `settings`, `promo_popup`, `coupons`, `games_overrides`).

- **Arquivos auxiliares / histórico:**
  - `supabase-admin-update.sql` — schema e RLS do Supabase.
  - `COMO-ADICIONAR-JOGOS-E-ITENS.md` — guia rápido de cadastro manual.
  - `loja-layout-v1-backup.html`, `loja-v2.html`..`loja-v5.html` — versões antigas de estudo visual (NÃO são a loja ativa; edite sempre `index.html`, `loja.html` e `admin.html`).

---

## 3. Deploy, Links & Regras Obrigatórias

### Links Públicos Atuais (GitHub Pages)
- **Repositório:** `https://github.com/DjKurohige01/phoenix-currency-store` (branch `main`)
- **Página Inicial:** `https://djkurohige01.github.io/phoenix-currency-store/`
- **Catálogo da Loja:** `https://djkurohige01.github.io/phoenix-currency-store/loja.html`
- **Painel Admin:** `https://djkurohige01.github.io/phoenix-currency-store/admin.html`

### Como Publicar Atualizações no GitHub (Ambiente Local do Denner)
- Existe um script de deploy pronto salvo fora da pasta pública (para nunca vazar token no repositório):
  ```powershell
  python "C:\Users\denne\.gemini\antigravity\scratch\phoenix-deploy\deploy_currency_store.py"
  ```
- Esse script atualiza o arquivo de preview local `C:\Users\denne\Music\Phoenix Store\Phoenix Store - Loja Currency e Services.html` e envia todos os arquivos alterados de `phoenix-currency-store` para a branch `main` do GitHub Pages.

### Regras Importantes Definidas pelo Usuário
1. **Google Drive:** **NUNCA** subir arquivos para o Google Drive automaticamente ao terminar uma tarefa. Só enviar para o Google Drive quando o usuário pedir explicitamente.
2. **Padrão de Cards de Jogos (`600×900`):** Sempre que criar/editar um card vertical de jogo em `./assets/card-*.jpg`:
   - Dimensão `600×900 px` (proporção 2:3, JPEG otimizado).
   - Personagem bem centralizado na faixa horizontal central (`x ≈ 95..505`), pois os cards finos do carrossel (`188×410`) usam `object-cover`.
   - Sem logos/textos recortados no topo e com fade suave nos últimos ~200px inferiores para `#07070a` (onde aparece o título branco e a linha laranja do card).
3. **Orquestração `free-llm-router` (no Antigravity):** Usar o MCP `free-llm-router` (`ask_free_llm`, `summarize_files`, `batch_process_llm`, `second_opinion`) para geração de código/documentação e manter respostas diretas e curtas.
4. **Auto-Deploy & Links Sem Delay:** Sempre que finalizar qualquer alteração na loja, rodar automaticamente `python "C:\Users\denne\.gemini\antigravity\scratch\phoenix-deploy\deploy_currency_store.py"` e enviar ao usuário tanto os links oficiais do GitHub Pages (`https://djkurohige01.github.io/phoenix-currency-store/...`) quanto os links imediatos sem delay via GitHack com o SHA do commit (`https://raw.githack.com/DjKurohige01/phoenix-currency-store/<commit_sha>/...`) para `index.html`, `loja.html` e `admin.html`. (Continuar **NUNCA** subindo para o Google Drive).

---

## 4. Próximos Passos Planejados (Backlog Futuro)
- Configurar **domínio próprio com HTTPS** quando estiver pronto.
- Cadastrar e verificar o domínio no **Trustpilot Business** (`https://br.business.trustpilot.com/`), adicionando a meta tag ou DNS TXT e inserindo o widget oficial TrustBox na seção `#referencias` e rodapé.
- Cadastrar produtos/preços reais e mudar `status` de `"em_breve"` para `"ativo"` nos novos jogos conforme a operação expandir.
