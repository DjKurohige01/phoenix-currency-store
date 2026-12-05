/**
 * ============================================================================
 * PHOENIX STORE — MÓDULO DE SINCRONIZAÇÃO (LOJA PÚBLICA <-> PAINEL ADMIN)
 * ============================================================================
 * - Não injeta nenhum elemento visual na loja pública (index.html).
 * - Sincroniza Jogos, Produtos, Preços, Estoque, Configurações e Pedidos
 *   entre LocalStorage, BroadcastChannel (tempo real entre abas) e Supabase.
 * ============================================================================
 */

(function () {
  const SUPABASE_CONFIG = {
    url: "https://vzwuhkjspssqbstblloa.supabase.co",
    anonKey:
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ6d3Voa2pzcHNzcWJzdGJsbG9hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3NzgxODYsImV4cCI6MjExMDM1NDE4Nn0.jlfnIG8Qs8x5tgjbTyXdatSSPQXyv0N6LYQCjH83Y2E",
    projectId: "vzwuhkjspssqbstblloa",
  };

  const KEYS = {
    GAMES: "phoenix_admin_games_v1",
    PRODUCTS: "phoenix_admin_products_v1",
    DELETED_GAMES: "phoenix_admin_deleted_games_v1",
    DELETED_PRODUCTS: "phoenix_admin_deleted_products_v1",
    SETTINGS: "phoenix_admin_settings_v1",
    ORDERS: "phoenix_sales_orders_v1",
    ADMIN_SESSION: "phoenix_admin_session_v1",
    ADMIN_LOCAL_PASS: "phoenix_admin_local_pass_v1",
    STAFF_USERS: "phoenix_admin_staff_users_v1",
    PROMO_POPUP: "phoenix_admin_promo_popup_v1",
    COUPONS: "phoenix_admin_coupons_v1",
    CUSTOM_ICONS: "phoenix_admin_custom_icons_v1",
    PRODUCTS_OVERRIDES_META: "phoenix_products_overrides_meta_v1",
    CATALOG_MIGRATION_CNL: "phoenix_catalog_migration_cnl_v1",
    GAMES_ACTIVATE_CNL: "phoenix_games_activate_cnl_v1",
  };

  const ACTIVATED_CNL_GAMES = [
    "diablo4",
    "hero_siege",
    "marvel_rivals",
    "last_epoch",
    "torchlight_infinite",
    "runescape",
    "aion2",
    "wow",
    "albion",
  ];
  const ACTIVATED_CNL_GAMES_SET = new Set(ACTIVATED_CNL_GAMES);
  const GAMES_CUTOFF_ISO = "2026-12-05T04:30:00Z";

  const LEGACY_REMOVED_IDS = [
    "poe2-gold-pack",
    "poe2-vaal-gemcutter-bundle",
    "poe2-service-leveling-campanha",
    "poe2-service-ascendancy-carry",
    "poe2-service-power-leveling",
    "poe1-service-5way-leveling",
    "poe1-service-act-rush",
    "poe2-item-ingenuity-belt",
    "poe-item-custom-build",
    "poe1-exalted-orb-10",
  ];
  const LEGACY_REMOVED_SET = new Set(LEGACY_REMOVED_IDS);

  function runLegacyCatalogMigration() {
    try {
      if (localStorage.getItem(KEYS.CATALOG_MIGRATION_CNL)) return;
      const raw = localStorage.getItem(KEYS.PRODUCTS);
      if (raw) {
        const savedMap = JSON.parse(raw);
        if (savedMap && typeof savedMap === "object") {
          let changed = false;
          LEGACY_REMOVED_IDS.forEach((id) => {
            if (Object.prototype.hasOwnProperty.call(savedMap, id)) {
              delete savedMap[id];
              changed = true;
            }
          });
          if (changed) {
            localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(savedMap));
          }
        }
      }
      localStorage.setItem(KEYS.CATALOG_MIGRATION_CNL, "1");
    } catch (_) {}
  }
  runLegacyCatalogMigration();

  function runGamesActivateMigration() {
    try {
      if (localStorage.getItem(KEYS.GAMES_ACTIVATE_CNL)) return;
      const raw = localStorage.getItem(KEYS.GAMES);
      if (raw) {
        const savedGames = JSON.parse(raw);
        if (savedGames && typeof savedGames === "object") {
          let changed = false;
          ACTIVATED_CNL_GAMES.forEach((id) => {
            if (savedGames[id] && savedGames[id].status !== "ativo") {
              savedGames[id].status = "ativo";
              savedGames[id].tag = "ATIVO";
              changed = true;
            }
          });
          if (changed) {
            localStorage.setItem(KEYS.GAMES, JSON.stringify(savedGames));
          }
        }
      }
      localStorage.setItem(KEYS.GAMES_ACTIVATE_CNL, "1");
    } catch (_) {}
  }
  runGamesActivateMigration();

  const ADMIN_EMAILS = ["dennerinfo@gmail.com", "rafa.ubberalles1@gmail.com"];

  // Hashes SHA-256 (phx_salt_v1:<email>:<senha>) para validação segura sem expor senhas no código público
  const DEFAULT_STAFF_USERS = [
    {
      id: "staff-admin-1",
      name: "Denner",
      email: "dennerinfo@gmail.com",
      role: "admin",
      passHash: "512a156a6cc1ad7a04e57bb87265b8bc6260764bcb384ee7327e942849cbaa1f",
      createdAt: "2026-12-01T12:00:00Z",
    },
    {
      id: "staff-admin-2",
      name: "Rafa",
      email: "rafa.ubberalles1@gmail.com",
      role: "admin",
      passHash: "14df622e84a5d6920d06928a8cb9b63a1b9993784ff6d1e95c2a1b3eef1ce76f",
      createdAt: "2026-12-01T12:00:00Z",
    },
  ];

  const AVAILABLE_ICONS = [
    { file: "poe2-divine.png", label: "PoE 2 — Divine Orb" },
    { file: "poe2-exalted.png", label: "PoE 2 — Exalted Orb" },
    { file: "poe2-chaos.png", label: "PoE 2 — Chaos Orb" },
    { file: "poe2-mirror.png", label: "PoE 2 — Mirror of Kalandra" },
    { file: "poe2-gcp.png", label: "PoE 2 — Gemcutter's Prism" },
    { file: "poe2-vaal.png", label: "PoE 2 — Vaal Orb" },
    { file: "poe2-regal.png", label: "PoE 2 — Regal Orb" },
    { file: "poe2-alch.png", label: "PoE 2 — Orb of Alchemy" },
    { file: "poe2-annul.png", label: "PoE 2 — Orb of Annulment" },
    { file: "poe2-chance.png", label: "PoE 2 — Orb of Chance" },
    { file: "poe2-gold.png", label: "PoE 2 — Gold" },
    { file: "poe-coin.png", label: "PoE — Moeda / Gold Pack" },
    { file: "poe2-greater-jeweller.png", label: "PoE 2 — Greater Jeweller" },
    { file: "poe2-perfect-jeweller.png", label: "PoE 2 — Perfect Jeweller" },
    { file: "poe2-hinekora.png", label: "PoE 2 — Hinekora's Lock / Unique" },
    { file: "poe2-pinnacle.png", label: "PoE 2 — Pinnacle / Boss Carry" },
    { file: "poe2-trial.png", label: "PoE 2 — Trial / Ascendancy" },
    { file: "poe-simulacrum.png", label: "PoE — Simulacrum / Leveling" },
    { file: "poe1-divine.png", label: "PoE 1 — Divine Orb" },
    { file: "poe1-chaos.png", label: "PoE 1 — Chaos Orb" },
    { file: "poe1-exalted.png", label: "PoE 1 — Exalted Orb" },
    { file: "poe1-mirror.png", label: "PoE 1 — Mirror of Kalandra" },
    { file: "poe1-hinekora.png", label: "PoE 1 — Hinekora's Lock" },
    { file: "poe1-fusing.png", label: "PoE 1 — Orb of Fusing" },
    { file: "poe1-blessed.png", label: "PoE 1 — Blessed Orb" },
    { file: "poe1-chisel.png", label: "PoE 1 — Cartographer's Chisel" },
    { file: "poe1-chrome.png", label: "PoE 1 — Chromatic Orb" },
    { file: "poe1-gcp.png", label: "PoE 1 — Gemcutter's Prism" },
    { file: "poe1-jewellers.png", label: "PoE 1 — Jeweller's Orb" },
    { file: "poe1-alch.png", label: "PoE 1 — Orb of Alchemy" },
    { file: "poe1-alt.png", label: "PoE 1 — Orb of Alteration" },
    { file: "poe1-aug.png", label: "PoE 1 — Orb of Augmentation" },
    { file: "poe1-chance.png", label: "PoE 1 — Orb of Chance" },
    { file: "poe1-scour.png", label: "PoE 1 — Orb of Scouring" },
    { file: "poe1-regal.png", label: "PoE 1 — Regal Orb" },
    { file: "poe1-regret.png", label: "PoE 1 — Orb of Regret" },
    { file: "poe1-vaal.png", label: "PoE 1 — Vaal Orb" },
    { file: "poe1-5way.png", label: "PoE 1 — 5-Way Legion Boost" },
  ];

  function safeJson(raw, fallback) {
    try {
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function sanitizeText(val, maxLen = 120) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<\/?[^>]+(>|$)/g, "")
      .replace(/javascript:/gi, "")
      .trim()
      .slice(0, maxLen);
  }

  function escapeHtml(val) {
    if (val === null || val === undefined) return "";
    return String(val)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function sanitizeImageSrc(val) {
    if (!val) return "";
    const str = String(val).trim();
    if (str.length > 1500000) return "";
    if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(str)) return str;
    if (/^https:\/\/[^\s"'<>]+$/i.test(str)) return str.slice(0, 500);
    if (/^\.\/[^\s"'<>]+$/i.test(str)) return str.slice(0, 300);
    return "";
  }

  function sanitizeProductImageRef(val) {
    if (!val) return "";
    const str = String(val).trim();
    if (/^custom-icon:[a-z0-9_-]{3,40}$/i.test(str)) return str;
    return sanitizeImageSrc(str);
  }

  function sanitizeLinkUrl(val) {
    if (!val) return "";
    const str = String(val).trim();
    if (/^(https:\/\/|#|\/|\.\.\/|\.\/)[^\s"'<>]*$/i.test(str)) return str.slice(0, 300);
    return "";
  }

  function normalizeCouponCode(val) {
    if (!val) return "";
    return String(val)
      .trim()
      .toUpperCase()
      .replace(/\s+/g, "")
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 24);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // Supabase Client
  let supabaseClient = null;
  function getSupabase() {
    if (supabaseClient) return supabaseClient;
    if (window.supabase && typeof window.supabase.createClient === "function") {
      try {
        supabaseClient = window.supabase.createClient(SUPABASE_CONFIG.url, SUPABASE_CONFIG.anonKey);
      } catch (_) {}
    }
    return supabaseClient;
  }

  // BroadcastChannel para atualização instantânea entre admin.html e index.html
  let bc = null;
  try {
    if (typeof BroadcastChannel !== "undefined") {
      bc = new BroadcastChannel("phoenix_store_sync_v1");
    }
  } catch (_) {}

  const syncListeners = new Set();
  function notifySync(type, payload) {
    const ev = { type, payload, ts: Date.now() };
    if (bc) {
      try {
        bc.postMessage(ev);
      } catch (_) {}
    }
    syncListeners.forEach((fn) => {
      try {
        fn(ev);
      } catch (_) {}
    });
  }

  if (bc) {
    bc.onmessage = (e) => {
      if (e && e.data) {
        syncListeners.forEach((fn) => {
          try {
            fn(e.data);
          } catch (_) {}
        });
      }
    };
  }

  window.addEventListener("storage", (e) => {
    if (e.key && Object.values(KEYS).includes(e.key)) {
      syncListeners.forEach((fn) => {
        try {
          fn({ type: "STORAGE_SYNC", key: e.key, ts: Date.now() });
        } catch (_) {}
      });
    }
  });

  // ==========================================================================
  // MERGE DO CATÁLOGO (BASE catalog-config.js + ALTERAÇÕES DO ADMIN)
  // ==========================================================================
  function getBaseData() {
    return window.PHOENIX_STORE_DATA || { settings: {}, games: [], categories: [], products: [] };
  }

  function getSettings() {
    const base = {
      storeName: "PhoenixStore",
      whatsappNumber: "554788881427",
      discordUrl: "https://discord.gg/phoenixstore",
      pixDiscountEnabled: true,
      pixDiscountPercent: 5,
      averageDeliveryTime: "5 a 15 minutos",
      ...(getBaseData().settings || {}),
    };
    const saved = safeJson(localStorage.getItem(KEYS.SETTINGS), {});
    const merged = { ...base, ...saved };
    merged.pixDiscountEnabled = merged.pixDiscountEnabled !== false;
    return merged;
  }

  function getEffectivePixDiscountPercent(settings) {
    const s = settings || getSettings();
    if (s.pixDiscountEnabled === false) return 0;
    return Math.min(50, Math.max(0, Number(s.pixDiscountPercent ?? 5) || 0));
  }

  function saveSettings(newSettings) {
    const current = getSettings();
    const clean = {
      storeName: sanitizeText(newSettings.storeName ?? current.storeName ?? "PhoenixStore", 60),
      whatsappNumber:
        sanitizeText(newSettings.whatsappNumber ?? current.whatsappNumber ?? "554788881427", 25).replace(/\D/g, "") ||
        "554788881427",
      discordUrl: sanitizeText(newSettings.discordUrl ?? current.discordUrl ?? "https://discord.gg/phoenixstore", 200),
      pixDiscountEnabled:
        newSettings.pixDiscountEnabled !== undefined
          ? Boolean(newSettings.pixDiscountEnabled)
          : current.pixDiscountEnabled !== false,
      pixDiscountPercent: Math.min(
        50,
        Math.max(0, Number(newSettings.pixDiscountPercent ?? current.pixDiscountPercent ?? 5) || 0)
      ),
      averageDeliveryTime: sanitizeText(newSettings.averageDeliveryTime ?? current.averageDeliveryTime ?? "5 a 15 minutos", 60),
    };
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(clean));
    const sb = getSupabase();
    if (sb) {
      sb.from("store_config")
        .upsert({
          key: "settings",
          value: clean,
          updated_at: new Date().toISOString(),
        })
        .then(() => {})
        .catch(() => {});
    }
    notifySync("SETTINGS_UPDATED", clean);
    return clean;
  }

  // ==========================================================================
  // POP-UP DE DESCONTO & CUPONS DE DESCONTO
  // ==========================================================================
  function getPromoPopup() {
    const def = {
      enabled: false,
      imageData: "",
      title: "",
      subtitle: "",
      couponCode: "",
      ctaText: "",
      ctaUrl: "",
      frequency: "once_per_session",
      updatedAt: "",
    };
    const saved = safeJson(localStorage.getItem(KEYS.PROMO_POPUP), null);
    if (!saved || typeof saved !== "object") return def;
    return {
      ...def,
      ...saved,
      enabled: Boolean(saved.enabled),
      imageData: sanitizeImageSrc(saved.imageData || ""),
      couponCode: normalizeCouponCode(saved.couponCode || ""),
      ctaUrl: sanitizeLinkUrl(saved.ctaUrl || ""),
      frequency: saved.frequency === "always" ? "always" : "once_per_session",
    };
  }

  function savePromoPopup(popupObj) {
    const clean = {
      enabled: Boolean(popupObj.enabled),
      imageData: sanitizeImageSrc(popupObj.imageData || ""),
      title: sanitizeText(popupObj.title || "", 100),
      subtitle: sanitizeText(popupObj.subtitle || "", 240),
      couponCode: normalizeCouponCode(popupObj.couponCode || ""),
      ctaText: sanitizeText(popupObj.ctaText || "", 60),
      ctaUrl: sanitizeLinkUrl(popupObj.ctaUrl || ""),
      frequency: popupObj.frequency === "always" ? "always" : "once_per_session",
      updatedAt: new Date().toISOString(),
    };

    try {
      localStorage.setItem(KEYS.PROMO_POPUP, JSON.stringify(clean));
    } catch (_) {
      throw new Error("A imagem é muito grande para salvar no navegador. Use uma imagem menor ou link HTTPS.");
    }

    const sb = getSupabase();
    if (sb) {
      sb.from("store_config")
        .upsert({
          key: "promo_popup",
          value: clean,
          updated_at: clean.updatedAt,
        })
        .then(() => {})
        .catch(() => {});
    }

    notifySync("POPUP_UPDATED", clean);
    return clean;
  }

  function getCoupons() {
    const list = safeJson(localStorage.getItem(KEYS.COUPONS), []);
    if (!Array.isArray(list)) return [];
    return list.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  }

  function saveCouponsList(list) {
    localStorage.setItem(KEYS.COUPONS, JSON.stringify(list));
    const sb = getSupabase();
    if (sb) {
      sb.from("store_config")
        .upsert({
          key: "coupons",
          value: list,
          updated_at: new Date().toISOString(),
        })
        .then(() => {})
        .catch(() => {});
    }
    notifySync("COUPONS_UPDATED", list);
  }

  function saveCoupon(couponObj) {
    const code = normalizeCouponCode(couponObj.code);
    if (code.length < 2) {
      throw new Error("Informe um código de desconto com pelo menos 2 caracteres.");
    }
    const type = couponObj.type === "fixed" ? "fixed" : "percent";
    const rawVal = Number(couponObj.value) || 0;
    const value =
      type === "fixed"
        ? Math.min(99999, Math.max(0.01, Number(rawVal.toFixed(2))))
        : Math.min(90, Math.max(1, Math.round(rawVal)));
    const minOrder = Math.max(0, Number((Number(couponObj.minOrder) || 0).toFixed(2)));
    const now = new Date().toISOString();

    const list = getCoupons();
    const idx = list.findIndex((c) => c.code === code);
    const clean = {
      code,
      type,
      value,
      minOrder,
      description: sanitizeText(couponObj.description || "", 120),
      active: couponObj.active !== false,
      createdAt: idx >= 0 ? list[idx].createdAt || now : now,
      updatedAt: now,
    };

    if (idx >= 0) list[idx] = clean;
    else list.unshift(clean);

    saveCouponsList(list);
    return clean;
  }

  function toggleCoupon(rawCode) {
    const code = normalizeCouponCode(rawCode);
    const list = getCoupons();
    const idx = list.findIndex((c) => c.code === code);
    if (idx === -1) return null;
    list[idx].active = !list[idx].active;
    list[idx].updatedAt = new Date().toISOString();
    saveCouponsList(list);
    return list[idx];
  }

  function deleteCoupon(rawCode) {
    const code = normalizeCouponCode(rawCode);
    const list = getCoupons().filter((c) => c.code !== code);
    saveCouponsList(list);
  }

  function validateCoupon(rawCode, subtotal = 0) {
    const code = normalizeCouponCode(rawCode);
    if (!code) {
      return { valid: false, error: "Digite um código de desconto." };
    }
    const coupon = getCoupons().find((c) => c.code === code);
    if (!coupon) {
      return { valid: false, error: "Cupom inválido ou não encontrado." };
    }
    if (!coupon.active) {
      return { valid: false, error: "Este cupom está pausado no momento." };
    }
    const sub = Math.max(0, Number(subtotal) || 0);
    if (sub > 0 && coupon.minOrder > 0 && sub < coupon.minOrder) {
      const minFormatted = coupon.minOrder.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
      return { valid: false, error: `Pedido mínimo de ${minFormatted} para usar este cupom.` };
    }
    const discountAmount =
      coupon.type === "fixed"
        ? Number(Math.min(sub, coupon.value).toFixed(2))
        : Number((sub * (coupon.value / 100)).toFixed(2));
    return { valid: true, coupon, discountAmount };
  }

  function getMergedGames(baseGames) {
    const deleted = new Set(safeJson(localStorage.getItem(KEYS.DELETED_GAMES), []));
    const savedMap = safeJson(localStorage.getItem(KEYS.GAMES), {});
    const result = [];
    const seen = new Set();

    (baseGames || []).forEach((g) => {
      if (deleted.has(g.id)) return;
      seen.add(g.id);
      const ov = savedMap[g.id];
      const merged = ov ? { ...clone(g), ...clone(ov) } : clone(g);
      if (ov && (ov.bannerImage === undefined || ov.bannerImage === null)) {
        merged.bannerImage = g.bannerImage || "";
      }
      if (ov && !ov.bannerSubtitle && g.bannerSubtitle) {
        merged.bannerSubtitle = g.bannerSubtitle;
      }
      if (ov && !ov.bannerPosition && g.bannerPosition) {
        merged.bannerPosition = g.bannerPosition;
      }
      merged.bannerActive = merged.bannerActive !== false;
      merged.bannerImage = sanitizeImageSrc(merged.bannerImage || "");
      result.push(merged);
    });

    Object.keys(savedMap).forEach((id) => {
      if (!seen.has(id) && !deleted.has(id)) {
        const merged = clone(savedMap[id]);
        merged.bannerActive = merged.bannerActive !== false;
        merged.bannerImage = sanitizeImageSrc(merged.bannerImage || "");
        result.push(merged);
      }
    });

    return result;
  }

  function getMergedProducts(baseProducts) {
    const deleted = new Set(safeJson(localStorage.getItem(KEYS.DELETED_PRODUCTS), []));
    const savedMap = safeJson(localStorage.getItem(KEYS.PRODUCTS), {});
    const result = [];
    const seen = new Set();

    (baseProducts || []).forEach((p) => {
      if (deleted.has(p.id)) return;
      seen.add(p.id);
      const merged = savedMap[p.id] ? { ...clone(p), ...clone(savedMap[p.id]) } : clone(p);
      if (savedMap[p.id] && savedMap[p.id].leagueIds === undefined && Array.isArray(p.leagueIds)) {
        merged.leagueIds = clone(p.leagueIds);
      }
      if (savedMap[p.id] && savedMap[p.id].largeIcon === undefined && p.largeIcon) {
        merged.largeIcon = true;
      }
      if (merged.stockQty === undefined || merged.stockQty === null) merged.stockQty = 999;
      if (merged.active !== false) result.push(merged);
    });

    Object.keys(savedMap).forEach((id) => {
      if (!seen.has(id) && !deleted.has(id)) {
        const p = clone(savedMap[id]);
        if (p.stockQty === undefined || p.stockQty === null) p.stockQty = 999;
        if (p.active !== false) result.push(p);
      }
    });

    return result;
  }

  function getMergedStoreData(baseData) {
    const base = baseData || getBaseData();
    return {
      settings: getSettings(),
      games: getMergedGames(base.games || []),
      categories: clone(base.categories || []),
      products: getMergedProducts(base.products || []),
    };
  }

  // ==========================================================================
  // HIDRATAÇÃO EM TEMPO REAL DA LOJA PÚBLICA (index.html)
  // ==========================================================================
  let baseSnapshot = null;

  function applyMergedToStore(storeRef) {
    if (!baseSnapshot) {
      baseSnapshot = clone(storeRef);
    }
    const merged = getMergedStoreData(baseSnapshot);
    storeRef.settings = merged.settings;
    storeRef.games.length = 0;
    merged.games.forEach((g) => storeRef.games.push(g));
    storeRef.products.length = 0;
    merged.products.forEach((p) => storeRef.products.push(p));

    if (window.state) {
      const hasGame = storeRef.games.some((g) => g.id === window.state.activeGameId);
      if (!hasGame && storeRef.games.length > 0) {
        window.state.activeGameId = storeRef.games[0].id;
        window.state.activeLeagueId = (storeRef.games[0].leagues && storeRef.games[0].leagues[0]?.id) || "";
      }
      storeRef.products.forEach((p) => {
        if (!window.state.quantities[p.id]) {
          window.state.quantities[p.id] = p.minQty || 1;
        }
      });
    }
  }

  function hydrateStore(storeRef, onUpdate) {
    if (!storeRef) return;
    applyMergedToStore(storeRef);

    syncListeners.add((ev) => {
      if (
        [
          "GAMES_UPDATED",
          "PRODUCTS_UPDATED",
          "SETTINGS_UPDATED",
          "POPUP_UPDATED",
          "COUPONS_UPDATED",
          "CUSTOM_ICONS_UPDATED",
          "CATALOG_RESET",
          "STORAGE_SYNC",
        ].includes(ev.type)
      ) {
        applyMergedToStore(storeRef);
        if (typeof onUpdate === "function") onUpdate();
      }
    });

    // Busca em segundo plano no Supabase (se as tabelas estiverem populadas/migradas)
    const sb = getSupabase();
    if (sb) {
      sb.from("products")
        .select("*")
        .then(({ data, error }) => {
          if (!error && Array.isArray(data) && data.length > 0) {
            const savedMap = safeJson(localStorage.getItem(KEYS.PRODUCTS), {});
            const baseProductIds = new Set(((baseSnapshot && baseSnapshot.products) || []).map((p) => p.id));
            let changed = false;
            data.forEach((row) => {
              if (LEGACY_REMOVED_SET.has(row.id) && !baseProductIds.has(row.id)) return;
              if (!savedMap[row.id]) {
                savedMap[row.id] = {
                  id: row.id,
                  gameId: row.game_id,
                  categoryId: row.category_id,
                  name: row.name,
                  subtitle: row.subtitle || "",
                  badge: row.badge || null,
                  featured: Boolean(row.featured),
                  pricePerUnit: Number(row.price_per_unit) || 0,
                  customPriceLabel: row.custom_price_label || null,
                  unitLabel: row.unit_label || "1x Unidade",
                  minQty: row.min_qty || 1,
                  stepQty: row.step_qty || 1,
                  stockQty: row.stock_qty ?? 999,
                  stockStatus: row.stock_status || "Em Estoque",
                  iconFile: row.icon_file || null,
                  imageUrl: row.image_url ? sanitizeProductImageRef(row.image_url) || null : null,
                  rarityColor: row.rarity_color || "orange",
                  highlights: Array.isArray(row.highlights) ? row.highlights : [],
                  quickPresets: Array.isArray(row.quick_presets) ? row.quick_presets : [1, 5, 10],
                  active: row.active !== false,
                };
                changed = true;
              }
            });
            if (changed) {
              localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(savedMap));
              applyMergedToStore(storeRef);
              if (typeof onUpdate === "function") onUpdate();
            }
          }
        })
        .catch(() => {});

      sb.from("games")
        .select("*")
        .order("sort_order", { ascending: true })
        .then(({ data, error }) => {
          if (!error && Array.isArray(data) && data.length > 0) {
            const savedGames = safeJson(localStorage.getItem(KEYS.GAMES), {});
            let changed = false;
            data.forEach((row) => {
              if (!savedGames[row.id]) {
                const isOldOverride = !row.updated_at || new Date(row.updated_at) < new Date(GAMES_CUTOFF_ISO);
                const forceActive = isOldOverride && ACTIVATED_CNL_GAMES_SET.has(row.id);
                savedGames[row.id] = {
                  id: row.id,
                  name: row.name,
                  shortName: row.short_name,
                  tag: forceActive ? "ATIVO" : row.tag || "ATIVO",
                  status: forceActive ? "ativo" : row.status || "ativo",
                  description: row.description || "",
                  leagues: Array.isArray(row.leagues) ? row.leagues : [],
                  iconFile: row.icon_file || null,
                  bannerActive: row.banner_active !== false,
                  bannerImage: sanitizeImageSrc(row.banner_image || ""),
                  bannerSubtitle: sanitizeText(row.banner_subtitle || "", 60),
                  bannerPosition: row.banner_position === "object-center" ? "object-center" : "object-top",
                };
                changed = true;
              }
            });
            if (changed) {
              localStorage.setItem(KEYS.GAMES, JSON.stringify(savedGames));
              applyMergedToStore(storeRef);
              if (typeof onUpdate === "function") onUpdate();
            }
          }
        })
        .catch(() => {});

      sb.from("store_config")
        .select("*")
        .then(({ data, error }) => {
          if (!error && Array.isArray(data) && data.length > 0) {
            let changed = false;
            data.forEach((row) => {
              if (row.key === "promo_popup" && row.value && typeof row.value === "object") {
                const localPop = safeJson(localStorage.getItem(KEYS.PROMO_POPUP), null);
                if (!localPop || !localPop.updatedAt || new Date(row.updated_at) > new Date(localPop.updatedAt)) {
                  localStorage.setItem(KEYS.PROMO_POPUP, JSON.stringify(row.value));
                  notifySync("POPUP_UPDATED", row.value);
                  changed = true;
                }
              } else if (row.key === "coupons" && Array.isArray(row.value)) {
                localStorage.setItem(KEYS.COUPONS, JSON.stringify(row.value));
                notifySync("COUPONS_UPDATED", row.value);
                changed = true;
              } else if (row.key === "settings" && row.value && typeof row.value === "object") {
                localStorage.setItem(KEYS.SETTINGS, JSON.stringify(row.value));
                applyMergedToStore(storeRef);
                changed = true;
              } else if (row.key === "games_overrides" && row.value && typeof row.value === "object") {
                const localMeta = safeJson(localStorage.getItem("phoenix_games_overrides_meta_v1"), null);
                if (!localMeta || !localMeta.updatedAt || new Date(row.updated_at) > new Date(localMeta.updatedAt)) {
                  if (row.value.savedMap && typeof row.value.savedMap === "object") {
                    const isOldOverride = !row.updated_at || new Date(row.updated_at) < new Date(GAMES_CUTOFF_ISO);
                    if (isOldOverride) {
                      ACTIVATED_CNL_GAMES.forEach((id) => {
                        if (row.value.savedMap[id]) {
                          row.value.savedMap[id].status = "ativo";
                          row.value.savedMap[id].tag = "ATIVO";
                        }
                      });
                    }
                    localStorage.setItem(KEYS.GAMES, JSON.stringify(row.value.savedMap));
                  }
                  if (Array.isArray(row.value.deleted)) {
                    localStorage.setItem(KEYS.DELETED_GAMES, JSON.stringify(row.value.deleted));
                  }
                  localStorage.setItem("phoenix_games_overrides_meta_v1", JSON.stringify({ updatedAt: row.updated_at }));
                  applyMergedToStore(storeRef);
                  notifySync("GAMES_UPDATED", row.value);
                  changed = true;
                }
              } else if (row.key === "custom_icons" && row.value && typeof row.value === "object") {
                const localState = getIconLibraryState();
                if (!localState.updatedAt || (row.updated_at && new Date(row.updated_at) > new Date(localState.updatedAt))) {
                  const normalizedRemote = {
                    customIcons: Array.isArray(row.value.customIcons) ? row.value.customIcons : [],
                    overrides: row.value.overrides && typeof row.value.overrides === "object" ? row.value.overrides : {},
                    updatedAt: row.value.updatedAt || row.updated_at || new Date().toISOString(),
                  };
                  try {
                    localStorage.setItem(KEYS.CUSTOM_ICONS, JSON.stringify(normalizedRemote));
                  } catch (_) {}
                  notifySync("CUSTOM_ICONS_UPDATED", normalizedRemote);
                  changed = true;
                }
              } else if (row.key === "products_overrides" && row.value && typeof row.value === "object") {
                const localMeta = safeJson(localStorage.getItem(KEYS.PRODUCTS_OVERRIDES_META), null);
                if (!localMeta || !localMeta.updatedAt || (row.updated_at && new Date(row.updated_at) > new Date(localMeta.updatedAt))) {
                  const baseProductIds = new Set(((baseSnapshot && baseSnapshot.products) || []).map((p) => p.id));
                  if (row.value.savedMap && typeof row.value.savedMap === "object") {
                    const filteredMap = {};
                    Object.keys(row.value.savedMap).forEach((pid) => {
                      if (LEGACY_REMOVED_SET.has(pid) && !baseProductIds.has(pid)) return;
                      filteredMap[pid] = row.value.savedMap[pid];
                    });
                    try {
                      localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(filteredMap));
                    } catch (_) {}
                  }
                  if (Array.isArray(row.value.deleted)) {
                    localStorage.setItem(KEYS.DELETED_PRODUCTS, JSON.stringify(row.value.deleted));
                  }
                  localStorage.setItem(
                    KEYS.PRODUCTS_OVERRIDES_META,
                    JSON.stringify({ updatedAt: row.updated_at || row.value.updatedAt || new Date().toISOString() })
                  );
                  applyMergedToStore(storeRef);
                  notifySync("PRODUCTS_UPDATED", row.value);
                  changed = true;
                }
              }
            });
            if (changed && typeof onUpdate === "function") onUpdate();
          }
        })
        .catch(() => {});
    }
  }

  // ==========================================================================
  // CRUD DE JOGOS & LIGAS (USADO NO admin.html)
  // ==========================================================================
  function syncGamesOverridesToSupabase(savedMap, deletedList) {
    const now = new Date().toISOString();
    try {
      localStorage.setItem("phoenix_games_overrides_meta_v1", JSON.stringify({ updatedAt: now }));
    } catch (_) {}
    const sb = getSupabase();
    if (sb) {
      sb.from("store_config")
        .upsert({
          key: "games_overrides",
          value: { savedMap, deleted: deletedList, updatedAt: now },
          updated_at: now,
        })
        .then(() => {})
        .catch(() => {});
    }
  }

  function saveGame(gameObj) {
    const cleanId =
      sanitizeText(gameObj.id, 40)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "_") || "game_" + Date.now().toString(36);

    const leagues = Array.isArray(gameObj.leagues) && gameObj.leagues.length > 0
      ? gameObj.leagues.map((l, idx) => ({
          id: sanitizeText(l.id || `${cleanId}-l${idx + 1}`, 50),
          name: sanitizeText(l.name || "Liga Principal", 80),
          badge: sanitizeText(l.badge || "Softcore", 30),
        }))
      : [{ id: `${cleanId}-softcore`, name: "Servidor Principal", badge: "Principal" }];

    const cleanGame = {
      id: cleanId,
      name: sanitizeText(gameObj.name, 80) || "Novo Jogo",
      shortName: sanitizeText(gameObj.shortName || gameObj.name, 40) || "Jogo",
      tag: sanitizeText(gameObj.tag || (gameObj.status === "ativo" ? "ATIVO" : "EM BREVE"), 30),
      status: gameObj.status === "em_breve" ? "em_breve" : "ativo",
      description: sanitizeText(gameObj.description, 300),
      leagues,
      iconFile: sanitizeText(gameObj.iconFile || "", 80) || null,
      bannerActive: gameObj.bannerActive !== false,
      bannerImage: sanitizeImageSrc(gameObj.bannerImage || ""),
      bannerSubtitle: sanitizeText(gameObj.bannerSubtitle || "", 60),
      bannerPosition: gameObj.bannerPosition === "object-center" ? "object-center" : "object-top",
    };

    const savedMap = safeJson(localStorage.getItem(KEYS.GAMES), {});
    savedMap[cleanId] = cleanGame;
    try {
      localStorage.setItem(KEYS.GAMES, JSON.stringify(savedMap));
    } catch (_) {
      throw new Error("A imagem do banner é muito grande para salvar no navegador. Use uma imagem menor ou link HTTPS.");
    }

    const deleted = safeJson(localStorage.getItem(KEYS.DELETED_GAMES), []).filter((x) => x !== cleanId);
    localStorage.setItem(KEYS.DELETED_GAMES, JSON.stringify(deleted));

    syncGamesOverridesToSupabase(savedMap, deleted);

    const sb = getSupabase();
    if (sb) {
      sb.from("games")
        .upsert({
          id: cleanGame.id,
          name: cleanGame.name,
          short_name: cleanGame.shortName,
          tag: cleanGame.tag,
          status: cleanGame.status,
          description: cleanGame.description,
          leagues: cleanGame.leagues,
          icon_file: cleanGame.iconFile,
          updated_at: new Date().toISOString(),
        })
        .then(() => {})
        .catch(() => {});
    }

    notifySync("GAMES_UPDATED", cleanGame);
    return cleanGame;
  }

  function deleteGame(gameId) {
    const cleanId = sanitizeText(gameId, 40);
    const savedMap = safeJson(localStorage.getItem(KEYS.GAMES), {});
    delete savedMap[cleanId];
    localStorage.setItem(KEYS.GAMES, JSON.stringify(savedMap));

    const deleted = new Set(safeJson(localStorage.getItem(KEYS.DELETED_GAMES), []));
    deleted.add(cleanId);
    const deletedList = Array.from(deleted);
    localStorage.setItem(KEYS.DELETED_GAMES, JSON.stringify(deletedList));

    syncGamesOverridesToSupabase(savedMap, deletedList);

    const sb = getSupabase();
    if (sb) {
      sb.from("games").delete().eq("id", cleanId).then(() => {}).catch(() => {});
    }

    notifySync("GAMES_UPDATED", { deletedId: cleanId });
  }

  // ==========================================================================
  // BIBLIOTECA DE ÍCONES (UPLOAD / ALTERAÇÃO / EXCLUSÃO / RESTAURAÇÃO)
  // ==========================================================================
  function getIconLibraryState() {
    const raw = safeJson(localStorage.getItem(KEYS.CUSTOM_ICONS), null);
    return {
      customIcons: raw && Array.isArray(raw.customIcons) ? raw.customIcons : [],
      overrides: raw && raw.overrides && typeof raw.overrides === "object" ? raw.overrides : {},
      updatedAt: (raw && raw.updatedAt) || null,
    };
  }

  function saveIconLibraryState(nextState) {
    const now = new Date().toISOString();
    const normalized = {
      customIcons: Array.isArray(nextState?.customIcons) ? nextState.customIcons : [],
      overrides: nextState && typeof nextState.overrides === "object" && nextState.overrides !== null ? nextState.overrides : {},
      updatedAt: now,
    };

    try {
      localStorage.setItem(KEYS.CUSTOM_ICONS, JSON.stringify(normalized));
    } catch (_) {
      throw new Error("Espaço do navegador cheio para salvar mais ícones. Exclua ícones antigos ou use imagens menores.");
    }

    const sb = getSupabase();
    if (sb) {
      sb.from("store_config")
        .upsert({
          key: "custom_icons",
          value: normalized,
          updated_at: now,
        })
        .then(() => {})
        .catch(() => {});
    }

    notifySync("CUSTOM_ICONS_UPDATED", normalized);
    return normalized;
  }

  function getAllCatalogIcons() {
    const state = getIconLibraryState();
    const builtinMap = {};

    AVAILABLE_ICONS.forEach((entry) => {
      if (!entry || !entry.file) return;
      builtinMap[entry.file] = {
        id: entry.file,
        file: entry.file,
        defaultLabel: entry.label || entry.file,
        defaultSrc: `./assets/icons/${entry.file}`,
      };
    });

    const base = getBaseData();
    const gamesById = {};
    (base.games || []).forEach((g) => {
      gamesById[g.id] = g;
    });

    (base.products || []).forEach((p) => {
      const file = p && p.iconFile ? String(p.iconFile).trim() : "";
      if (!file || builtinMap[file]) return;
      const g = gamesById[p.gameId];
      const gamePrefix = (g && (g.shortName || g.name)) || "Loja";
      builtinMap[file] = {
        id: file,
        file,
        defaultLabel: `${gamePrefix} — ${p.name || file}`,
        defaultSrc: `./assets/icons/${file}`,
      };
    });

    const builtinIcons = Object.values(builtinMap).map((entry) => {
      const ov = state.overrides[entry.file] || null;
      const isDeleted = Boolean(ov && ov.deleted);
      const isOverridden = Boolean(ov && !ov.deleted && (ov.src || ov.label));
      const ovSrc = ov && !ov.deleted && ov.src ? sanitizeImageSrc(ov.src) : "";
      return {
        id: entry.file,
        file: entry.file,
        kind: "builtin",
        label: (ov && ov.label) || entry.defaultLabel,
        defaultLabel: entry.defaultLabel,
        src: ovSrc || entry.defaultSrc,
        defaultSrc: entry.defaultSrc,
        isOverridden,
        isDeleted,
        updatedAt: (ov && ov.updatedAt) || null,
      };
    });

    const customIcons = (state.customIcons || []).map((ic) => ({
      id: ic.id,
      kind: "custom",
      ref: `custom-icon:${ic.id}`,
      label: ic.label || "Ícone Personalizado",
      src: sanitizeImageSrc(ic.src) || "./assets/favicon.png",
      createdAt: ic.createdAt || null,
      updatedAt: ic.updatedAt || null,
    }));

    return { customIcons, builtinIcons };
  }

  function resolveProductIcon(product) {
    const fallback = "./assets/favicon.png";
    if (!product) return fallback;

    const iconState = getIconLibraryState();

    if (product.imageUrl) {
      const img = String(product.imageUrl).trim();
      if (img.startsWith("custom-icon:")) {
        const id = img.slice("custom-icon:".length);
        const found = (iconState.customIcons || []).find((c) => c.id === id);
        if (found) {
          const clean = sanitizeImageSrc(found.src);
          if (clean) return clean;
        }
        return fallback;
      }
      const cleanUrl = sanitizeImageSrc(img);
      if (cleanUrl) return cleanUrl;
    }

    if (product.iconFile) {
      const ov = iconState.overrides[product.iconFile];
      if (ov && ov.deleted) return fallback;
      if (ov && ov.src) {
        const cleanOv = sanitizeImageSrc(ov.src);
        if (cleanOv) return cleanOv;
      }
      return `./assets/icons/${product.iconFile}`;
    }

    return fallback;
  }

  function addCustomIcon({ label, src }) {
    const cleanSrc = sanitizeImageSrc(src);
    if (!cleanSrc) throw new Error("Imagem inválida para o ícone.");
    const now = new Date().toISOString();
    const id = `ic_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const newIcon = {
      id,
      label: sanitizeText(label, 60) || "Ícone Personalizado",
      src: cleanSrc,
      createdAt: now,
      updatedAt: now,
    };
    const state = getIconLibraryState();
    state.customIcons = [newIcon, ...state.customIcons];
    saveIconLibraryState(state);
    return newIcon;
  }

  function updateCustomIcon(id, { label, src } = {}) {
    const state = getIconLibraryState();
    const idx = (state.customIcons || []).findIndex((c) => c.id === id);
    if (idx === -1) throw new Error("Ícone personalizado não encontrado.");
    const current = { ...state.customIcons[idx] };
    if (label !== undefined) {
      const cleanLabel = sanitizeText(label, 60);
      if (cleanLabel) current.label = cleanLabel;
    }
    if (src !== undefined) {
      const cleanSrc = sanitizeImageSrc(src);
      if (!cleanSrc) throw new Error("Imagem inválida para substituição.");
      current.src = cleanSrc;
    }
    current.updatedAt = new Date().toISOString();
    state.customIcons[idx] = current;
    saveIconLibraryState(state);
    return current;
  }

  function deleteCustomIcon(id) {
    const state = getIconLibraryState();
    state.customIcons = (state.customIcons || []).filter((c) => c.id !== id);
    saveIconLibraryState(state);

    const savedMap = safeJson(localStorage.getItem(KEYS.PRODUCTS), {});
    const targetRef = `custom-icon:${id}`;
    let changed = false;
    Object.keys(savedMap).forEach((pid) => {
      if (savedMap[pid] && savedMap[pid].imageUrl === targetRef) {
        savedMap[pid].imageUrl = null;
        changed = true;
      }
    });
    if (changed) {
      localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(savedMap));
      const deleted = safeJson(localStorage.getItem(KEYS.DELETED_PRODUCTS), []);
      syncProductsOverridesToSupabase(savedMap, deleted);
      notifySync("PRODUCTS_UPDATED", { clearedCustomIcon: id });
    }
  }

  function overrideBuiltinIcon(file, { src, label } = {}) {
    const cleanFile = sanitizeText(file, 80);
    if (!cleanFile) throw new Error("Arquivo de ícone inválido.");
    const now = new Date().toISOString();
    const state = getIconLibraryState();
    const prev = state.overrides[cleanFile] || {};
    let cleanSrc = prev.src || "";
    if (src !== undefined) {
      cleanSrc = sanitizeImageSrc(src);
      if (!cleanSrc) throw new Error("Imagem inválida para substituição.");
    }
    state.overrides[cleanFile] = {
      ...prev,
      ...(cleanSrc ? { src: cleanSrc } : {}),
      ...(label !== undefined ? { label: sanitizeText(label, 60) || prev.label } : {}),
      deleted: false,
      updatedAt: now,
    };
    saveIconLibraryState(state);
    return state.overrides[cleanFile];
  }

  function deleteBuiltinIcon(file) {
    const cleanFile = sanitizeText(file, 80);
    if (!cleanFile) return;
    const state = getIconLibraryState();
    state.overrides[cleanFile] = {
      ...(state.overrides[cleanFile] || {}),
      deleted: true,
      updatedAt: new Date().toISOString(),
    };
    saveIconLibraryState(state);
  }

  function restoreBuiltinIcon(file) {
    const cleanFile = sanitizeText(file, 80);
    if (!cleanFile) return;
    const state = getIconLibraryState();
    if (state.overrides[cleanFile]) {
      delete state.overrides[cleanFile];
      saveIconLibraryState(state);
    }
  }

  // ==========================================================================
  // CRUD DE PRODUTOS, SERVIÇOS & ESTOQUE (USADO NO admin.html)
  // ==========================================================================
  function syncProductsOverridesToSupabase(savedMap, deletedList) {
    const now = new Date().toISOString();
    try {
      localStorage.setItem(KEYS.PRODUCTS_OVERRIDES_META, JSON.stringify({ updatedAt: now }));
    } catch (_) {}
    const sb = getSupabase();
    if (sb) {
      sb.from("store_config")
        .upsert({
          key: "products_overrides",
          value: { savedMap, deleted: deletedList, updatedAt: now },
          updated_at: now,
        })
        .then(() => {})
        .catch(() => {});
    }
  }

  function saveProduct(prodObj) {
    const gameId = sanitizeText(prodObj.gameId || "poe2", 40);
    const cleanId =
      sanitizeText(prodObj.id, 80)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "-") || `${gameId}-${Date.now().toString(36)}`;

    const priceNum = Math.max(0, Number(prodObj.pricePerUnit) || 0);
    const presets = Array.isArray(prodObj.quickPresets) && prodObj.quickPresets.length > 0
      ? prodObj.quickPresets.map((n) => Math.max(1, parseInt(n, 10) || 1))
      : [1, 5, 10];
    const highlights = Array.isArray(prodObj.highlights)
      ? prodObj.highlights.map((h) => sanitizeText(h, 140)).filter(Boolean)
      : ["Entrega rápida direto no seu Hideout", "Trade face-to-face seguro no Hideout"];

    const cleanProd = {
      id: cleanId,
      gameId,
      categoryId: ["currency", "services", "items", "topup"].includes(prodObj.categoryId) ? prodObj.categoryId : "currency",
      name: sanitizeText(prodObj.name, 100) || "Produto sem nome",
      subtitle: sanitizeText(prodObj.subtitle, 240),
      badge: prodObj.badge ? sanitizeText(prodObj.badge, 40) : null,
      featured: Boolean(prodObj.featured),
      pricePerUnit: Number(priceNum.toFixed(2)),
      customPriceLabel: priceNum <= 0 ? sanitizeText(prodObj.customPriceLabel || "Sob Consulta", 40) : null,
      unitLabel: sanitizeText(prodObj.unitLabel || "1x Unidade", 60),
      minQty: Math.max(1, parseInt(prodObj.minQty, 10) || 1),
      stepQty: Math.max(1, parseInt(prodObj.stepQty, 10) || 1),
      quickPresets: presets,
      stockQty: Math.max(0, parseInt(prodObj.stockQty, 10) || 0),
      stockStatus: sanitizeText(prodObj.stockStatus || "Em Estoque", 80),
      iconFile: sanitizeText(prodObj.iconFile || "", 80) || null,
      imageUrl: prodObj.imageUrl ? sanitizeProductImageRef(prodObj.imageUrl) || null : null,
      largeIcon: Boolean(prodObj.largeIcon),
      rarityColor: ["amber", "orange", "purple", "red", "cyan"].includes(prodObj.rarityColor)
        ? prodObj.rarityColor
        : "orange",
      ...(Array.isArray(prodObj.leagueIds) && prodObj.leagueIds.length > 0
        ? { leagueIds: prodObj.leagueIds.map((id) => sanitizeText(id, 50)).filter(Boolean) }
        : {}),
      highlights,
      active: true,
    };

    const savedMap = safeJson(localStorage.getItem(KEYS.PRODUCTS), {});
    savedMap[cleanId] = cleanProd;
    try {
      localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(savedMap));
    } catch (_) {
      throw new Error("A imagem do ícone é muito grande para salvar no navegador. Use uma imagem menor ou link HTTPS.");
    }

    const deleted = safeJson(localStorage.getItem(KEYS.DELETED_PRODUCTS), []).filter((x) => x !== cleanId);
    localStorage.setItem(KEYS.DELETED_PRODUCTS, JSON.stringify(deleted));

    syncProductsOverridesToSupabase(savedMap, deleted);

    const sb = getSupabase();
    if (sb) {
      sb.from("products")
        .upsert({
          id: cleanProd.id,
          game_id: cleanProd.gameId,
          category_id: cleanProd.categoryId,
          name: cleanProd.name,
          subtitle: cleanProd.subtitle,
          badge: cleanProd.badge,
          featured: cleanProd.featured,
          price_per_unit: cleanProd.pricePerUnit,
          custom_price_label: cleanProd.customPriceLabel,
          unit_label: cleanProd.unitLabel,
          min_qty: cleanProd.minQty,
          step_qty: cleanProd.stepQty,
          stock_qty: cleanProd.stockQty,
          stock_status: cleanProd.stockStatus,
          icon_file: cleanProd.iconFile,
          image_url: cleanProd.imageUrl,
          rarity_color: cleanProd.rarityColor,
          highlights: cleanProd.highlights,
          quick_presets: cleanProd.quickPresets,
          active: true,
          updated_at: new Date().toISOString(),
        })
        .then(() => {})
        .catch(() => {});
    }

    notifySync("PRODUCTS_UPDATED", cleanProd);
    return cleanProd;
  }

  function quickUpdateProduct(productId, { pricePerUnit, stockQty, stockStatus, minQty }) {
    const baseAll = getMergedStoreData().products;
    const current = baseAll.find((p) => p.id === productId);
    if (!current) throw new Error("Produto não encontrado.");
    return saveProduct({
      ...current,
      pricePerUnit: Number(pricePerUnit),
      stockQty: Math.max(0, parseInt(stockQty, 10) || 0),
      stockStatus: sanitizeText(stockStatus, 80) || "Em Estoque",
      minQty: Math.max(1, parseInt(minQty, 10) || 1),
    });
  }

  function deleteProduct(productId) {
    const cleanId = sanitizeText(productId, 80);
    const savedMap = safeJson(localStorage.getItem(KEYS.PRODUCTS), {});
    delete savedMap[cleanId];
    localStorage.setItem(KEYS.PRODUCTS, JSON.stringify(savedMap));

    const deleted = new Set(safeJson(localStorage.getItem(KEYS.DELETED_PRODUCTS), []));
    deleted.add(cleanId);
    const deletedList = Array.from(deleted);
    localStorage.setItem(KEYS.DELETED_PRODUCTS, JSON.stringify(deletedList));

    syncProductsOverridesToSupabase(savedMap, deletedList);

    const sb = getSupabase();
    if (sb) {
      sb.from("products").delete().eq("id", cleanId).then(() => {}).catch(() => {});
    }

    notifySync("PRODUCTS_UPDATED", { deletedId: cleanId });
  }

  function resetCatalogToDefault() {
    localStorage.removeItem(KEYS.GAMES);
    localStorage.removeItem(KEYS.PRODUCTS);
    localStorage.removeItem(KEYS.DELETED_GAMES);
    localStorage.removeItem(KEYS.DELETED_PRODUCTS);
    localStorage.removeItem(KEYS.SETTINGS);
    localStorage.removeItem(KEYS.CUSTOM_ICONS);
    localStorage.removeItem(KEYS.PRODUCTS_OVERRIDES_META);
    notifySync("CATALOG_RESET", {});
  }

  // ==========================================================================
  // REGISTRO DE PEDIDOS (CARRINHO -> WHATS) & RELATÓRIO DE VENDAS DO DIA
  // ==========================================================================
  function getOrders() {
    const list = safeJson(localStorage.getItem(KEYS.ORDERS), []);
    return list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }

  function saveOrdersList(orders) {
    localStorage.setItem(KEYS.ORDERS, JSON.stringify(orders));
  }

  function recordOrderFromCart({ cart, ign, payment, channel, settings, coupon }) {
    const list = Array.isArray(cart) ? cart : [];
    if (list.length === 0) return null;

    const cleanIgn = sanitizeText(ign || "Informará no WhatsApp", 60);
    const cleanPay = sanitizeText(payment || "PIX", 60);
    const isPix = cleanPay.includes("PIX");
    const discountPct = getEffectivePixDiscountPercent(settings || getSettings());

    let subtotal = 0;
    let hasConsult = false;
    const items = list.map((item) => {
      const price = Number(item.product?.pricePerUnit) || 0;
      const isConsult = price <= 0;
      if (isConsult) hasConsult = true;
      const qty = Math.max(1, parseInt(item.qty, 10) || 1);
      const lineTotal = isConsult ? 0 : Number((price * qty).toFixed(2));
      subtotal += lineTotal;
      return {
        productId: item.product?.id || "",
        name: sanitizeText(item.product?.name || "Item", 100),
        unitLabel: sanitizeText(item.product?.unitLabel || "", 60),
        gameName: sanitizeText(item.game?.shortName || item.game?.name || "PoE 2", 40),
        leagueName: sanitizeText(item.league?.name || "Liga Atual", 80),
        qty,
        pricePerUnit: price,
        lineTotal,
      };
    });

    const couponCheck = coupon && coupon.code ? validateCoupon(coupon.code, subtotal) : { valid: false };
    let discount = 0;
    let appliedCouponCode = "";
    let appliedCouponLabel = "";

    // Regra: quando há cupom aplicado, desconto PIX e outros descontos são desconsiderados
    if (couponCheck.valid) {
      discount = couponCheck.discountAmount;
      appliedCouponCode = couponCheck.coupon.code;
      appliedCouponLabel =
        couponCheck.coupon.type === "fixed"
          ? `R$ ${couponCheck.coupon.value.toFixed(2)} OFF`
          : `${couponCheck.coupon.value}% OFF`;
    } else if (isPix && discountPct > 0) {
      discount = Number((subtotal * (discountPct / 100)).toFixed(2));
    }

    const total = Number(Math.max(0, subtotal - discount).toFixed(2));
    const orderCode = "PHX-" + Math.floor(1000 + Math.random() * 9000);

    const first = items[0] || {};
    const order = {
      id: "ord-" + Date.now().toString(36),
      orderCode,
      channel: channel === "Discord" ? "Discord" : "WhatsApp",
      clientIgn: cleanIgn,
      gameName: first.gameName || "PoE 2",
      leagueName: first.leagueName || "Liga Atual",
      items,
      hasConsult,
      subtotal: Number(subtotal.toFixed(2)),
      discount,
      couponCode: appliedCouponCode || null,
      couponLabel: appliedCouponLabel || null,
      total,
      paymentMethod: appliedCouponCode ? `${cleanPay} [Cupom: ${appliedCouponCode}]` : cleanPay,
      status: "aguardando_whats", // aguardando_whats | confirmado | entregue | cancelado
      notes: appliedCouponCode ? `Cupom aplicado: ${appliedCouponCode} (${appliedCouponLabel})` : "",
      createdAt: new Date().toISOString(),
    };

    const all = getOrders();
    all.unshift(order);
    saveOrdersList(all);

    const sb = getSupabase();
    if (sb) {
      sb.from("orders")
        .insert({
          order_code: order.orderCode,
          client_name: `Cliente ${order.channel}`,
          client_ign: order.clientIgn,
          game_id: list[0]?.game?.id || "poe2",
          game_name: order.gameName,
          league_name: order.leagueName,
          items: order.items,
          subtotal: order.subtotal,
          discount: order.discount,
          total: order.total,
          payment_method: order.paymentMethod,
          payment_status: "pending",
          payment_reference: order.channel,
          delivery_status: "awaiting_payment",
        })
        .then(() => {})
        .catch(() => {});
    }

    notifySync("ORDER_RECORDED", order);
    return order;
  }

  function addManualOrder({ clientIgn, gameName, leagueName, itemsSummary, total, paymentMethod, status, notes, dateStr }) {
    const cleanIgn = sanitizeText(clientIgn, 60) || "Cliente WhatsApp";
    const totalNum = Math.max(0, Number(total) || 0);
    const orderCode = "PHX-" + Math.floor(1000 + Math.random() * 9000);
    const isoDate = dateStr ? new Date(`${dateStr}T12:00:00`).toISOString() : new Date().toISOString();

    const order = {
      id: "ord-manual-" + Date.now().toString(36),
      orderCode,
      channel: "WhatsApp (Manual)",
      clientIgn: cleanIgn,
      gameName: sanitizeText(gameName || "PoE 2", 40),
      leagueName: sanitizeText(leagueName || "Liga Atual — Softcore", 80),
      items: [
        {
          productId: "manual",
          name: sanitizeText(itemsSummary || "Venda direta via WhatsApp", 140),
          unitLabel: "Lançamento Manual",
          qty: 1,
          pricePerUnit: totalNum,
          lineTotal: totalNum,
        },
      ],
      hasConsult: false,
      subtotal: totalNum,
      discount: 0,
      total: Number(totalNum.toFixed(2)),
      paymentMethod: sanitizeText(paymentMethod || "PIX", 60),
      status: ["aguardando_whats", "confirmado", "entregue", "cancelado"].includes(status) ? status : "confirmado",
      notes: sanitizeText(notes || "", 200),
      createdAt: isoDate,
    };

    const all = getOrders();
    all.unshift(order);
    saveOrdersList(all);
    notifySync("ORDER_RECORDED", order);
    return order;
  }

  function updateOrderStatus(orderCode, newStatus) {
    if (!["aguardando_whats", "confirmado", "entregue", "cancelado"].includes(newStatus)) return null;
    const all = getOrders();
    const idx = all.findIndex((o) => o.orderCode === orderCode);
    if (idx === -1) return null;
    all[idx].status = newStatus;
    saveOrdersList(all);

    const sb = getSupabase();
    if (sb) {
      const paySt = newStatus === "confirmado" || newStatus === "entregue" ? "paid" : newStatus === "cancelado" ? "refunded" : "pending";
      const delSt = newStatus === "entregue" ? "delivered" : newStatus === "confirmado" ? "paid_waiting_seller" : newStatus === "cancelado" ? "cancelled" : "awaiting_payment";
      sb.from("orders")
        .update({ payment_status: paySt, delivery_status: delSt })
        .eq("order_code", orderCode)
        .then(() => {})
        .catch(() => {});
    }

    notifySync("ORDER_UPDATED", { orderCode, status: newStatus });
    return all[idx];
  }

  function deleteOrder(orderCode) {
    const all = getOrders().filter((o) => o.orderCode !== orderCode);
    saveOrdersList(all);
    const sb = getSupabase();
    if (sb) {
      sb.from("orders").delete().eq("order_code", orderCode).then(() => {}).catch(() => {});
    }
    notifySync("ORDER_UPDATED", { deletedCode: orderCode });
  }

  async function fetchOrdersFromSupabase() {
    const sb = getSupabase();
    if (!sb) return getOrders();
    try {
      const { data, error } = await sb
        .from("orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error || !Array.isArray(data)) return getOrders();

      const localOrders = getOrders();
      const mapByCode = {};
      localOrders.forEach((o) => {
        mapByCode[o.orderCode] = o;
      });

      data.forEach((row) => {
        if (!mapByCode[row.order_code]) {
          let st = "aguardando_whats";
          if (row.delivery_status === "delivered") st = "entregue";
          else if (row.delivery_status === "cancelled") st = "cancelado";
          else if (row.payment_status === "paid") st = "confirmado";

          mapByCode[row.order_code] = {
            id: row.id,
            orderCode: row.order_code,
            channel: row.payment_reference || "WhatsApp",
            clientIgn: row.client_ign,
            gameName: row.game_name,
            leagueName: row.league_name,
            items: Array.isArray(row.items) ? row.items : [],
            hasConsult: false,
            subtotal: Number(row.subtotal) || 0,
            discount: Number(row.discount) || 0,
            total: Number(row.total) || 0,
            paymentMethod: row.payment_method,
            status: st,
            notes: "",
            createdAt: row.created_at,
          };
        }
      });

      const merged = Object.values(mapByCode).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      saveOrdersList(merged);
      return merged;
    } catch (_) {
      return getOrders();
    }
  }

  // ==========================================================================
  // AUTENTICAÇÃO E GESTÃO DE EQUIPE (ADMIN vs VENDEDOR)
  // ==========================================================================
  function getStaffUsersInternal() {
    const saved = safeJson(localStorage.getItem(KEYS.STAFF_USERS), null);
    if (!Array.isArray(saved) || saved.length === 0) {
      const seeded = clone(DEFAULT_STAFF_USERS);
      localStorage.setItem(KEYS.STAFF_USERS, JSON.stringify(seeded));
      return seeded;
    }
    let changed = false;
    DEFAULT_STAFF_USERS.forEach((def) => {
      if (!saved.some((u) => u.email.toLowerCase() === def.email)) {
        saved.unshift(clone(def));
        changed = true;
      }
    });
    if (changed) {
      localStorage.setItem(KEYS.STAFF_USERS, JSON.stringify(saved));
    }
    return saved;
  }

  function getAdminSession() {
    const s = safeJson(localStorage.getItem(KEYS.ADMIN_SESSION), null);
    if (!s) return null;
    if (!s.role) {
      s.role = ADMIN_EMAILS.includes((s.email || "").toLowerCase()) ? "admin" : "seller";
    }
    if (!s.id) {
      const found = getStaffUsersInternal().find((u) => u.email.toLowerCase() === (s.email || "").toLowerCase());
      if (found) s.id = found.id;
    }
    return s;
  }

  function getLocalAdminPassHash() {
    return localStorage.getItem(KEYS.ADMIN_LOCAL_PASS) || "";
  }

  function setLocalAdminPass(newPass) {
    const clean = sanitizeText(newPass, 64);
    if (clean.length >= 4 && window.crypto && window.crypto.subtle) {
      sha256Hex(`phx_salt_v1:local:${clean}`).then((h) => {
        localStorage.setItem(KEYS.ADMIN_LOCAL_PASS, h);
      });
    }
  }

  async function sha256Hex(text) {
    if (!window.crypto || !window.crypto.subtle) return "";
    const data = new TextEncoder().encode(text);
    const hashBuf = await window.crypto.subtle.digest("SHA-256", data);
    return Array.from(new Uint8Array(hashBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  function getStaffUsers() {
    const session = getAdminSession();
    if (!session || session.role !== "admin") {
      throw new Error("Acesso negado: Apenas o Administrador pode gerenciar a equipe.");
    }
    return getStaffUsersInternal().map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt,
    }));
  }

  async function addStaffUser({ name, email, password, role }) {
    const session = getAdminSession();
    if (!session || session.role !== "admin") {
      throw new Error("Acesso negado: Apenas o Administrador pode adicionar usuários.");
    }
    const cleanName = sanitizeText(name, 60);
    const cleanEmail = sanitizeText(email, 100).toLowerCase();
    const cleanPass = sanitizeText(password, 64);
    const cleanRole = role === "admin" ? "admin" : "seller";

    if (cleanName.length < 2) throw new Error("Informe o nome (mínimo 2 caracteres).");
    if (!cleanEmail.includes("@") || cleanEmail.length < 5) throw new Error("Informe um e-mail válido.");
    if (cleanPass.length < 4) throw new Error("A senha deve ter pelo menos 4 caracteres.");

    const users = getStaffUsersInternal();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error("Já existe um membro cadastrado com este e-mail.");
    }

    const passHash = await sha256Hex(`phx_salt_v1:${cleanEmail}:${cleanPass}`);
    const newUser = {
      id: `staff-${cleanRole}-` + Date.now().toString(36),
      name: cleanName,
      email: cleanEmail,
      role: cleanRole,
      passHash,
      createdAt: new Date().toISOString(),
    };
    users.push(newUser);
    localStorage.setItem(KEYS.STAFF_USERS, JSON.stringify(users));
    notifySync("STAFF_UPDATED", { id: newUser.id });
    return { id: newUser.id, name: newUser.name, email: newUser.email, role: newUser.role, createdAt: newUser.createdAt };
  }

  function updateStaffUserRole(userId, newRole) {
    const session = getAdminSession();
    if (!session || session.role !== "admin") {
      throw new Error("Acesso negado: Apenas o Administrador pode alterar perfis.");
    }
    if (session.id === userId) {
      throw new Error("Você não pode alterar o perfil da própria conta conectada.");
    }
    const cleanRole = newRole === "admin" ? "admin" : "seller";
    const users = getStaffUsersInternal();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error("Usuário não encontrado.");
    users[idx].role = cleanRole;
    localStorage.setItem(KEYS.STAFF_USERS, JSON.stringify(users));
    notifySync("STAFF_UPDATED", { id: userId, role: cleanRole });
    return { id: users[idx].id, name: users[idx].name, email: users[idx].email, role: users[idx].role };
  }

  async function updateStaffUserPassword(userId, newPassword) {
    const session = getAdminSession();
    if (!session || session.role !== "admin") {
      throw new Error("Acesso negado: Apenas o Administrador pode redefinir senhas.");
    }
    const cleanPass = sanitizeText(newPassword, 64);
    if (cleanPass.length < 4) throw new Error("A nova senha deve ter pelo menos 4 caracteres.");
    const users = getStaffUsersInternal();
    const idx = users.findIndex((u) => u.id === userId);
    if (idx === -1) throw new Error("Usuário não encontrado.");
    users[idx].passHash = await sha256Hex(`phx_salt_v1:${users[idx].email.toLowerCase()}:${cleanPass}`);
    localStorage.setItem(KEYS.STAFF_USERS, JSON.stringify(users));
    notifySync("STAFF_UPDATED", { id: userId });
    return true;
  }

  function deleteStaffUser(userId) {
    const session = getAdminSession();
    if (!session || session.role !== "admin") {
      throw new Error("Acesso negado: Apenas o Administrador pode excluir usuários.");
    }
    if (session.id === userId) {
      throw new Error("Você não pode excluir a própria conta em que está conectado.");
    }
    const users = getStaffUsersInternal();
    const filtered = users.filter((u) => u.id !== userId);
    if (filtered.length === users.length) throw new Error("Usuário não encontrado.");
    localStorage.setItem(KEYS.STAFF_USERS, JSON.stringify(filtered));
    notifySync("STAFF_UPDATED", { deletedId: userId });
    return true;
  }

  async function adminLogin(email, password) {
    const cleanEmail = sanitizeText(email, 100).toLowerCase();
    const cleanPass = sanitizeText(password, 64);

    if (!cleanEmail || !cleanPass) {
      throw new Error("Informe seu e-mail e senha para entrar.");
    }

    const users = getStaffUsersInternal();
    const staffUser = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (!staffUser) {
      throw new Error("E-mail não autorizado para acessar o painel.");
    }

    const sb = getSupabase();
    if (sb) {
      try {
        const { data, error } = await sb.auth.signInWithPassword({
          email: cleanEmail,
          password: cleanPass,
        });
        if (!error && data && data.user) {
          const sessionObj = {
            id: staffUser.id,
            email: cleanEmail,
            name: staffUser.name,
            role: staffUser.role,
            mode: "supabase",
            loggedAt: new Date().toISOString(),
          };
          localStorage.setItem(KEYS.ADMIN_SESSION, JSON.stringify(sessionObj));
          return sessionObj;
        }
      } catch (_) {}
    }

    // Fallback local imediato validando via hash SHA-256
    const enteredHash = await sha256Hex(`phx_salt_v1:${cleanEmail}:${cleanPass}`);
    const savedCustomHash = getLocalAdminPassHash();
    const enteredCustomHash =
      savedCustomHash && staffUser.role === "admin"
        ? await sha256Hex(`phx_salt_v1:local:${cleanPass}`)
        : "";

    if (
      (staffUser.passHash && enteredHash === staffUser.passHash) ||
      (savedCustomHash && enteredCustomHash === savedCustomHash)
    ) {
      const sessionObj = {
        id: staffUser.id,
        email: cleanEmail,
        name: staffUser.name,
        role: staffUser.role,
        mode: "local",
        loggedAt: new Date().toISOString(),
      };
      localStorage.setItem(KEYS.ADMIN_SESSION, JSON.stringify(sessionObj));
      return sessionObj;
    }

    throw new Error("Senha incorreta. Tente novamente.");
  }

  async function adminSignUp(email, password) {
    const cleanEmail = sanitizeText(email, 100).toLowerCase();
    const cleanPass = sanitizeText(password, 64);
    if (!ADMIN_EMAILS.includes(cleanEmail)) {
      throw new Error("Apenas Administradores autorizados podem ativar acesso na nuvem.");
    }
    if (cleanPass.length < 6) {
      throw new Error("Crie uma senha com pelo menos 6 caracteres.");
    }
    const sb = getSupabase();
    if (!sb) throw new Error("SDK do Supabase indisponível.");

    const { data, error } = await sb.auth.signUp({
      email: cleanEmail,
      password: cleanPass,
      options: {
        data: {
          full_name: "Administrador PhoenixStore",
        },
      },
    });
    if (error) throw new Error(error.message);
    setLocalAdminPass(cleanPass);
    const staffUser = getStaffUsersInternal().find((u) => u.email.toLowerCase() === cleanEmail);
    const sessionObj = {
      id: staffUser ? staffUser.id : "staff-admin-1",
      email: cleanEmail,
      name: staffUser ? staffUser.name : "Administrador",
      role: "admin",
      mode: data.session ? "supabase" : "local",
      loggedAt: new Date().toISOString(),
    };
    localStorage.setItem(KEYS.ADMIN_SESSION, JSON.stringify(sessionObj));
    return sessionObj;
  }

  function adminLogout() {
    localStorage.removeItem(KEYS.ADMIN_SESSION);
    const sb = getSupabase();
    if (sb) {
      sb.auth.signOut().catch(() => {});
    }
  }

  window.PhoenixSync = {
    SUPABASE_CONFIG,
    AVAILABLE_ICONS,
    sanitizeText,
    escapeHtml,
    sanitizeImageSrc,
    sanitizeProductImageRef,
    resolveProductIcon,
    getAllCatalogIcons,
    addCustomIcon,
    updateCustomIcon,
    deleteCustomIcon,
    overrideBuiltinIcon,
    deleteBuiltinIcon,
    restoreBuiltinIcon,
    getSettings,
    saveSettings,
    getEffectivePixDiscountPercent,
    getPromoPopup,
    savePromoPopup,
    getCoupons,
    saveCoupon,
    toggleCoupon,
    deleteCoupon,
    validateCoupon,
    getMergedStoreData,
    hydrateStore,
    saveGame,
    deleteGame,
    saveProduct,
    quickUpdateProduct,
    deleteProduct,
    resetCatalogToDefault,
    getOrders,
    recordOrderFromCart,
    addManualOrder,
    updateOrderStatus,
    deleteOrder,
    fetchOrdersFromSupabase,
    getAdminSession,
    adminLogin,
    adminSignUp,
    adminLogout,
    setLocalAdminPass,
    getStaffUsers,
    addStaffUser,
    updateStaffUserRole,
    updateStaffUserPassword,
    deleteStaffUser,
    onSync: (fn) => {
      syncListeners.add(fn);
      return () => syncListeners.delete(fn);
    },
  };
})();
