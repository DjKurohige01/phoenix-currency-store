# PhoenixStore — Project Memory

## Architecture & Decisions
- **Active files** in `C:\Users\denne\Music\Phoenix Store\phoenix-currency-store`:
  - `index.html`: Landing/presentation page (Header, animated Phoenix Hero, left intro video w/ volume slider + right slim auto-scrolling games carousel with PoE 2 first & left/right arrows, `#referencias` infinite hover-pause Discord reviews marquee with "+ de 10k de negociações no Discord", `#quem-somos`, 4 Pilares, Promo Pop-up).
  - `loja.html`: Store catalog, game tabs, right-side league/version dropdown (e.g. RuneScape -> `Old RuneScape` / `RuneScape 3`; WoW -> `WoW: Midnight (WoW Retail)` / `WoW: Forever`), cart, `#PHX-XXXX` WhatsApp checkout, toggleable PIX auto-discount, and coupons (coupon overrides PIX discount).
  - `admin.html`: Admin/Seller panel (`dennerinfo@gmail.com` & `rafa.ubberalles1@gmail.com` as `admin`). Includes WhatsApp sales report, products/stock, games & leagues with `bannerActive` toggle + `600x900` Canvas banner upload, shared Promo Pop-up & coupons, and staff management.
  - `catalog-config.js` & `store-sync.js`: 12 games (`poe2`, `poe1`, `diablo4`, `diablo2r`, `hero_siege`, `marvel_rivals`, `last_epoch`, `torchlight_infinite`, `runescape`, `aion2`, `wow`, `albion`) synced via `localStorage` + `BroadcastChannel` + Supabase (`vzwuhkjspssqbstblloa`, `store_config.games_overrides`).
- Full handoff doc inside repo: `CONTEXTO-PROJETO-IA.md`.

## Current State / Next Steps
- Live on GitHub Pages (`DjKurohige01/phoenix-currency-store`, branch `main`):
  - Home: `https://djkurohige01.github.io/phoenix-currency-store/`
  - Store: `https://djkurohige01.github.io/phoenix-currency-store/loja.html`
  - Admin: `https://djkurohige01.github.io/phoenix-currency-store/admin.html`
- Next planned milestones: custom domain + HTTPS, Trustpilot Business verification & widget integration, activating `"em_breve"` games as products are added.

## Gotchas
- **NEVER upload to Google Drive** unless the user explicitly asks. Deploy ONLY to GitHub using `python "C:\Users\denne\.gemini\antigravity\scratch\phoenix-deploy\deploy_currency_store.py"` (`BypassSandbox: true`).
- Never store `.gh_token` or secrets inside `phoenix-currency-store` (the deploy script uploads tracked files in that folder to public GitHub).
- **Auto-Deploy & Instant Links:** After finishing any change to the store, automatically run `python "C:\Users\denne\.gemini\antigravity\scratch\phoenix-deploy\deploy_currency_store.py"` and send BOTH the GitHub Pages URLs (`https://djkurohige01.github.io/phoenix-currency-store/...`) and the instant no-delay GitHack URLs using the commit SHA (`https://raw.githack.com/DjKurohige01/phoenix-currency-store/<commit_sha>/...`) for `index.html`, `loja.html`, and `admin.html`.
- Game card banners are `600x900` JPEG; keep characters centered within `x = 95..505` with smooth `#07070a` bottom fade so they frame cleanly inside `188x410` `object-cover` carousel cards.
