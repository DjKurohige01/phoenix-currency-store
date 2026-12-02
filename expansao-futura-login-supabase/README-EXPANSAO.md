# Expansão Futura — Sistema de Login, 3 Perfis, Supabase & Chat Pós-Compra

Esta pasta guarda todo o sistema completo de **Autenticação, Painéis por Perfil, Ponte de Pagamento, Banco de Dados Supabase (com RLS) e Pós-Compra com Chat ao Vivo** desenvolvido para a **PhoenixStore**, pronto para ser reativado quando você decidir expandir a operação.

---

## 📦 O que está salvo aqui

1. **`supabase-schema.sql`** — Schema PostgreSQL completo com políticas de **Row Level Security (RLS)** e **Supabase Realtime**:
   - `public.profiles` (perfis `client`, `seller`, `admin` — sem armazenar dados de cartão de crédito).
   - `public.products` (edição de preços/estoque por `seller` e `admin`).
   - `public.payment_settings` (chave PIX e gateway blindados — edição exclusiva `admin`).
   - `public.orders` (visibilidade isolada: cliente vê os próprios pedidos; vendedor vê a fila aberta e só as próprias vendas; admin vê tudo e o balanço financeiro).
   - `public.order_messages` (chat direto pós-compra com Realtime).
   - Projeto já criado no Supabase: **`phoenix-currency-store`** (`vzwuhkjspssqbstblloa`) na organização **`DjKurohige01's Org`**.

2. **`phoenix-backend.js`** — Motor de autenticação, controle de permissões (RLS no front + integração Supabase), sanitização anti-XSS, exclusão de usuários pelo administrador, ponte de pagamento e chat em tempo real.

3. **`phoenix-panels.js`** — Interface dos modais de Login/Cadastro de Cliente (sem cartão), Painel do Vendedor (fila de entregas, chat ao vivo, edição de preços/estoque, minhas vendas), Painel Supremo do Administrador (balanço financeiro global, todos os pedidos/chats, base de clientes/equipe com exclusão de usuários, pagamento blindado e credenciais Supabase).

4. **`pos-compra.html`** — Página dedicada de **Pós-Compra** com mensagem de agradecimento, stepper de 4 etapas da entrega e **Chat Direto** com o Vendedor logado ou Administrador.

---

## 🔄 Como reativar no futuro

1. Mova os 4 arquivos (`phoenix-backend.js`, `phoenix-panels.js`, `pos-compra.html`, `supabase-schema.sql`) de volta para a raiz de `phoenix-currency-store\`.
2. No `index.html`, logo após `<script src="./catalog-config.js"></script>`, adicione novamente:
   ```html
   <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
   <script src="./catalog-config.js"></script>
   <script src="./phoenix-backend.js"></script>
   <script src="./phoenix-panels.js"></script>
   ```
3. Exponha `window.PHOENIX_STORE_DATA = STORE;`, `window.state = state;`, `window.renderAll = renderAll;` e `window.showToast = showToast;` no script inline de `index.html`.
4. Rode o deploy para o GitHub Pages.
