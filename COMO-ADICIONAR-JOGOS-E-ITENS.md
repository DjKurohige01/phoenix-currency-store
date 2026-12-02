# Guia Oficial — PhoenixStore (Loja de Currency, Itens & Services)

A **PhoenixStore** está operando no modo **Loja Direta ao Cliente**: o visitante escolhe o jogo (PoE 2, PoE 1 ou futuros jogos), monta o carrinho com as quantidades desejadas, informa o Nick do personagem (`IGN`) e a forma de pagamento (com 5% OFF automático no PIX), e envia o pedido completo diretamente para o **WhatsApp oficial (`+55 47 8888-1427`)** ou **Discord (`https://discord.gg/phoenixstore`)**.

---

## 1. Arquivos Principais da Loja Ativa

- [`index.html`](./index.html) — Página principal da loja com o Catálogo (PoE 2, PoE 1 e futuros jogos), Carrinho Lateral e envio do pedido formatado para o WhatsApp e Discord.
- [`catalog-config.js`](./catalog-config.js) — Catálogo central de Jogos, Ligas, Categorias (`currency`, `services`, `items`) e Produtos com ícones oficiais em alta qualidade (`assets/icons/`).

---

## 2. Como Adicionar Novos Jogos, Currencies, Itens ou Services

1. Abra [`catalog-config.js`](./catalog-config.js).
2. **Para ativar um novo jogo:** altere `status: "em_breve"` para `status: "ativo"` (ex: `diablo4`, `last_epoch`) ou adicione um novo bloco em `games: [...]`.
3. **Para adicionar ou editar um produto:** adicione ou edite um item em `products: [...]` definindo `gameId`, `categoryId` (`"currency"`, `"services"` ou `"items"`), `pricePerUnit`, `unitLabel`, `stockStatus` e `iconFile` (dentro de `assets/icons/`).

---

## 3. Expansão Futura (Login, 3 Perfis, Supabase & Chat Pós-Compra)

Todo o sistema de **Login, 3 Perfis (`Cliente`, `Vendedor`, `Administrador`), Banco Supabase com RLS, Painéis de Gestão e Página Pós-Compra com Chat Direto** foi preservado intacto dentro da pasta:

- [`expansao-futura-login-supabase/`](./expansao-futura-login-supabase/README-EXPANSAO.md)

Quando quiser reativar essas funcionalidades no futuro, basta seguir o passo a passo descrito em `README-EXPANSAO.md`.
