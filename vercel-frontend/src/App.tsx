import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api, isValidEmail, adminSetupPassword, adminChangePassword, adminCreateSession, adminSessionValid, adminPasswordIsSet, adminSetupNeeded, loginThrottleStatus, type ApiResponse, type LocalChat, type LocalContact } from "./api";
// Real photos: the image files are in ./assets/ (uploaded to the repo).
// Original Hermes hero photo (hermes.com homepage, verified 2026-11-10):
// black-and-white triangular tiled bench + blue patterned blanket on a beige
// stone wall. Desktop 16:9, mobile 9:16 (the crop hermes.com serves ≤1023px).
// It was the homepage hero until 2026-11-16; since the NOV_PHASE_2 republish
// (2026-11-17) it is only the mega-menu fallback photo (megaImage below).
const heroBenchImg = "https://assets.hermes.com/is/image/hermesedito/cover_maison_167?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
// Original Hermes hero video poster (hermes.com/fr/fr homepage,
// DEC_PHASE_1, verified 2026-12-02 via the homepage content JSON, id
// 403752, published 2026-12-01 11:24 UTC): the Cottage 15 s film's cover
// still — tan leather pouch on a snow-dusted mossy rock in falling snow.
// The video itself is served from public/videos/ as MP4 (see BOARD a).
// Desktop 16:9, mobile 9:16.
const cottage15Img = "https://assets.hermes.com/is/image/hermesedito/HERMES_HOLIDAYS_26_COTTAGE_15s_16x9_COVER?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const cottage15ImgMobile = "https://assets.hermes.com/is/image/hermesedito/HERMES_HOLIDAYS_26_COTTAGE_15s_9x16_COVER?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
// Original Hermes Boots video poster (hermes.com/fr/fr homepage,
// DEC_PHASE_1, verified 2026-12-02 via the homepage content JSON, id
// 403752): the Boots 6 s film's cover still — burgundy boots on mossy
// rocks in a snowy pine forest. The video itself is served from
// public/videos/ as MP4 (see BOARD d). Desktop 16:9, mobile 9:16.
const boots06Img = "https://assets.hermes.com/is/image/hermesedito/HERMES_HOLIDAYS_26_BOOTS_06s_16x9_COVER?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const boots06ImgMobile = "https://assets.hermes.com/is/image/hermesedito/HERMES_HOLIDAYS_26_BOOTS_06s_9x16_COVER?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
// Original Hermes Horsescape High Jewelry homepage banner (hermes.com,
// verified 2026-11-14 via the homepage content JSON
// https://www.hermes.com/api/content/homepage?locale=us_en — block
// "block_full_hero_media", below the Kelly editorial, above the service
// strip). Desktop source 1920x1080 (16:9), mobile source 1080x1920 (9:16);
// the homepage shows a cover-crop of the desktop frame. Same Scene7
// sizing params as the Kelly editorial images.
const horsescapeImg = "https://assets.hermes.com/is/image/hermesedito/HERMES_HB9_IMG10_1920x1080_CLEAN-2?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const horsescapeImgMobile = "https://assets.hermes.com/is/image/hermesedito/HERMES_HB9_IMG10_1080x1920_CLEAN-1?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
// Original Hermes France homepage Chalet static banner (hermes.com/fr/fr,
// DEC_PHASE_1, verified 2026-12-02 via the fr_fr homepage content JSON,
// id 403752 — block "block_full_hero_media", below the Boots video board,
// above the service strip): a red leather bag and enamel bracelets on
// snow-dusted mossy mounds in a pine forest. Desktop source 1920x1080
// (16:9), mobile source 1080x1920 (9:16). Same Scene7 sizing params as
// the other homepage images.
const chaletImg = "https://assets.hermes.com/is/image/hermesedito/HOLIDAY_26_CHALET_STATIC_1920x1080?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const chaletImgMobile = "https://assets.hermes.com/is/image/hermesedito/HOLIDAY_26_CHALET_STATIC_1080x1920?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
import carriageBlackImg from "./assets/hermes-carriage-black.png";
import carriageWhiteImg from "./assets/hermes-carriage-white.png";
import logoBlackImg from "./assets/hermes-logo-black.png";
import logoWhiteImg from "./assets/hermes-logo-white.png";
import loadingHorseTrotGif from "./assets/loading-horse-trot.gif";
import loadingHorseJumpRunGif from "./assets/loading-horse-jump-run.gif";
import loadingHorseGallopGif from "./assets/loading-horse-gallop.gif";
// Mega-menu category photos — one distinct photo per nav category.
import riderJacketImg from "./assets/products/rider-jacket.webp";
import mensLeatherJacketImg from "./assets/products/mens-leather-jacket.webp";
import chaineNecklaceImg from "./assets/products/chaine-dancre-necklace.webp";
import capeCodImg from "./assets/products/cape-cod-large.webp";
import muscPallidaImg from "./assets/products/musc-pallida.webp";
import avalonBlanketImg from "./assets/products/avalon-blanket.webp";
import saddleBridleImg from "./assets/products/saddle-bridle.webp";
import scarfColliersImg from "./assets/products/scarf-90-colliers.webp";
import { fileToBase64 } from "./fileToBase64";
import { productImageFor } from "./productImages";
import { galleryForProduct, hiResHermes } from "./galleryImages";
import { accountUrl, bespokeUrl, categoryUrl, contactUrl, defileUrl, parseUrl, productRefFromPath, productUrl } from "./routing";

type Product = ApiResponse<typeof api, "getStorefront">["products"][number];
type Settings = ApiResponse<typeof api, "getStorefront">["settings"];
type View =
  | { t: "home" } | { t: "category"; cat: string; sub?: string }
  | { t: "product"; id: number } | { t: "page"; page: string }
  | { t: "faq"; topic: string }
  | { t: "account"; mode?: "login" | "signup" } | { t: "checkout" } | { t: "admin" } | { t: "about" } | { t: "cart" } | { t: "external"; url: string };
type CartItem = { key: string; productId: number; name: string; price: number; qty: number; color: string; size: string; glyph: string; tone: string; refCode: string };

// France menus (france-nav-table.json): 10 top menus in the original's
// order, transcribed from the France nav enumeration. `caption` is the
// menu-image link label ("" when the France image/caption is
// unverified — see STAGE-B-REMAINDER.md G1); `imgView` is the view the
// menu image opens. `fashion-jewelry` does not exist as a France
// parent; the Femme Bijouterie fantaisie pages live under FEMME.
type MegaSection = { heading: string; items: string[] };
type MegaEntry = {
  key: string;
  label: string;
  caption: string;
  tone: string;
  glyph: string;
  img: string;
  imgView: View;
  columns: MegaSection[][];
};
const MEGA_RAW: MegaEntry[] = [
  { key: "femme", label: "FEMME", caption: "CHAUSSURES FEMME", tone: "#e85d1f", glyph: "👗", img: "womenShoes", imgView: { t: "category", cat: "femme", sub: "Chaussures" }, columns: [
    [{ heading: "PRÊT-À-PORTER", items: ["Collection automne-hiver 2026", "Collection printemps-été 2027", "Manteaux et vestes", "Cuir", "Robes et jupes", "Hauts et chemises", "Pantalons et shorts", "Mailles et twillaines", "T-shirts et sweat-shirts", "Bain", "Défilé printemps-été 2027", "Défilé automne-hiver 2026", "Automne-Hiver 2026, le second chapitre"] }, { heading: "CHAUSSURES", items: ["Sandales", "Sneakers", "Bottes et bottines", "Escarpins", "Mocassins et mules", "Ballerines", "Toute la collection"] }],
    [{ heading: "CARRÉS, CHÂLES ET ÉCHARPES", items: ["Carrés et accessoires de soie", "Châles et écharpes en cachemire", "Twillys et autres petits formats", "Toute la collection", "Comment nouer son carré", "Expressions de soie"] }, { heading: "BIJOUTERIE FANTAISIE", items: ["Bracelets", "Colliers et pendentifs", "Boucles d'oreilles", "Bagues", "Toute la collection"] }],
    [{ heading: "CEINTURES", items: [] }, { heading: "CHAPEAUX ET GANTS", items: [] }],
    [{ heading: "ACCESSOIRES CHEVEUX", items: [] }],
  ]},
  { key: "homme", label: "HOMME", caption: "Echarpes et carrés", tone: "#c8a97e", glyph: "🧥", img: "menSilk", imgView: { t: "category", cat: "homme", sub: "Écharpes et carrés" }, columns: [
    [{ heading: "PRÊT-À-PORTER", items: ["Collection automne-hiver 2026", "Manteaux et parkas", "Blousons et vestes", "Mailles", "Chemises", "T-shirts et sweat-shirts", "Pantalons et shorts", "Bain", "Défilé automne-hiver 2026"] }, { heading: "CHAUSSURES", items: ["Sneakers", "Sandales", "Mocassins et mules", "Derbies et richelieus", "Bottes et bottines", "Toute la collection"] }],
    [{ heading: "CRAVATES, ÉCHARPES ET CARRÉS", items: ["Cravates, nœuds papillons et pochettes", "Écharpes et carrés", "Expressions de soie"] }, { heading: "BIJOUTERIE FANTAISIE", items: [] }],
    [{ heading: "CEINTURES", items: [] }, { heading: "CHAPEAUX ET GANTS", items: [] }],
  ]},
  { key: "maroquinerie", label: "MAROQUINERIE", caption: "Petite maroquinerie", tone: "#d97b36", glyph: "👜", img: "leatherGoods", imgView: { t: "category", cat: "maroquinerie", sub: "Petite maroquinerie" }, columns: [
    [{ heading: "SACS ET POCHETTES", items: ["Sacs et pochettes femme", "Sacs et pochettes homme", "Toute la collection"] }],
    [{ heading: "PETITE MAROQUINERIE", items: ["Portefeuilles To Go", "Portefeuilles", "Porte-cartes", "Trousses et étuis", "Toute la collection"] }],
    [{ heading: "ACCESSOIRES", items: ["Accessoires de sac", "Bandoulières", "Lire et écrire"] }],
    [{ heading: "VOYAGE", items: ["Valises et sacs de voyage", "Accessoires de voyage"] }],
  ]},
  { key: "bijouterie", label: "BIJOUTERIE", caption: "Bijouterie or", tone: "#b98a4a", glyph: "✦", img: "goldJewelry", imgView: { t: "category", cat: "bijouterie", sub: "Bijoux en or" }, columns: [
    [{ heading: "BIJOUX EN OR", items: ["Bagues", "Alliances", "Bracelets", "Colliers et pendentifs", "Bijoux d'oreilles", "Toute la collection"] }, { heading: "BIJOUX EN ARGENT", items: ["Bagues", "Bracelets", "Colliers et pendentifs", "Bijoux d'oreilles", "Toute la collection"] }],
    [{ heading: "COLLECTIONS", items: ["Kelly", "Chaînes d'ancre", "L'Equestre", "Les Fétiches", "Moments précieux"] }],
    [{ heading: "HOMME", items: [] }],
    [{ heading: "HAUTE BIJOUTERIE", items: [] }],
  ]},
  { key: "montres", label: "MONTRES", caption: "Montres", tone: "#8a7a68", glyph: "⌚", img: "watchHoliday", imgView: { t: "category", cat: "montres", sub: "Horlogerie" }, columns: [
    [{ heading: "HORLOGERIE", items: ["Nos collections", "Femme", "Homme", "Bracelets", "Watches & Wonders Geneva"] }],
    [{ heading: "APPLE WATCH HERMÈS", items: [] }],
  ]},
  { key: "parfums-et-maquillage", label: "PARFUMS ET MAQUILLAGE", caption: "Collection Grigris d’Hermès", tone: "#dfb3ba", glyph: "◈", img: "grigrisPortrait", imgView: { t: "category", cat: "parfums-et-maquillage", sub: "Maquillage" }, columns: [
    [{ heading: "PARFUMS", items: ["Hermessence", "Femme", "Homme", "Bain", "Toute la collection"] }],
    [{ heading: "MAQUILLAGE", items: ["Lèvres", "Teint", "Yeux", "Mains", "Accessoires", "Toute la collection"] }],
    [{ heading: "CADEAUX", items: ["Cadeaux", "Essayez virtuellement nos rouges à lèvres et vernis à ongles", "Trouvez votre teinte de fond de teint", "Trouvez votre parfum"] }],
  ]},
  { key: "maison-art-de-vivre", label: "MAISON ET ART DE VIVRE", caption: "Art de la table", tone: "#d8cfc4", glyph: "▦", img: "tableware", imgView: { t: "category", cat: "maison-art-de-vivre", sub: "Art de la table" }, columns: [
    [{ heading: "MAISON", items: ["Art de la table", "Plaids et textiles", "Objets", "Mobilier et luminaires", "Bureau et écriture", "Trousses et linge de toilette"] }, { heading: "ENFANT", items: [] }, { heading: "PLAGE", items: [] }],
    [{ heading: "SPORTS ET PLEIN AIR", items: [] }, { heading: "UNIVERS TECH", items: [] }],
    [{ heading: "ATELIERS HORIZONS", items: [] }, { heading: "PETIT H", items: [] }],
  ]},
  { key: "equitation", label: "ÉQUITATION", caption: "Cheval", tone: "#a6703f", glyph: "♞", img: "chevalMenu", imgView: { t: "category", cat: "equitation", sub: "Cheval" }, columns: [
    [{ heading: "SELLES", items: [] }, { heading: "CHEVAL", items: [] }, { heading: "CAVALIER", items: [] }],
  ]},
  { key: "cadeaux", label: "CADEAUX", caption: "Parfums", tone: "#7d8b6f", glyph: "🎁", img: "parfumHoliday", imgView: { t: "category", cat: "parfums-et-maquillage", sub: "Parfums" }, columns: [
    [{ heading: "", items: ["Parfums"] }, { heading: "CADEAUX POUR", items: ["Femme", "Homme", "Enfants", "Chien"] }],
  ]},
  { key: "about", label: "A PROPOS D'HERMÈS", caption: "", tone: "#efe9df", glyph: "H", img: "", imgView: { t: "about" }, columns: [
    [{ heading: "", items: ["ARTISAN CONTEMPORAIN DEPUIS 1837", "FINANCE & GOUVERNANCE", "REJOINDRE HERMÈS", "DÉVELOPPEMENT DURABLE"] }],
  ]},
];
// France conversion (Stage B): the US WOMEN desktop mega menu is dropped;
// the desktop mega menu uses entry.columns for all entries.
type NavOverride = { label?: string; caption?: string; hidden?: boolean; dest?: string };
type NavOverrides = Record<string, NavOverride>;
function applyNavOverrides(overrides: NavOverrides): MegaEntry[] {
  return MEGA_RAW.filter(e => !overrides[e.key]?.hidden).map(e => ({ ...e, label: overrides[e.key]?.label || e.label, caption: overrides[e.key]?.caption || e.caption, key: e.key }));
}
// One distinct photo per nav category (mega-menu left image). The `img` key
// on each MEGA_RAW entry selects its photo; anything unknown falls back to
// heroBenchImg (the former homepage hero photo, NOV_PHASE_1).
// Real Hermes photos for the mega-menu slots (hotlinked, as the user
// requires — NO AI-generated images anywhere on the storefront).
// VERIFIED 2026-11-21: ALL 9 menu thumbnails are now the original's exact
// stills — FEMME/BIJOUTERIE/MONTRES/CADEAUX from the homepage content JSON
// (scene-matched 12:07), HOMME/MAROQUINERIE/PARFUMS/MAISON/ÉQUITATION from
// the owner's DevTools Network capture (undocked, desktop width, initiator
// "Other" on hover; each scene viewed + matched 13:52). No stand-ins remain
// in the mega-menu. A PROPOS has no image, as on the original.
const MEGA_PHOTO_RUNWAY = "https://assets.hermes.com/is/image/hermesproduct/6H0113DAA3_worn_101?wid=750&hei=1000&fit=fit&$product_default_bg$";
const MEGA_PHOTO_KELLY = "https://assets.hermes.com/is/image/hermesproduct/083189CCBQ_front_wm_101?wid=750&hei=1000&fit=fit&$product_default_bg$";
// Mega-menu campaign stills (verified 2026-11-21): the original's menu
// thumbnails ARE the "L'hiver sera conte" campaign stills from the France
// homepage content JSON (id 403686) — each scene was viewed and matched
// against the live menu read before wiring: WOMEN_SHOES = burgundy heels
// on mossy rocks (FEMME), GOLD_JEWELRY = gold rings on a frosty branch
// (BIJOUTERIE), WATCH = steel watch on a pine branch (MONTRES),
// PARFUM = Musc Pallida bottle on mossy rock (CADEAUX). Bare asset URLs
// HEAD/GET 200 as image/jpeg; wid=800 params are the site's own Scene7
// sizing pattern used by the other editorial constants in this file.
const MEGA_PHOTO_WOMEN_SHOES = "https://assets.hermes.com/is/image/hermesedito/WOMEN_SHOES_HOLIDAY_26_9X16?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const MEGA_PHOTO_GOLD_JEWELRY = "https://assets.hermes.com/is/image/hermesedito/GOLD_JEWELRY_HOLIDAY_26_9X16?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const MEGA_PHOTO_WATCH = "https://assets.hermes.com/is/image/hermesedito/WATCH_HOLIDAY_26_9X16?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const MEGA_PHOTO_PARFUM = "https://assets.hermes.com/is/image/hermesedito/PARFUM_HOLIDAY_26_9X16?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
// Remaining 5 menu stills (verified 2026-11-21 13:52): captured from the
// owner's own Chrome DevTools Network panel (undocked, desktop width,
// initiator "Other" on menu hover) and each scene viewed + matched against
// the live menu read before wiring — MEN_SILK = mustard scarf on a tree
// trunk (HOMME), LEATHER_GOODS = black wallet with gold clasp on mossy rock
// (MAROQUINERIE), GRIGRIS = portrait, hand to forehead (PARFUMS),
// TABLEWARE = coral-pattern plates on moss mounds (MAISON),
// Cheval_Menu = saddled bay horse, orange cloth, studio (ÉQUITATION).
// GRIGRIS name has a literal space ("BEAUTE -1920x1080") — %20-encoded;
// the first read added a phantom "-20" and 403'd, corrected from a zoomed
// crop of the screenshot. All 5 URLs GET 200 as image/jpeg.
const MEGA_PHOTO_MEN_SILK = "https://assets.hermes.com/is/image/hermesedito/MEN_SILK_HOLIDAY_26_16x9?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const MEGA_PHOTO_LEATHER_GOODS = "https://assets.hermes.com/is/image/hermesedito/LEATHER_GOODS_HOLIDAY_26_16x9?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const MEGA_PHOTO_GRIGRIS = "https://assets.hermes.com/is/image/hermesedito/LES%20GRIGRIS%20BEAUTE%20-1920x1080?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const MEGA_PHOTO_TABLEWARE = "https://assets.hermes.com/is/image/hermesedito/TABLEWARE_HOLIDAY_26_16x9?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
const MEGA_PHOTO_CHEVAL = "https://assets.hermes.com/is/image/hermesedito/Cheval_Menu?fit=wrap%2C0&wid=800&resMode=sharp2&op_usm=1%2C1%2C6%2C0";
function megaImage(e: MegaEntry): string {
  if (!e.img) return "";
  switch (e.img) {
    case "kelly": return MEGA_PHOTO_KELLY;
    case "runway": return MEGA_PHOTO_RUNWAY;
    case "womenShoes": return MEGA_PHOTO_WOMEN_SHOES;
    case "goldJewelry": return MEGA_PHOTO_GOLD_JEWELRY;
    case "watchHoliday": return MEGA_PHOTO_WATCH;
    case "parfumHoliday": return MEGA_PHOTO_PARFUM;
    case "menSilk": return MEGA_PHOTO_MEN_SILK;
    case "leatherGoods": return MEGA_PHOTO_LEATHER_GOODS;
    case "grigrisPortrait": return MEGA_PHOTO_GRIGRIS;
    case "tableware": return MEGA_PHOTO_TABLEWARE;
    case "chevalMenu": return MEGA_PHOTO_CHEVAL;
    case "heroBench": return heroBenchImg;
    case "riderJacket": return riderJacketImg;
    case "mensLeatherJacket": return mensLeatherJacketImg;
    case "chaineNecklace": return chaineNecklaceImg;
    case "capeCod": return capeCodImg;
    case "muscPallida": return muscPallidaImg;
    case "avalonBlanket": return avalonBlanketImg;
    case "saddleBridle": return saddleBridleImg;
    case "scarfColliers": return scarfColliersImg;
    default: return heroBenchImg;
  }
}
function headingToSub(h: string): string { const t = h.toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }
// Menu items that open the original's own France URL in a new tab
// (content pages, Finance, Careers, Fragrance Finder tool). Key is
// `${parentKey}|${heading}|${item}` (heading-only entries have an
// empty item). Internal content links (bespoke, about, sustainability,
// guides) are NOT here — frMenuTarget routes them in-app.
const FR_MENU_EXTERNAL: Record<string, string> = {
  "about||FINANCE & GOUVERNANCE": "https://finance.hermes.com/",
  "about||REJOINDRE HERMÈS": "https://talents.hermes.com/",
  "bijouterie|HAUTE BIJOUTERIE|": "https://www.hermes.com/fr/fr/content/334182-hautebijouterie/",
  "femme|CARRÉS, CHÂLES ET ÉCHARPES|Expressions de soie": "https://www.hermes.com/fr/fr/content/343983-expressions-de-soie-femme/",
  "homme|CRAVATES, ÉCHARPES ET CARRÉS|Expressions de soie": "https://www.hermes.com/fr/fr/content/344171-expressions-de-soie-homme/",
  "homme|PRÊT-À-PORTER|Défilé automne-hiver 2026": "https://www.hermes.com/fr/fr/content/344007-defile-homme-automne-hiver-2026/",
  "maison-art-de-vivre|ATELIERS HORIZONS|": "https://www.hermes.com/fr/fr/content/186736-campagne-institutionnelle-2019/",
  "maison-art-de-vivre|MAISON|Art de la table": "https://www.hermes.com/fr/fr/content/308227-collections-art-de-la-table/",
  "montres|HORLOGERIE|Nos collections": "https://www.hermes.com/fr/fr/content/346183-montres/",
  "montres|HORLOGERIE|Watches & Wonders Geneva": "https://www.hermes.com/fr/fr/content/338946-watches-and-wonders-geneva/",
  "parfums-et-maquillage|CADEAUX|Cadeaux": "https://www.hermes.com/fr/fr/content/339528-cadeaux-parfums-beaute/",
  "parfums-et-maquillage|CADEAUX|Essayez virtuellement nos rouges à lèvres et vernis à ongles": "https://www.hermes.com/fr/fr/content/343491-essayage-virtuel-maquillage/",
  "parfums-et-maquillage|CADEAUX|Trouvez votre parfum": "https://www.hermes.com/fr/fr/fragrance-finder/",
  "parfums-et-maquillage|CADEAUX|Trouvez votre teinte de fond de teint": "https://www.hermes.com/fr/fr/content/344254-trouvez-votre-teinte-de-fond-teint/",
};

// NOTE (2026-11-21, owner instruction "jaise sab original par hai wase
// karo sab"): the 7 menu items below used to render as grey plain text
// (FR_MENU_UNLINKED) because the original returns 404 or loads no
// products for them. The owner wants them exactly like the original —
// black links like every other item. They now have real destinations:
// the 4 collection items open their year-less collection pages (2026-11-21
// collections fix, head b7ec787) and the 3 Défilé items open in-app
// editorial pages (DEFILE_PAGES, 2026-11-21 audit fix).
// (femme: Collection automne-hiver 2026, Collection printemps-été 2027,
// T-shirts et sweat-shirts, Défilé printemps-été 2027,
// Défilé automne-hiver 2026, Automne-Hiver 2026 le second chapitre;
// homme: Collection automne-hiver 2026.)

// Headings that ARE pages (click opens the page); any other heading
// click opens the parent category view. Key `${parentKey}|${heading}`.
const FR_HEADING_PAGE: Record<string, string> = {
  "bijouterie|BIJOUX EN ARGENT": "Bijoux en argent",
  "bijouterie|BIJOUX EN OR": "Bijoux en or",
  "bijouterie|HOMME": "Homme",
  "equitation|CAVALIER": "Cavalier",
  "equitation|CHEVAL": "Cheval",
  "femme|ACCESSOIRES CHEVEUX": "Accessoires cheveux",
  "femme|BIJOUTERIE FANTAISIE": "Bijouterie fantaisie",
  "femme|CARRÉS, CHÂLES ET ÉCHARPES": "Carrés, châles et écharpes",
  "femme|CEINTURES": "Ceintures",
  "femme|CHAPEAUX ET GANTS": "Chapeaux et gants",
  "femme|CHAUSSURES": "Chaussures",
  "femme|CHAUSSURES FEMME": "Chaussures",
  "homme|BIJOUTERIE FANTAISIE": "Bijouterie fantaisie",
  "homme|CEINTURES": "Ceintures",
  "homme|CHAPEAUX ET GANTS": "Chapeaux et gants",
  "homme|CHAUSSURES": "Chaussures",
  "maison-art-de-vivre|ENFANT": "Enfant et naissance",
  "maison-art-de-vivre|PETIT H": "petit h",
  "maison-art-de-vivre|PLAGE": "Plage",
  "maison-art-de-vivre|SPORTS ET PLEIN AIR": "Sports et plein air",
  "maison-art-de-vivre|UNIVERS TECH": "Univers tech",
  "maroquinerie|PETITE MAROQUINERIE": "Petite maroquinerie",
  "maroquinerie|SACS ET POCHETTES": "Sacs et pochettes",
  "montres|APPLE WATCH HERMÈS": "Apple Watch Hermès",
  "montres|HORLOGERIE": "Horlogerie",
  "parfums-et-maquillage|MAQUILLAGE": "Maquillage",
  "parfums-et-maquillage|PARFUMS": "Parfums",
};

// Menu items whose view sub differs from the item label (same-label
// pages in different sections, e.g. Bijoux en or vs Bijoux en argent,
// and the cross-menu CADEAUX "Parfums" item). Key `${parentKey}|${heading}|${item}`.
const FR_ITEM_SUB: Record<string, View> = {
  "bijouterie|BIJOUX EN ARGENT|Bagues": { t: "category", cat: "bijouterie", sub: "Bagues en argent" },
  "bijouterie|BIJOUX EN ARGENT|Bijoux d'oreilles": { t: "category", cat: "bijouterie", sub: "Bijoux d'oreilles en argent" },
  "bijouterie|BIJOUX EN ARGENT|Bracelets": { t: "category", cat: "bijouterie", sub: "Bracelets en argent" },
  "bijouterie|BIJOUX EN ARGENT|Colliers et pendentifs": { t: "category", cat: "bijouterie", sub: "Colliers et pendentifs en argent" },
  "bijouterie|COLLECTIONS|HOMME": { t: "category", cat: "bijouterie", sub: "Homme" },
  "cadeaux|CADEAUX POUR|Chien": { t: "category", cat: "cadeaux", sub: "Pour chien" },
  "cadeaux|CADEAUX POUR|Enfants": { t: "category", cat: "cadeaux", sub: "Enfants et naissance" },
  "cadeaux|CADEAUX POUR|Femme": { t: "category", cat: "cadeaux", sub: "Pour femme" },
  "cadeaux|CADEAUX POUR|Homme": { t: "category", cat: "cadeaux", sub: "Pour homme" },
  "cadeaux||Parfums": { t: "category", cat: "parfums-et-maquillage", sub: "Parfums" },
  "equitation||CAVALIER": { t: "category", cat: "equitation", sub: "Cavalier" },
  "equitation||CHEVAL": { t: "category", cat: "equitation", sub: "Cheval" },
  "femme|BIJOUTERIE FANTAISIE|ACCESSOIRES CHEVEUX": { t: "category", cat: "femme", sub: "Accessoires cheveux" },
  "femme|BIJOUTERIE FANTAISIE|CEINTURES": { t: "category", cat: "femme", sub: "Ceintures" },
  "femme|BIJOUTERIE FANTAISIE|CHAPEAUX ET GANTS": { t: "category", cat: "femme", sub: "Chapeaux et gants" },
  "homme|CRAVATES, ÉCHARPES ET CARRÉS|BIJOUTERIE FANTAISIE": { t: "category", cat: "homme", sub: "Bijouterie fantaisie" },
  "homme|CRAVATES, ÉCHARPES ET CARRÉS|CEINTURES": { t: "category", cat: "homme", sub: "Ceintures" },
  "homme|CRAVATES, ÉCHARPES ET CARRÉS|CHAPEAUX ET GANTS": { t: "category", cat: "homme", sub: "Chapeaux et gants" },
  "maison-art-de-vivre|MAISON|ENFANT": { t: "category", cat: "maison-art-de-vivre", sub: "Enfant et naissance" },
  "maison-art-de-vivre|MAISON|PETIT H": { t: "category", cat: "maison-art-de-vivre", sub: "petit h" },
  "maison-art-de-vivre|MAISON|PLAGE": { t: "category", cat: "maison-art-de-vivre", sub: "Plage" },
  "maison-art-de-vivre|MAISON|Plaids et textiles": { t: "category", cat: "maison-art-de-vivre", sub: "Textiles" },
  "maison-art-de-vivre|MAISON|SPORTS ET PLEIN AIR": { t: "category", cat: "maison-art-de-vivre", sub: "Sports et plein air" },
  "maison-art-de-vivre|MAISON|UNIVERS TECH": { t: "category", cat: "maison-art-de-vivre", sub: "Univers tech" },
  "montres||APPLE WATCH HERMÈS": { t: "category", cat: "montres", sub: "Apple Watch Hermès" },
};

// France menu target: null means render the item as plain non-clickable
// text (DO-NOT-BUILD). Content links that stay in-app (bespoke, about,
// sustainability, guides) are routed here, not through FR_MENU_EXTERNAL.
// `overrides` is the admin nav overrides (NavOverrides); `dest` redirects
// a category view to another parent, as the US megaTarget did.
function frMenuTarget(entry: MegaEntry, overrides: NavOverrides, heading: string, item?: string): View | null {
  const dest = overrides[entry.key]?.dest || entry.key;
  const key = `${entry.key}|${heading}|${item ?? ""}`;
  const ext = FR_MENU_EXTERNAL[key];
  if (ext) return { t: "external", url: ext };
  if (entry.key === "about") {
    const txt = item || heading;
    if (txt.includes("Finance")) return { t: "external", url: "https://finance.hermes.com" };
    if (txt.includes("Rejoindre")) return { t: "external", url: "https://talents.hermes.com" };
    if (txt.toLowerCase().includes("développement durable")) return { t: "page", page: "sustainability" };
    if (txt.toLowerCase().includes("artisan contemporain")) return { t: "page", page: "artisan" };
    return { t: "about" };
  }
  // FR_HEADING_PAGE keys are 2-part `${parentKey}|${heading}` (see the map
  // above) — the shared `key` here is 3-part, so these two lookups MUST
  // use the 2-part headingKey, not `key` (2026-11-21 audit: using `key`
  // never matched and every heading / "Toute la collection" click fell
  // through to the parent page).
  const headingKey = `${entry.key}|${heading}`;
  if (item === undefined) {
    if (heading === "SELLES") return { t: "page", page: "bespoke-equestrian" };
    const pageSub = FR_HEADING_PAGE[headingKey];
    if (pageSub !== undefined) return { t: "category", cat: dest, sub: pageSub };
    return { t: "category", cat: dest };
  }
  if (item === "Toute la collection") {
    const pageSub = FR_HEADING_PAGE[headingKey];
    if (pageSub !== undefined) return { t: "category", cat: dest, sub: pageSub };
    return { t: "category", cat: dest };
  }
  // Femme Défilé editorial pages (in-app, 2026-11-21 audit fix): the
  // original's Défilé pages are content pages, not product listings.
  // (Homme Défilé is caught above by FR_MENU_EXTERNAL — external to
  // content/344007 — and is left alone.)
  if (entry.key === "femme" && item === "Défilé printemps-été 2027") return { t: "page", page: "defile-femme-pe2027" };
  if (entry.key === "femme" && item === "Défilé automne-hiver 2026") return { t: "page", page: "defile-femme-ah2026" };
  if (entry.key === "femme" && item === "Automne-Hiver 2026, le second chapitre") return { t: "page", page: "defile-femme-ah2026-chapitre2" };
  if (item === "Comment nouer son carré") return { t: "page", page: "guides" };
  const override = FR_ITEM_SUB[key];
  if (override) return override;
  return { t: "category", cat: dest, sub: item };
}
// Menu nav per parent: the France sub-page names in menu order,
// transcribed from france-routing-table.json (not derived from menu
// headings, so non-page headings never become routable subs).
const NAV: Record<string, { cat: string; subs: string[] }> = {
  "femme": { cat: "femme", subs: ["Manteaux et vestes", "Cuir", "Robes et jupes", "Hauts et chemises", "Pantalons et shorts", "Mailles et twillaines", "Bain", "Sandales", "Sneakers", "Bottes et bottines", "Escarpins", "Mocassins et mules", "Ballerines", "Carrés et accessoires de soie", "Châles et écharpes en cachemire", "Twillys et autres petits formats", "Carrés, châles et écharpes", "Bracelets", "Colliers et pendentifs", "Boucles d'oreilles", "Bagues", "Bijouterie fantaisie", "Ceintures", "Chapeaux et gants", "Accessoires cheveux"] },
  "homme": { cat: "homme", subs: ["Manteaux et parkas", "Blousons et vestes", "Mailles", "Chemises", "T-shirts et sweat-shirts", "Pantalons et shorts", "Bain", "Sneakers", "Sandales", "Mocassins et mules", "Derbies et richelieus", "Bottes et bottines", "Chaussures", "Cravates, nœuds papillons et pochettes", "Bijouterie fantaisie", "Ceintures", "Chapeaux et gants"] },
  "maroquinerie": { cat: "maroquinerie", subs: ["Sacs et pochettes femme", "Sacs et pochettes homme", "Sacs et pochettes", "Portefeuilles To Go", "Portefeuilles", "Porte-cartes", "Trousses et étuis", "Accessoires de sac", "Bandoulières", "Lire et écrire", "Valises et sacs de voyage", "Accessoires de voyage"] },
  "bijouterie": { cat: "bijouterie", subs: ["Bagues", "Alliances", "Bracelets", "Colliers et pendentifs", "Bijoux d'oreilles", "Bagues en argent", "Bracelets en argent", "Colliers et pendentifs en argent", "Bijoux d'oreilles en argent", "Bijoux en argent", "Kelly", "Chaînes d'ancre", "L'Equestre", "Les Fétiches", "Moments précieux", "Homme"] },
  "montres": { cat: "montres", subs: ["Femme", "Homme", "Bracelets", "Apple Watch Hermès"] },
  "parfums-et-maquillage": { cat: "parfums-et-maquillage", subs: ["Hermessence", "Femme", "Homme", "Bain", "Parfums", "Lèvres", "Teint", "Yeux", "Mains", "Accessoires"] },
  "maison-art-de-vivre": { cat: "maison-art-de-vivre", subs: ["Art de la table", "Textiles", "Objets", "Mobilier et luminaires", "Bureau et écriture", "Trousses et linge de toilette", "Enfant et naissance", "Plage", "Sports et plein air", "Univers tech", "petit h"] },
  "equitation": { cat: "equitation", subs: ["Cavalier"] },
  "cadeaux": { cat: "cadeaux", subs: ["Pour femme", "Pour homme", "Enfants et naissance", "Pour chien"] },
};

// France Prêt-à-porter sibling sub-nav (2026-11-21, collections fix): on
// the original, every Prêt-à-porter page shows only its own section's
// siblings — the 10 Femme / 8 Homme items in menu order. Défilé items are
// menu-only editorial links, not sub-nav items. `label` is the original's
// sub-nav word; `sub` is the canonical menu-case value so URLs, syn keys
// and titles all resolve the same way whichever link was clicked.
const FEMME_PAP_SIBS: { label: string; sub: string }[] = [
  { label: "Collection Automne-Hiver 2026", sub: "Collection automne-hiver 2026" },
  { label: "Collection Printemps-Eté 2027", sub: "Collection printemps-été 2027" },
  { label: "Manteaux et vestes", sub: "Manteaux et vestes" },
  { label: "Cuir", sub: "Cuir" },
  { label: "Robes et jupes", sub: "Robes et jupes" },
  { label: "Hauts et chemises", sub: "Hauts et chemises" },
  { label: "Pantalons et shorts", sub: "Pantalons et shorts" },
  { label: "Mailles et twillaines", sub: "Mailles et twillaines" },
  { label: "T-shirts et sweat-shirts", sub: "T-shirts et sweat-shirts" },
  { label: "Bain", sub: "Bain" },
];
const HOMME_PAP_SIBS: { label: string; sub: string }[] = [
  { label: "Collection Automne-Hiver 2026", sub: "Collection automne-hiver 2026" },
  { label: "Manteaux et parkas", sub: "Manteaux et parkas" },
  { label: "Blousons et vestes", sub: "Blousons et vestes" },
  { label: "Mailles", sub: "Mailles" },
  { label: "Chemises", sub: "Chemises" },
  { label: "T-shirts et sweat-shirts", sub: "T-shirts et sweat-shirts" },
  { label: "Pantalons et shorts", sub: "Pantalons et shorts" },
  { label: "Bain", sub: "Bain" },
];

// France Bijouterie Collections + Parfums-section sibling sub-nav
// (2026-11-21, Bijouterie + Parfums build): on the original, a
// COLLECTIONS page shows only its own section's siblings — no "View
// all", no parent-wide list (same pattern as the Prêt-à-porter pages,
// and as the US original's Jewelry Collections sub-nav, SSR
// 2026-11-17: Kelly / Chaînes d'ancre / Equestrian / The Wonders /
// Precious moments, no "View all"). The extraction lists carry NO
// sub-nav evidence — this is pattern-based; confirm on the live
// original. `label` is the original's sub-nav word; `sub` is the
// canonical menu-case value.
const BIJOUTERIE_COLLECTIONS_SIBS: { label: string; sub: string }[] = [
  { label: "Kelly", sub: "Kelly" },
  { label: "Chaînes d'ancre", sub: "Chaînes d'ancre" },
  { label: "L'Equestre", sub: "L'Equestre" },
  { label: "Les Fétiches", sub: "Les Fétiches" },
  { label: "Moments précieux", sub: "Moments précieux" },
];
const PARFUMS_SECTION_SIBS: { label: string; sub: string }[] = [
  { label: "Hermessence", sub: "Hermessence" },
  { label: "Femme", sub: "Femme" },
  { label: "Homme", sub: "Homme" },
  { label: "Bain", sub: "Bain" },
  { label: "Parfums", sub: "Parfums" },
];

const CAT_LABELS: Record<string, string> = {
  "femme": "Femme",
  "homme": "Homme",
  "maroquinerie": "Maroquinerie",
  "bijouterie": "Bijouterie",
  "montres": "Montres",
  "parfums-et-maquillage": "Parfums et Maquillage",
  "maison-art-de-vivre": "Maison et Art de Vivre",
  "equitation": "Équitation",
  "cadeaux": "Cadeaux",
};

// France label for a category value; a US catalogue category is mapped
// to its France parent first (the PDP breadcrumb passes p.category).
function catLabel(cat: string): string {
  const fr = US_TO_FR_CAT[cat] ?? cat;
  return CAT_LABELS[fr] ?? fr.toUpperCase();
}

const sentenceCaseSub = (s: string) => {
  // France H1s are sentence-case on the original ("Sacs et pochettes femme",
  // "Art de la table") — capitalise the first letter only, leave the rest
  // untouched. (Was title-case: capitalised every word, wrongly hitting
  // small words "et"/"de"/"la" and the letter after an apostrophe.)
  return s ? s[0]!.toUpperCase() + s.slice(1) : "";
};

const SUBS_BY_CAT: Record<string, string[]> = Object.fromEntries(
  Object.values(NAV).map((n) => [n.cat, n.subs]),
);

// France position fields (A1 page-field-map.json): staging data.ts has no
// fr*Pos fields yet (A3 lands them), so every France syn reads the field
// through a record cast. frPos(p, field) is semantically identical to
// p.<field> !== undefined and keeps working once A3 adds the fields.
const frPos = (p: Product, field: string): number | undefined => {
  const v = (p as unknown as Record<string, unknown>)[field];
  return typeof v === "number" ? v : undefined;
};
const frHas = (field: string) => (p: Product) => frPos(p, field) !== undefined;
const frAny = (...fields: string[]) => (p: Product) => fields.some((f) => frPos(p, f) !== undefined);

// France page -> position field(s), keyed `${cat}|${sub.toLowerCase()}`.
// Single-field pages sort by that field; union ("Toute la collection")
// pages concatenate their child fields in menu order. The Collections
// pages (Kelly, Chaînes d'ancre, L'Equestre, Les Fétiches, Moments
// précieux), Hermessence and Parfums now have real extracted fields
// (2026-11-21, Bijouterie + Parfums build) — no Stage B approximation
// remains for them.
const FR_PAGE_FIELDS: Record<string, string[]> = {
  "femme|": ["frFemmeParentPos"],
  "homme|": ["frHommeParentPos"],
  "maroquinerie|": ["frMaroquinerieParentPos"],
  "bijouterie|": ["frBijouterieParentPos"],
  "montres|": ["frMontresParentPos"],
  "parfums-et-maquillage|": ["frParfumsMaquillageParentPos"],
  "maison-art-de-vivre|": ["frMaisonParentPos"],
  "equitation|": ["frEquitationParentPos"],
  "cadeaux|": ["frCadeauxParentPos"],
  "femme|chaussures": ["frFemmeSandalesPos", "frFemmeSneakersPos", "frFemmeBottesEtBottinesPos", "frFemmeEscarpinsPos", "frFemmeMocassinsEtMulesPos", "frFemmeBallerinesPos"],
  "femme|collection automne-hiver 2026": ["frFemmeCollAHPos"],
  "femme|collection printemps-été 2027": ["frFemmeCollPEPos"],
  "femme|manteaux et vestes": ["frFemmeManteauxEtVestesPos"],
  "femme|cuir": ["frFemmeCuirPos"],
  "femme|robes et jupes": ["frFemmeRobesEtJupesPos"],
  "femme|hauts et chemises": ["frFemmeHautsEtChemisesPos"],
  "femme|pantalons et shorts": ["frFemmePantalonsEtShortsPos"],
  "femme|mailles et twillaines": ["frFemmeMaillesEtTwillainesPos"],
  "femme|t-shirts et sweat-shirts": ["frFemmeTshirtsPos"],
  "femme|bain": ["frFemmeBainPos"],
  "femme|sandales": ["frFemmeSandalesPos"],
  "femme|sneakers": ["frFemmeSneakersPos"],
  "femme|bottes et bottines": ["frFemmeBottesEtBottinesPos"],
  "femme|escarpins": ["frFemmeEscarpinsPos"],
  "femme|mocassins et mules": ["frFemmeMocassinsEtMulesPos"],
  "femme|ballerines": ["frFemmeBallerinesPos"],
  "femme|carrés et accessoires de soie": ["frFemmeCarresEtAccessoiresDeSoiePos"],
  "femme|châles et écharpes en cachemire": ["frFemmeChalesEtEcharpesEnCachemirePos"],
  "femme|twillys et autres petits formats": ["frFemmeTwillysEtAutresPetitsFormatsPos"],
  "femme|carrés, châles et écharpes": ["frFemmeCarresEtAccessoiresDeSoiePos", "frFemmeChalesEtEcharpesEnCachemirePos", "frFemmeTwillysEtAutresPetitsFormatsPos"],
  "femme|bracelets": ["frFemmeBraceletsPos"],
  "femme|colliers et pendentifs": ["frFemmeColliersEtPendentifsPos"],
  "femme|boucles d'oreilles": ["frFemmeBouclesDOreillesPos"],
  "femme|bagues": ["frFemmeBaguesPos"],
  "femme|bijouterie fantaisie": ["frFemmeBraceletsPos", "frFemmeColliersEtPendentifsPos", "frFemmeBouclesDOreillesPos", "frFemmeBaguesPos"],
  "femme|ceintures": ["frFemmeCeinturesPos"],
  "femme|chapeaux et gants": ["frFemmeChapeauxEtGantsPos"],
  "femme|accessoires cheveux": ["frFemmeAccessoiresCheveuxPos"],
  "homme|écharpes et carrés": ["frHommeEcharpesEtCarresPos"],
  "homme|collection automne-hiver 2026": ["frHommeCollAHPos"],
  "homme|manteaux et parkas": ["frHommeManteauxEtParkasPos"],
  "homme|blousons et vestes": ["frHommeBlousonsEtVestesPos"],
  "homme|mailles": ["frHommeMaillesPos"],
  "homme|chemises": ["frHommeChemisesPos"],
  "homme|t-shirts et sweat-shirts": ["frHommeTShirtsEtSweatShirtsPos"],
  "homme|pantalons et shorts": ["frHommePantalonsEtShortsPos"],
  "homme|bain": ["frHommeBainPos"],
  "homme|sneakers": ["frHommeSneakersPos"],
  "homme|sandales": ["frHommeSandalesPos"],
  "homme|mocassins et mules": ["frHommeMocassinsEtMulesPos"],
  "homme|derbies et richelieus": ["frHommeDerbiesEtRichelieusPos"],
  "homme|bottes et bottines": ["frHommeBottesEtBottinesPos"],
  "homme|chaussures": ["frHommeMocassinsEtMulesPos", "frHommeDerbiesEtRichelieusPos", "frHommeBottesEtBottinesPos", "frHommeSneakersPos", "frHommeSandalesPos"],
  "homme|cravates, nœuds papillons et pochettes": ["frHommeCravatesNUdsPapillonsEtPochettesPos"],
  "homme|bijouterie fantaisie": ["frHommeBijouterieFantaisiePos"],
  "homme|ceintures": ["frHommeCeinturesPos"],
  "homme|chapeaux et gants": ["frHommeChapeauxEtGantsPos"],
  "maroquinerie|petite maroquinerie": ["frMaroquineriePortefeuillesToGoPos", "frMaroquinerieTroussesEtEtuisPos", "frMaroquineriePortefeuillesPos", "frMaroquineriePorteCartesPos"],
  "maroquinerie|sacs et pochettes femme": ["frMaroquinerieSacsEtPochettesFemmePos"],
  "maroquinerie|sacs et pochettes homme": ["frMaroquinerieSacsEtPochettesHommePos"],
  "maroquinerie|sacs et pochettes": ["frMaroquinerieSacsEtPochettesFemmePos", "frMaroquinerieSacsEtPochettesHommePos"],
  "maroquinerie|portefeuilles to go": ["frMaroquineriePortefeuillesToGoPos"],
  "maroquinerie|portefeuilles": ["frMaroquineriePortefeuillesPos"],
  "maroquinerie|porte-cartes": ["frMaroquineriePorteCartesPos"],
  "maroquinerie|trousses et étuis": ["frMaroquinerieTroussesEtEtuisPos"],
  "maroquinerie|accessoires de sac": ["frMaroquinerieAccessoiresDeSacPos"],
  "maroquinerie|bandoulières": ["frMaroquinerieBandoulieresPos"],
  "maroquinerie|lire et écrire": ["frMaroquinerieLireEtEcrirePos"],
  "maroquinerie|valises et sacs de voyage": ["frMaroquinerieValisesEtSacsDeVoyagePos"],
  "maroquinerie|accessoires de voyage": ["frMaroquinerieAccessoiresDeVoyagePos"],
  "bijouterie|bijoux en or": ["frBijouterieBijouxEnOrBaguesPos", "frBijouterieAlliancesPos", "frBijouterieBijouxEnOrBraceletsPos", "frBijouterieBijouxEnOrColliersEtPendentifsPos", "frBijouterieBijouxEnOrBijouxDOreillesPos"],
  "bijouterie|bagues": ["frBijouterieBijouxEnOrBaguesPos"],
  "bijouterie|alliances": ["frBijouterieAlliancesPos"],
  "bijouterie|bracelets": ["frBijouterieBijouxEnOrBraceletsPos"],
  "bijouterie|colliers et pendentifs": ["frBijouterieBijouxEnOrColliersEtPendentifsPos"],
  "bijouterie|bijoux d'oreilles": ["frBijouterieBijouxEnOrBijouxDOreillesPos"],
  "bijouterie|bagues en argent": ["frBijouterieBijouxEnArgentBaguesPos"],
  "bijouterie|bracelets en argent": ["frBijouterieBijouxEnArgentBraceletsPos"],
  "bijouterie|colliers et pendentifs en argent": ["frBijouterieBijouxEnArgentColliersEtPendentifsPos"],
  "bijouterie|bijoux d'oreilles en argent": ["frBijouterieBijouxEnArgentBijouxDOreillesPos"],
  "bijouterie|bijoux en argent": ["frBijouterieBijouxEnArgentBaguesPos", "frBijouterieBijouxEnArgentBraceletsPos", "frBijouterieBijouxEnArgentColliersEtPendentifsPos", "frBijouterieBijouxEnArgentBijouxDOreillesPos"],
      "bijouterie|kelly": ["frBijouterieKellyPos"],
      "bijouterie|chaînes d'ancre": ["frBijouterieChaineAncrePos"],
      "bijouterie|l'equestre": ["frBijouterieLEquestrePos"],
      "bijouterie|les fétiches": ["frBijouterieLesFetichesPos"],
      "bijouterie|moments précieux": ["frBijouterieMomentsPrecieuxPos"],
  "bijouterie|homme": ["frBijouterieHommePos"],
  "montres|femme": ["frMontresFemmePos"],
  "montres|homme": ["frMontresHommePos"],
  "montres|bracelets": ["frMontresBraceletsPos"],
  "montres|apple watch hermès": ["frMontresAppleWatchHermesPos"],
  "montres|horlogerie": ["frHorlogeriePos"],
  "parfums-et-maquillage|maquillage": ["frMaquillageLevresPos", "frMaquillageTeintPos", "frMaquillageYeuxPos", "frMaquillageMainsPos", "frMaquillageAccessoiresPos"],
      "parfums-et-maquillage|hermessence": ["frParfumsHermessencePos"],
  "parfums-et-maquillage|femme": ["frParfumsFemmePos"],
  "parfums-et-maquillage|homme": ["frParfumsHommePos"],
  "parfums-et-maquillage|bain": ["frParfumsLArtDeVivrePos"],
      "parfums-et-maquillage|parfums": ["frParfumsPos"],
  "parfums-et-maquillage|lèvres": ["frMaquillageLevresPos"],
  "parfums-et-maquillage|teint": ["frMaquillageTeintPos"],
  "parfums-et-maquillage|yeux": ["frMaquillageYeuxPos"],
  "parfums-et-maquillage|mains": ["frMaquillageMainsPos"],
  "parfums-et-maquillage|accessoires": ["frMaquillageAccessoiresPos"],
  "maison-art-de-vivre|art de la table": ["frArtTablePos"],
  "maison-art-de-vivre|textiles": ["frMaisonTextilesPos"],
  "maison-art-de-vivre|objets": ["frMaisonObjetsPos"],
  "maison-art-de-vivre|mobilier et luminaires": ["frMaisonMobilierEtLuminairesPos"],
  "maison-art-de-vivre|bureau et écriture": ["frMaisonBureauEtEcriturePos"],
  "maison-art-de-vivre|trousses et linge de toilette": ["frMaisonTroussesEtLingeDeToilettePos"],
  "maison-art-de-vivre|enfant et naissance": ["frMaisonEnfantEtNaissancePos"],
  "maison-art-de-vivre|plage": ["frMaisonPlagePos"],
  "maison-art-de-vivre|sports et plein air": ["frMaisonSportsEtPleinAirPos"],
  "maison-art-de-vivre|univers tech": ["frMaisonUniversTechPos"],
  "maison-art-de-vivre|petit h": ["frPetitHPos"],
  "equitation|cheval": ["frEquitationChevalPos"],
  "equitation|cavalier": ["frEquitationCavalierPos"],
  "cadeaux|pour femme": ["frCadeauxPourFemmePos"],
  "cadeaux|pour homme": ["frCadeauxPourHommePos"],
  "cadeaux|enfants et naissance": ["frCadeauxEnfantsEtNaissancePos"],
  "cadeaux|pour chien": ["frCadeauxPourChienPos"],
};

// US catalogue category -> France parent (the rows keep their US category
// value; only the fr*Pos fields are France). Used by catLabel and by the
// PDP breadcrumb / back link so a US category never navigates to a dead
// France cat. fashion-jewelry retargets to Femme (Bijouterie fantaisie).
const US_TO_FR_CAT: Record<string, string> = {
  women: "femme", men: "homme", leather: "maroquinerie", jewelry: "bijouterie",
  watches: "montres", fragrances: "parfums-et-maquillage",
  home: "maison-art-de-vivre", equestrian: "equitation", gifts: "cadeaux",
  "fashion-jewelry": "femme", "petit-h": "maison-art-de-vivre",
};

const THEMES = ["Silk", "Beauty", "Belts", "Men's Shoes", "Fashion Jewelry", "Fragrances", "Watches", "Leather Goods", "Home"];
// Discover carousel — France homepage (hermes.com/fr/fr), verified
// 2026-11-21 via the fr_fr homepage content JSON (id 403686, published
// 2026-11-16 14:42 UTC): 15 slides, but only 5 themes, repeated three
// times in this exact order. Every repeat shows the SAME products at the
// SAME prices. The US NOV_PHASE_2 themes (Fashion Jewelry / Women's shoes /
// Scarves / Fine Jewelry / Small leather goods, id 403728) are superseded —
// the original no longer shows them on /fr/fr/.
// The original shows NO visible numeric counter (only a segmented progress bar
// under the carousel); each slide is labelled by its theme position, e.g.
// "Cadeaux Femme, 1 of 5" — the 1/15 numbering lives only in the page structure.
const CAROUSEL_BASE_THEMES = ["Cadeaux Femme", "Bracelets Femme", "Soie féminine", "Ceintures homme", "Cadeaux Homme"];
const CAROUSEL_THEMES: string[] = Array.from({ length: 15 }, (_, i) => CAROUSEL_BASE_THEMES[i % CAROUSEL_BASE_THEMES.length] ?? "Cadeaux Femme");
// Discover carousel editorial photos — the ORIGINAL hermes.com/fr/fr
// homepage (block_fetish, DEC_PHASE_1 / HOLIDAY_26, verified 2026-12-02 via
// the fr_fr homepage content JSON, id 403752, published 2026-12-01 11:24
// UTC): one editorial photo per theme, NOT a product photo. The homepage
// JSON holds exactly 5 slides; the 5 themes repeat 3× (slides 1/6/11
// Cadeaux Femme, 2/7/12 Bracelets Femme, …), exactly as CAROUSEL_THEMES
// repeats them — nothing extra added, nothing invented. All 10 URLs below
// were fetched (HTTP 200) and VIEWED: the 3x4 portrait crop is the
// original's mobile editorial image and is used on every breakpoint
// because our slides are portrait (3/4 mobile, 16:9 desktop); the
// original's desktop 16:9 crops are the same scenes in landscape (all
// five "9x16"-named desktop files actually serve 1920×1080 = 16:9, as
// probed 2026-11-17). The 4 products shown under each theme are
// unchanged (THEME_GRID_ORDER).
const CAROUSEL_EDITORIAL: Record<string, { img: string; alt: string }> = {
  "Cadeaux Femme": { img: "https://assets.hermes.com/is/image/hermesedito/LEATHER_GOODS_HOLIDAY_26_3X4?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Black Maillon Compact wallet with gold clasp resting on a snow-dusted mossy rock" },
  "Bracelets Femme": { img: "https://assets.hermes.com/is/image/hermesedito/FASHION_JEWELRY_HOLIDAY_26_3X4?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Gold Clic H bracelet with navy and burgundy enamel standing on a snow-dusted mossy rock" },
  "Soie féminine": { img: "https://assets.hermes.com/is/image/hermesedito/WOMEN_SILK_HOLIDAY_26_3X4?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Navy silk scarf with a full moon and stars hanging between pine trees above mossy rocks" },
  "Ceintures homme": { img: "https://assets.hermes.com/is/image/hermesedito/MEN_BELT_HOLIDAY_26_3X4?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Black leather belt with silver buckle coiled on a snow-dusted mossy rock" },
  "Cadeaux Homme": { img: "https://assets.hermes.com/is/image/hermesedito/MEN_SILK_HOLIDAY_26_3x4?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Mustard and brown fringed scarf with equestrian motifs hanging from a pine branch" },
};
// Discover carousel DESKTOP editorial photos — the original's desktop
// (≥1024px) carousel serves the SAME scenes in 16:9 landscape (verified
// 2026-11-17: all 5 URLs HTTP 200 at wid=1920; the probed files are
// 1920×1080 = 16:9, including the "9x16"-named ones; re-fetched 2026-12-02
// for the France DEC_PHASE_1 themes, all HTTP 200). The desktop carousel
// uses these for EVERY slide — centre and side strips alike — so a strip
// becoming the centre only changes width, never the image (the strips show
// the 16:9 image centre-cropped to 128px, exactly as on hermes.com).
// Mobile keeps the 3x4 portrait URLs above.
const CAROUSEL_EDITORIAL_DESKTOP: Record<string, { img: string; alt: string }> = {
  "Cadeaux Femme": { img: "https://assets.hermes.com/is/image/hermesedito/LEATHER_GOODS_HOLIDAY_26_9X16?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Black Maillon Compact wallet with gold clasp resting on a snow-dusted mossy rock" },
  "Bracelets Femme": { img: "https://assets.hermes.com/is/image/hermesedito/FASHION_JEWELRY_HOLIDAY_26_9X16?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Gold Clic H bracelet with navy and burgundy enamel standing on a snow-dusted mossy rock" },
  "Soie féminine": { img: "https://assets.hermes.com/is/image/hermesedito/WOMEN_SILK_HOLIDAY_26_9X16?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Navy silk scarf with a full moon and stars hanging between pine trees above mossy rocks" },
  "Ceintures homme": { img: "https://assets.hermes.com/is/image/hermesedito/MEN_BELT_HOLIDAY_26_9X16?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Black leather belt with silver buckle coiled on a snow-dusted mossy rock" },
  "Cadeaux Homme": { img: "https://assets.hermes.com/is/image/hermesedito/MEN_SILK_HOLIDAY_26_9X16?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", alt: "Mustard and brown fringed scarf with equestrian motifs hanging from a pine branch" },
};
// Verified theme grids on hermes.com/fr/fr — the exact four products, in
// this order, shown under each carousel theme. Resolved by refCode, NOT by
// name — name-matching landed on the wrong colour variant before (Bouncing
// sneaker Blanc instead of Beige/Natural, Noe loafer Brun instead of
// Yellow). Entries starting with "id:" resolve by product id.
// FRANCE grids (verified 2026-12-12 via the fr_fr homepage content JSON,
// id 403752, published 2026-12-01 11:24 UTC, DEC_PHASE_1): all five themes
// and all 20 products — every name, price and colour below was checked
// against the JSON and exists in data.ts at that refCode at the same €
// price. The NOV_PHASE_2 grids (verified 2026-11-21, id 403686) are
// superseded — the original no longer shows them on /fr/fr/.
const THEME_GRID_ORDER: Record<string, string[]> = {
  "Cadeaux Femme": ["H086918CCAA", "H087381CC37", "H259171Sv01", "H069853CC37"],
  "Bracelets Femme": ["H240001Fv1Z", "H200004Fv87", "H100016Fv55", "H500374FD10"],
  "Soie féminine": ["H983795Sv01", "H244362Sv04", "H064367Sv01", "H251526Sv04"],
  "Ceintures homme": ["H054550CKAB085", "H049676CKAA085", "H010443CK8C085", "H081697CKAAL"],
  "Cadeaux Homme": ["H262066Nv87", "H077324FP7U", "H394402Tv03", "H336279Tv02"],
};
// Homepage theme-grid eyebrow labels — measured on hermes.com's homepage
// HTML (2026-11-16): only the two Beauty cards carry one, rendered in
// <span class="product-display-name label-small"> inside .product-text
// BEFORE the name. .label-small = Overpass Mono, 11px (.6875rem),
// 14px line-height, weight 500, text-transform uppercase, no letter
// spacing — the stored text is title case ("Ombres d'Hermès") and the
// all-caps look comes from the CSS. No other theme grid has an eyebrow
// (only 3 product-display-name spans exist on the whole homepage and the
// 3rd is empty). Clone renders it with .font-mono-d + uppercase.
const BEAUTY_EYEBROWS: Record<number, string> = {
  31: "Ombres d'Hermès",
  338: "Limited edition Powders",
};
const fmt = (n: number) => n.toLocaleString("fr-FR") + " €";

// ---- Offers & discounts (Admin Panel > Offers, 2026-12-14) ----
// Config lives in settings.offerJson so it saves with the other admin
// settings. ACTIVE_OFFER is refreshed by the App component on every
// render; tile/PDP price helpers read it. A promo code, when set, must be
// entered in the cart before the discount applies (kept in localStorage).
type OfferCfg = { enabled: boolean; title: string; message: string; type: "percent" | "fixed" | "freeShipping"; value: number; scope: "all" | "category"; category: string; code: string; startsAt: string; endsAt: string; banner: boolean; bannerColor: string; countdown: boolean };
const DEFAULT_OFFER: OfferCfg = { enabled: false, title: "", message: "", type: "percent", value: 10, scope: "all", category: "", code: "", startsAt: "", endsAt: "", banner: true, bannerColor: "#191919", countdown: false };
function parseOffer(settings: Settings): OfferCfg { try { const o = JSON.parse((settings as Settings & { offerJson?: string }).offerJson || "{}"); return { ...DEFAULT_OFFER, ...o }; } catch { return DEFAULT_OFFER; } }
function offerIsActive(o: OfferCfg, now = Date.now()): boolean { if (!o.enabled) return false; if (o.startsAt && now < new Date(o.startsAt).getTime()) return false; if (o.endsAt && now > new Date(o.endsAt).getTime()) return false; return true; }
let ACTIVE_OFFER: OfferCfg | null = null;
function appliedOfferCode(): string { try { return (localStorage.getItem("hlx-offer-code") || "").trim().toUpperCase(); } catch { return ""; } }
function offerCodeSatisfied(o: OfferCfg): boolean { return !o.code.trim() || appliedOfferCode() === o.code.trim().toUpperCase(); }
function offerEligible(o: OfferCfg | null, p: Product): boolean { return !!o && o.type !== "freeShipping" && (o.scope === "all" || p.category === o.category); }
function offerUnitPrice(o: OfferCfg, price: number): number { if (o.type === "percent") return Math.max(0, Math.round(price * (1 - Math.min(90, Math.max(0, o.value)) / 100))); if (o.type === "fixed") return Math.max(0, price - Math.max(0, o.value)); return price; }
function offerBadgeText(o: OfferCfg): string { return o.type === "percent" ? `-${o.value}%` : o.type === "fixed" ? `-${fmt(o.value)}` : "Livraison offerte"; }
const priceText = (p: Product) => { const o = ACTIVE_OFFER; if (o && offerEligible(o, p) && offerCodeSatisfied(o) && !p.priceLabel) return fmt(offerUnitPrice(o, p.price)); return p.priceLabel ? p.priceLabel : fmt(p.price); };
function PriceLine({ p, className }: { p: Product; className?: string }) { const o = ACTIVE_OFFER; if (o && offerEligible(o, p) && offerCodeSatisfied(o) && !p.priceLabel && offerUnitPrice(o, p.price) < p.price) return <p className={className}><span className="font-semibold text-[#b3261e]">{fmt(offerUnitPrice(o, p.price))}</span>{" "}<span className="text-neutral-500 line-through">{fmt(p.price)}</span>{" "}<span className="font-semibold text-[#b3261e]">{offerBadgeText(o)}</span></p>; return <p className={className}>{priceText(p)}</p>; }
function OfferBadge({ p }: { p: Product }) { const o = ACTIVE_OFFER; if (!o || !offerEligible(o, p)) return null; return <span className="absolute left-2 top-2 z-10 px-2 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-white" style={{ background: o.bannerColor || "#191919" }}>{offerBadgeText(o)}{o.code.trim() && !offerCodeSatisfied(o) ? ` · ${o.code.trim().toUpperCase()}` : ""}</span>; }
function OfferBanner({ offer, onClose }: { offer: OfferCfg; onClose: () => void }) { const [now, setNow] = useState(Date.now()); useEffect(() => { if (!offer.countdown || !offer.endsAt) return; const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, [offer.countdown, offer.endsAt]); let cd = ""; if (offer.countdown && offer.endsAt) { const ms = new Date(offer.endsAt).getTime() - now; if (ms > 0) { const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60; cd = ` · Plus que ${d > 0 ? d + " j " : ""}${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`; } } const text = [offer.title, offer.message].filter(Boolean).join(" — ") + (offer.code.trim() ? ` · Code : ${offer.code.trim().toUpperCase()}` : "") + cd; if (!text.trim()) return null; return (<div className="relative flex h-9 items-center justify-center px-10 text-center text-[11px] font-semibold uppercase tracking-[0.14em] text-white" style={{ background: offer.bannerColor || "#191919" }} role="region" aria-label="Offre en cours"><span className="truncate">{text}</span><button aria-label="Fermer l'offre" className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center text-base leading-none text-white/80 hover:text-white" onClick={onClose}>×</button></div>); }
function cartOfferDiscount(cart: CartItem[], products: Product[]): { discount: number; freeShipping: boolean } { const o = ACTIVE_OFFER; if (!o || !offerCodeSatisfied(o)) return { discount: 0, freeShipping: false }; if (o.type === "freeShipping") return { discount: 0, freeShipping: true }; let discount = 0; for (const i of cart) { const prod = products.find((x) => x.id === i.productId); if (o.scope === "category" && (prod?.category ?? "") !== o.category) continue; discount += (i.price - offerUnitPrice(o, i.price)) * i.qty; } return { discount, freeShipping: false }; }
function OfferNote({ p }: { p: Product }) { const o = ACTIVE_OFFER; if (!o || !offerEligible(o, p)) return null; const label = o.title.trim() || "Offre spéciale"; if (offerCodeSatisfied(o)) return <p className="mt-1 text-xs font-semibold text-[#b3261e]">{label} : {offerBadgeText(o)} appliquée</p>; return <p className="mt-1 text-xs font-semibold text-[#b3261e]">{label} : {offerBadgeText(o)} avec le code {o.code.trim().toUpperCase()} (à saisir dans le panier)</p>; }

// Fixed rotation for the loading horse: Trot → Jump-then-Run → Gallop →
// Trot … The counter lives at module scope, so it persists across every
// navigation for the whole session and the same GIF never shows twice in a
// row. Each veil mount takes the NEXT GIF in the order — no user action.
const LOADING_HORSE_GIFS = [loadingHorseTrotGif, loadingHorseJumpRunGif, loadingHorseGallopGif];
// Display FRAME widths per GIF — NOT one width for all three. The horse
// silhouette inside each GIF frame sits on transparent padding, and the
// padding differs per GIF (measured on the actual files): the Trot GIF is
// 722x238 and its horse spans only ~51-54% of the frame width, while the
// Jump-then-Run and Gallop GIFs are 512x341 with the horse spanning ~80-86%.
// Sizing every frame to the same width therefore made the visible horse —
// the Trot above all — render far smaller than the previous static horse:
// the "zoomed-out" look. Each frame width below is chosen so the VISIBLE
// HORSE ITSELF measures ~172-182px wide on desktop and ~150px on mobile
// for all three GIFs — on the phone that is the large centred horse of the
// user's hermes.com video, roughly a third of the screen wide (aspect ratio
// untouched, never stretched).
const LOADING_HORSE_FRAME_CLS = [
  "w-[288px] sm:w-[312px] lg:w-[352px]", // Trot (722x238, horse ~50-53% of frame)
  "w-[188px] sm:w-[196px] lg:w-[224px]", // Jump-then-Run (512x341, horse ~78-84%)
  "w-[188px] sm:w-[196px] lg:w-[224px]", // Gallop (512x341, horse ~75-85%)
];
let loadingHorseShows = 0;
function takeLoadingHorseGif(): { src: string; show: number; idx: number } {
  const show = loadingHorseShows;
  loadingHorseShows += 1;
  const idx = show % LOADING_HORSE_GIFS.length;
  return { src: LOADING_HORSE_GIFS[idx] ?? LOADING_HORSE_GIFS[0] ?? "", show, idx };
}
function LoadingVeil({ leaving = false, ms = 2200 }: { leaving?: boolean; ms?: number }) {
  // As on hermes.com: full-viewport semi-transparent WHITE veil (the previous
  // page stays underneath, heavily washed out and faintly visible), the
  // animated horse ALONE — centred, slightly above the middle — and a thin
  // black progress bar growing left-to-right along the very top edge, its
  // duration synced to the veil's hold time. No visible text, no spinner.
  // The horse is one of the user's three GIFs, taken in rotation when the
  // veil mounts; the img is keyed by its show number so the element is
  // created fresh and the GIF always starts from its first frame (the
  // jump-then-run GIF therefore always opens with the jump). The GIFs loop
  // forever by themselves, so the horse keeps moving for the whole hold.
  // The frame width is PER GIF (LOADING_HORSE_FRAME_CLS): each GIF's frame
  // is scaled so the VISIBLE HORSE — not the transparent frame — measures
  // ~170-190px wide on desktop and ~130-150px on mobile, the size of the
  // previous static horse. Height stays auto, so every GIF keeps its own
  // aspect ratio. Fades in ~180ms on mount; when `leaving` flips, fades
  // out ~300ms before unmount — never a hard cut. Never blocks clicks
  // (pointer-events:none).
  const [horse] = useState(takeLoadingHorseGif);
  return (
    <div className={`loading-veil fixed inset-0 z-[70] bg-white/75 ${leaving ? "leaving" : ""}`} style={{ pointerEvents: "none" }} role="alertdialog" aria-label="Loading, please wait.">
      <span className="loadbar absolute left-0 top-0 block h-[3px] bg-black" style={{ animationDuration: `${ms}ms` }} aria-hidden="true" />
      <span className="absolute left-1/2 top-[42%] block -translate-x-1/2 -translate-y-1/2">
        <img key={horse.show} src={horse.src} alt="" aria-hidden="true" className={`h-auto object-contain ${LOADING_HORSE_FRAME_CLS[horse.idx] ?? LOADING_HORSE_FRAME_CLS[0]}`} />
      </span>
    </div>
  );
}
function HermesLogo({ settings, light, variant = "full" }: { settings: Settings; light?: boolean; variant?: "header" | "full" | "compact" | "brand" | "headerfull" }) {
  // Default artwork = the user's own logo files. The colour always follows
  // the background it sits on: white file on dark surfaces (over the hero),
  // black file on light ones (cream header, footer, cart, checkout, admin).
  // An admin-uploaded logo (Theme & Settings) still overrides the default.
  const raw = (settings.storeName || "HERMÈS PARIS").trim();
  const main = raw.replace(/\s+PARIS$/i, "") || "HERMÈS";
  const mode = settings.logoMode || "both";
  const hasImg = mode !== "name" && !!settings.logoUrl;
  const ink = light ? "#ffffff" : "#191919";
  if (mode === "name") {
    const size = variant === "full" ? "text-[30px] sm:text-[34px]" : variant === "brand" ? "text-[22px]" : "text-[19px]";
    return <span className={`font-serif-d block text-center font-semibold leading-none tracking-[0.16em] ${size}`} style={{ color: ink }}>{main}</span>;
  }
  if (hasImg) {
    const cls = variant === "header" ? "h-7 w-auto max-w-[150px] object-contain lg:h-9"
      : variant === "headerfull" ? "h-11 w-auto max-w-[220px] object-contain"
      : variant === "brand" ? "h-14 w-auto max-w-[200px] object-contain"
      : variant === "compact" ? "h-9 w-auto max-w-[160px] object-contain"
      : "h-24 w-auto max-w-[260px] object-contain";
    return <img src={settings.logoUrl} alt={raw} className={cls} />;
  }
  if (variant === "header") {
    // Header on hermes.com: ONLY the small carriage emblem, dead-centre —
    // white while over the dark hero image, black once on the cream header.
    // Original mobile logo box is 60x36 (3.75rem x 2.25rem) with the carriage
    // artwork 60px wide inside it, so the img is fixed to 60px wide and the
    // carriage (aspect 820:369) renders 60x27, centred — not the 80px wide
    // it rendered at w-auto.
    return <img src={light ? carriageWhiteImg : carriageBlackImg} alt={raw} className="h-[36px] w-[60px] object-contain" />;
  }
  if (variant === "compact") {
    // Cart / checkout top: ONLY the carriage emblem, centred.
    return <img src={light ? carriageWhiteImg : carriageBlackImg} alt={raw} className="h-8 w-auto object-contain" />;
  }
  if (variant === "headerfull") {
    // Desktop full header (top of page / scrolling up): the full HERMÈS PARIS
    // lockup file — carriage above, HERMÈS, PARIS below — centred, in the
    // colour matching the surface (white over the hero, black on white).
    return <img src={light ? logoWhiteImg : logoBlackImg} alt={raw} className="h-[48px] w-auto object-contain" />;
  }
  if (mode === "logo") {
    return <img src={light ? carriageWhiteImg : carriageBlackImg} alt={raw} className={variant === "brand" ? "h-10 w-auto object-contain" : "h-12 w-auto object-contain"} />;
  }
  // "brand" (cart page top) and "full" (footer bottom): the full lockup file —
  // carriage above, HERMÈS, PARIS below — in the colour matching the surface.
  return <img src={light ? logoWhiteImg : logoBlackImg} alt={raw} className={variant === "brand" ? "h-[48px] w-auto object-contain" : "h-[58px] w-auto object-contain"} />;
}

function load<T>(k: string, fb: T): T { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : fb; } catch { return fb; } }
// SECURITY 2026-11-18: saving null REMOVES the key. Previously it wrote
// the JSON string "null", so a "cleared" record (sign-out, wiped legacy
// admin credentials) lingered in localStorage. load() parsed it back to
// null so it was harmless, but a wiped credential should not linger.
function save(k: string, v: unknown) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ } }

export function ProductVisual({ p, large: _large, altSrc, altActive, hideStatus }: { p: Product; large?: boolean; altSrc?: string; altActive?: boolean; hideStatus?: boolean }) {
  // Real studio product photo for every product (assets/products/), filling
  // the tile with object-cover — no glyph/emoji placeholders on the storefront.
  const img = productImageFor(p);
  // No visible status pill on the photo: hermes.com shows none on its
  // category/search tiles — the status is screen-reader-only here (on
  // mobile the tile renders it as text below the photo instead).
  // Recommendation tiles (RelatedRow) hide it entirely — the original's
  // Perfect Partner / Keep exploring tiles carry no status at all.
  const statusLabel = p.status === "available_soon" ? "Bientôt disponible" : p.status === "out_of_stock" ? "Bientôt disponible" : "";
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ background: p.tone }} aria-label={p.name}>
      <img src={img} alt={p.name} loading="lazy" className="h-full w-full object-cover" />
      {/* Hover alternate (hermes.com): a second photo of the same product,
          stacked over the tile photo and cross-faded in (300 ms) while the
          tile is hovered / swiped. Mounted only once armed so listing pages
          don't double their image requests. */}
      {altSrc && (
        <img src={altSrc} alt="" aria-hidden="true" loading="lazy" className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${altActive ? "opacity-100" : "opacity-0"}`} />
      )}
      {statusLabel && !hideStatus && <span className="sr-only">{statusLabel}</span>}
    </div>
  );
}

// Cart/checkout thumbnails must be the product's OWN photo (its gallery
// first still view — the original Hermes photo), never the generated-pool
// fallback: the old productImageFor({name, price}) call dropped the id,
// so "Cashmere coat with shawl collar" fell into the /shawl/ keyword
// branch and the cart showed a blue scarf for a white coat (user's
// screenshot, 2026-11-11). Falls back to productImageFor with the id.
function cartImageFor(products: Product[], productId: number, name: string, price: number): string {
  const prod = products.find((x) => x.id === productId);
  if (prod) {
    const first = galleryForProduct(prod, 0).find((v) => !v.video);
    if (first) return first.src;
    return productImageFor(prod);
  }
  return productImageFor({ name, price });
}

// Quick buy exists on hermes.com only on sneaker tiles. Every sneaker in
// this catalogue has "sneaker" in its name (45 products, subcategory
// "Shoes") — the same test the category page already uses for its Sneakers
// filter — so this per-product test is the reliable gate. Belts, beauty,
// bags, etc. never get a quick-buy button.
function isSneakerProduct(p: Product): boolean { return /sneaker/i.test(p.name); }

// Per-page tile colour overrides (Group 12, 2026-11-18) — the original
// is inconsistent across its own pages: the same row shows a different
// colour word on Timepieces / Watches Women / Watches Men than on the
// other pages (Group 6: 58 diffs; Group 9: watchWomen ~102, watchMen
// ~13). The clone keeps ONE colour per row (the PDP colour line is
// authoritative), so the tile colour word is overridden per page here.
// Computed from the saved live lists (watches-timepieces-live-full.txt,
// watches-women-live-full.txt, watches-men-live-full.txt) against the
// current rows: an entry exists only where the tile word differs from
// the row colour. "" means the tile shows NO colour word (suppress).
// Applied at TILE render only (ProductCard tileColour prop, category
// grid only) — PDP colour, search results, recommendations and
// carousels are untouched. Recompute with colour_overrides.py after
// any row-colour change (the id591 fix removed its 2 entries).
const TILE_COLOUR_OVERRIDES: Record<string, Record<number, string>> = {
  timepieces: { 533: "Black", 536: "Brown", 538: "Brown", 539: "Brown", 540: "Grey", 541: "Purple", 542: "Black", 544: "Black", 545: "Beige/Natural", 546: "Black", 547: "Beige/Natural", 548: "Black", 551: "Grey", 552: "Pink", 554: "Purple", 557: "White", 559: "Blue", 560: "Black", 561: "Pink", 562: "Pink", 563: "Grey", 565: "Green", 566: "Black", 567: "Black", 569: "Brown", 572: "Grey", 575: "Grey", 576: "Pink", 577: "Pink", 578: "Brown", 579: "Black", 581: "Black", 583: "Black", 584: "Pink", 585: "Grey", 586: "Pink", 589: "Pink", 590: "Beige/Natural", 593: "Beige/Natural", 594: "Beige/Natural", 595: "Brown", 596: "Beige/Natural", 597: "Grey", 599: "Brown", 600: "Beige/Natural", 601: "Brown", 602: "Beige/Natural", 603: "Beige/Natural", 6346: "White" },
  watchWomen: { 261: "Yellow", 533: "Black", 536: "Brown", 538: "Brown", 539: "Brown", 540: "Grey", 541: "Purple", 542: "Black", 544: "Black", 545: "Beige/Natural", 546: "Black", 547: "Beige/Natural", 548: "Black", 551: "Grey", 552: "Pink", 554: "Purple", 557: "White", 559: "Blue", 560: "Black", 561: "Pink", 562: "Pink", 563: "Grey", 565: "Green", 566: "Black", 567: "Black", 572: "Grey", 576: "Pink", 577: "Pink", 583: "Black", 584: "Pink", 585: "Grey", 586: "Pink", 589: "Pink", 590: "Beige/Natural", 594: "Beige/Natural", 596: "Beige/Natural", 597: "Grey", 599: "Brown", 600: "Beige/Natural", 601: "Brown", 602: "Beige/Natural", 603: "Beige/Natural", 6346: "White", 8103: "", 8104: "" },
  watchMen: { 544: "Black", 545: "Beige/Natural", 547: "Beige/Natural", 548: "Black", 569: "Brown", 575: "Grey", 578: "Brown", 579: "Black", 581: "Black", 593: "Beige/Natural", 595: "Brown" },
  // Sweep 2026-11-19: row id33 (Bride-a-Brac Sellier case, H104951Mv01) is
  // the Seigle colourway; the live tile shows the family colour
  // "Beige/Natural" on Home, Gifts parent and Gifts for women, while the
  // PDP shows the shade "Seigle" (colors[0].pdpName). Same row, same word.
  home: { 33: "Beige/Natural" },
  gifts: { 33: "Beige/Natural" },
  giftWomen: { 33: "Beige/Natural" },
};

// Returns undefined (no override — use the row colour), null (suppress —
// the tile shows no colour word), or the override word for this page+row.
function tileColourFor(page: string | null, id: number): string | null | undefined {
  if (!page) return undefined;
  const m = TILE_COLOUR_OVERRIDES[page];
  if (!m || !(id in m)) return undefined;
  const v = m[id];
  return v === "" ? null : v;
}
function ProductCard({ p, onOpen, onQuickBuy, colourInName, plainTile, eyebrow, tileColour }: { p: Product; onOpen: (id: number) => void; onQuickBuy?: (p: Product) => void; colourInName?: boolean; plainTile?: boolean; eyebrow?: string; tileColour?: string | null }) {
  // Per-page tile colour override (Group 12): undefined = use the row
  // colour, null = suppress (the tile shows no colour word), a string =
  // render that word instead of the row colour. PDP colour is untouched.
  const shownColour = tileColour === undefined ? p.colors[0]?.name : tileColour;
  const bagIcon = <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>;
  // Tile views (hermes.com parity): the tile photo first, then the
  // alternates — the product's gallery views after the first
  // (galleryForProduct, default colourway), skipping Video views and any
  // view that duplicates the tile photo. Single-view products (e.g. Milo
  // hat, Rider jacket) have no alternate and no arrows/dots.
  // Homepage theme tiles (plainTile) stay fully plain: no arrows, no
  // dots, no hover-swap, no swipe. Hovering the name/price text below
  // the photo triggers nothing.
  // CAVEAT: gallery views are mostly generated type-set photos, not the
  // original Hermes second view — the mechanism is exact, the imagery is
  // approximate until original second-view URLs are extracted live.
  const tileSrc = productImageFor(p);
  // No visible status line on tiles: hermes.com shows NO status badge or
  // text on its category tiles (mobile or desktop) — the user's phone
  // screenshots of the original (2026-11-12) show no "Available soon" on
  // the coat or the sweater tiles, while the clone rendered it below the
  // photo on mobile. The status stays screen-reader-only here and drives
  // buyability (isBuyableStatus) only.
  const statusText = p.status === "available_soon" ? "Bientôt disponible" : p.status === "out_of_stock" ? "Bientôt disponible" : "";
  const altViews = useMemo(() => {
    const views = galleryForProduct(p, 0);
    const afterFirst = views.filter((v, i) => i >= 1 && !v.video && v.src !== tileSrc).map((v) => v.src);
    const first = views.filter((v) => !v.video && v.src !== tileSrc).map((v) => v.src);
    return [...new Set([...afterFirst, ...first])];
  }, [p, tileSrc]);
  const views = useMemo(() => [tileSrc, ...altViews], [tileSrc, altViews]);
  const viewCount = views.length;
  // Current view index (0 = tile photo). The photo area is a sliding
  // track: each view is an absolute slide translated by (view - idx) full
  // widths plus the live drag offset, so on touch the photo follows the
  // finger sideways and snaps smoothly to the nearest view on release —
  // as on hermes.com's mobile tiles. (The old code only stepped the photo
  // with a hard cut on touchend: no follow, no dots.)
  const [idx, setIdx] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [photoHovered, setPhotoHovered] = useState(false);
  const hoveredRef = useRef(false);
  const touchRef = useRef<{ x: number; y: number; w: number } | null>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const suppressClickRef = useRef(false);
  const clampIdx = (i: number) => Math.max(0, Math.min(viewCount - 1, i));
  // Views rendered in the track: the current view and its neighbours
  // (plainTile renders only the tile photo itself).
  const rendered = plainTile ? [0] : [idx - 1, idx, idx + 1].filter((v) => v >= 0 && v < viewCount);
  // Hover flip (hermes.com): resting the mouse on the tile photo flips
  // INSTANTLY from view 1 to view 2 the moment the mouse arrives — the
  // user flagged the old ~1.8s timer wait (2026-11-11). It stays on view 2
  // while hovered and returns instantly to view 1 on mouseleave, or as
  // soon as the visitor steps/swipes the photos manually.
  const onPhotoEnter = () => {
    setPhotoHovered(true);
    if (plainTile || viewCount <= 1) return;
    hoveredRef.current = true;
    setIdx(1);
  };
  const onPhotoLeave = () => {
    setPhotoHovered(false);
    hoveredRef.current = false;
    setIdx(0);
  };
  // Arrow step: moves one view in either direction, stopping at the ends
  // (no wrap — the dots show the finite set).
  const stepTile = (dir: 1 | -1) => { setIdx((cur) => clampIdx(cur + dir)); };
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    const w = trackRef.current?.getBoundingClientRect().width ?? 0;
    touchRef.current = t ? { x: t.clientX, y: t.clientY, w } : null;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    const start = touchRef.current;
    const t = e.touches[0];
    if (!start || !t || plainTile || viewCount <= 1) return;
    const dx = t.clientX - start.x; const dy = t.clientY - start.y;
    // Sideways drag only: horizontal movement must dominate, so vertical
    // page scrolling never moves the photo.
    if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
    setDragging(true);
    // Follow the finger, clamped to one slide width; at either end the
    // drag is damped (rubber-band) since there is no further view.
    const w = start.w || 1;
    let off = Math.max(-w, Math.min(w, dx));
    if ((idx === 0 && off > 0) || (idx === viewCount - 1 && off < 0)) off *= 0.25;
    setDragX(off);
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchRef.current; touchRef.current = null;
    const t = e.changedTouches[0];
    setDragging(false);
    if (!start || !t || plainTile || viewCount <= 1) { setDragX(0); return; }
    const dx = t.clientX - start.x; const dy = t.clientY - start.y;
    const w = start.w || 1;
    // A real sideways swipe (not a tap, not a vertical scroll) snaps to
    // the next/previous view; anything smaller springs back. A swipe never
    // opens the product — the tap that follows it is suppressed once.
    if (Math.abs(dx) > Math.max(40, w * 0.2) && Math.abs(dx) > Math.abs(dy) * 1.5) {
      const next = clampIdx(idx + (dx < 0 ? 1 : -1));
      if (next !== idx) { setIdx(next); suppressClickRef.current = true; }
    }
    setDragX(0);
  };
  return (
    <div className="relative cursor-pointer" role="link" aria-label={`${p.name}, ${priceText(p)}`} tabIndex={0}
      onClick={() => { if (suppressClickRef.current) { suppressClickRef.current = false; return; } onOpen(p.id); }} onKeyDown={(e) => { if (e.key === "Enter") onOpen(p.id); }}>
      <div ref={trackRef} className={`relative aspect-[3/4] overflow-hidden transition-transform duration-300 ${photoHovered ? "scale-[1.015]" : ""}`} style={{ background: p.tone }} onMouseEnter={onPhotoEnter} onMouseLeave={onPhotoLeave} onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
        {/* Sliding track — the current view and its neighbours, each an
            absolute slide translated by (view - idx) full widths plus the
            live drag offset. */}
        {rendered.map((v) => (
          <img key={v} src={views[v]} alt={v === idx ? p.name : ""} aria-hidden={v === idx ? undefined : true} loading="lazy" draggable={false}
            className="absolute inset-0 h-full w-full object-cover"
            style={{ transform: `translateX(calc(${(v - idx) * 100}% + ${dragX}px))`, transition: dragging ? "none" : "transform 300ms ease" }} />
        ))}
        {statusText && <span className="sr-only">{statusText}</span>}
        <OfferBadge p={p} />
        {/* Pagination dots (hermes.com mobile tiles): below the photo is
            where the original shows them — centred on the photo's bottom
            edge, the active view black, the rest faint. Mobile only, and
            never on homepage theme tiles (those stay fully plain). */}
        {!plainTile && viewCount > 1 && (
          <div className="absolute bottom-2 left-1/2 z-10 flex -translate-x-1/2 gap-1.5 lg:hidden" aria-hidden="true">
            {views.map((_, i) => (
              <span key={i} className={`h-1.5 w-1.5 rounded-full ${i === idx ? "bg-black" : "bg-black/30"}`} />
            ))}
          </div>
        )}
        {/* plainTile (homepage theme tiles only): hermes.com's homepage
            tiles have NO < > arrows at all — the arrows live on category
            tiles and the product-page gallery. Hidden here only. */}
        {!plainTile && viewCount > 1 && (
          <>
            {idx > 0 && (
              <button aria-label="Previous image" className={`absolute left-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center bg-white text-black shadow transition-opacity focus-visible:opacity-100 ${photoHovered ? "opacity-100" : "opacity-0"}`} onClick={(e) => { e.stopPropagation(); stepTile(-1); }} onKeyDown={(e) => e.stopPropagation()}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
              </button>
            )}
            {idx < viewCount - 1 && (
              <button aria-label="Next image" className={`absolute right-2 top-1/2 z-10 flex h-8 w-8 -translate-y-1/2 items-center justify-center bg-white text-black shadow transition-opacity focus-visible:opacity-100 ${photoHovered ? "opacity-100" : "opacity-0"}`} onClick={(e) => { e.stopPropagation(); stepTile(1); }} onKeyDown={(e) => e.stopPropagation()}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
              </button>
            )}
          </>
        )}
      </div>
      {colourInName ? (
        // Category tile, as on hermes.com: the colour is appended to the
        // name ("Le Petit Sac bag, Beige/Natural"), the price sits below,
        // and a Quick buy bag button (sneaker pages) ends the text row.
        <div className="mt-2 flex items-start justify-between gap-2">
          <div>
            <p className="product-name px-2 text-left text-xs leading-5 text-[var(--text)]">{p.name}{shownColour ? <span className="sr-only">, {shownColour}</span> : ""}</p>
            <PriceLine p={p} className="mt-0.5 px-2 text-left text-xs leading-5 text-[var(--text)]" />
          </div>
          {onQuickBuy && isBuyableStatus(p.status) && (
            <button aria-label={`Quick buy ${p.name}`} className="mt-[5px] flex h-9 w-9 shrink-0 items-center justify-center border border-black/25 bg-white transition hover:bg-black hover:text-white"
              onClick={(e) => { e.stopPropagation(); onQuickBuy(p); }}>{bagIcon}</button>
          )}
        </div>
      ) : (
        <>
          {eyebrow && <p className="font-mono-d mt-2 block px-2 text-left text-[11px] font-medium uppercase leading-[14px] tracking-normal text-[var(--text)]">{eyebrow}</p>}
          <p className={`product-name ${eyebrow ? "" : "mt-2 "}px-2 text-left text-xs leading-5 text-[var(--text)]`}>{p.name}</p>
          {shownColour && <p className="sr-only">{shownColour}</p>}
          <PriceLine p={p} className="mt-0.5 px-2 text-left text-xs leading-5 text-[var(--text)]" />
          {onQuickBuy && isBuyableStatus(p.status) && (
            <button aria-label={`Quick buy ${p.name}`} className="absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-base shadow transition hover:bg-black hover:text-white"
              onClick={(e) => { e.stopPropagation(); onQuickBuy(p); }}>{bagIcon}</button>
          )}
        </>
      )}
    </div>
  );
}

// Fall-Winter grid video tiles — the original's Fall-Winter page shows these
// 6 products as wide autoplay video tiles (the other 2 has_video products,
// pos 1 + 20, have video only in their product-page gallery). Ids are the
// compiled store ids for refs H6H2811DCKX (pos 5, id 4786), H6H0416DT4C
// (pos 36, id 4810), H6H1301D3LN (pos 45, id 4763), H6H0140DA02 (pos 85,
// id 4845), H6H1411D302 (pos 156, id 4897), H6H0540DTLK (pos 236, id 4768).
const FW_VIDEO_TILE_IDS: ReadonlySet<number> = new Set([4763, 4768, 4786, 4810, 4845, 4897]);

function VideoTile({ p, onOpen }: { p: Product; onOpen: (id: number) => void }) {
  // Wide double-column video tile, as on hermes.com's Fall-Winter grid:
  // autoplay muted loop video with a small white pause button bottom-right
  // and the product name + price below, like a normal tile. The MP4 is the
  // original Hermes clip (HLS -> MP4, staged in public/videos/ 2026-11-11);
  // the poster is the original Hermes video poster frame. The clip plays
  // only while the tile is on screen.
  const views = galleryForProduct(p, 0);
  const vid = views.find((v) => v.video && v.videoSrc);
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ob = new IntersectionObserver((es) => setInView(!!es[0]?.isIntersecting), { threshold: 0.25 });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);
  if (!vid || !vid.videoSrc) return <ProductCard p={p} colourInName onOpen={onOpen} />;
  return (
    <div ref={ref} className="group relative col-span-2 cursor-pointer" role="link" aria-label={`${p.name}, ${priceText(p)}`} tabIndex={0}
      onClick={() => onOpen(p.id)} onKeyDown={(e) => { if (e.key === "Enter") onOpen(p.id); }}>
      <div className="relative aspect-[16/9] overflow-hidden">
        <ProductVideo src={vid.videoSrc} poster={vid.src} playing={!paused && inView} className="h-full w-full object-cover" />
        <button aria-label={paused ? "Play video" : "Pause video"} aria-pressed={!paused} className="absolute bottom-2 right-2 z-10 flex h-8 w-8 items-center justify-center bg-white text-black shadow" onClick={(e) => { e.stopPropagation(); setPaused(!paused); }}>
          {paused ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5-13-7.5Z" /></svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
          )}
        </button>
      </div>
      <p className="product-name mt-2 px-2 text-left text-xs leading-5 text-[var(--text)]">{p.name}</p>
      <PriceLine p={p} className="mt-0.5 px-2 text-left text-xs leading-5 text-[var(--text)]" />
    </div>
  );
}

export function App() {
  const qc = useQueryClient();
  const store = useQuery({ queryKey: ["storefront"], queryFn: () => api.getStorefront({}) });
  const products = useMemo(() => store.data?.products ?? [], [store.data]);
  const settings: Settings = store.data?.settings ?? { storeName: "HERMÈS PARIS", phone: "+33 1 40 17 47 00", heroTitle: "Les bracelets s'aventurent, en quête d'un précieux compagnon", heroText: "", shipTo: "FRANCE", deliveryText: "Livraison en France du lundi au samedi offerte pour toutes les commandes (exception faite de CHRONOPOST - Precise)\n\nÀ l'exception de certains objets, les achats sont livrés dans une boîte orange enveloppée d'un ruban Bolduc\n\nConsultez les questions fréquentes sur les livraisons pour plus d'informations sur les méthodes d'expédition, frais connexes et heures de livraison\n\nVotre facture sera envoyée par e-mail", returnsText: "Faciles et sans frais, dans un délai de 30 jours\n\nConsultez les questions fréquentes pour connaître les instructions et conditions de retour\n\nToutes les commandes sont livrées dans une boîte orange enveloppée d’un ruban Bolduc, à l’exception des produits de parfumerie, maquillage et beauté, des produits calendaires, des livres, des objets Hermès Editeur, des objets volumineux et de certains articles d’équitation. Les objets Hermès Editeur sont livrés dans un coffret incluant un livre et un certificat d’authenticité.\n\nAu moment du paiement, vous pouvez inclure, si vous le désirez, une carte accompagnée d’un message personnel et masquer le prix de l’objet.\n\nUn client peut échanger un cadeau. Pour plus de détails, veuillez contacter le Service Clients.", paymentMethods: "Par carte: Visa®, MasterCard®, Maestro®, American Express® et JCB®.\n\nPaiement carte authentifié et sécurisé avec 3D Secure: Verified by Visa®, MasterCard® SecureCode, American Express SafeKey®\n\nPar PayPal® et Apple Pay®", bgColor: "#fcf7f1", serviceHours: "Lundi au Samedi", logoMode: "both", logoUrl: "", flagshipStore: "", shipToCountries: "FRANCE", newsletterText: "Recevez notre newsletter et découvrez nos histoires, nos collections et nos surprises.", newsletterSuccess: "Merci \u2014 vous êtes inscrit(e) à la newsletter.", copyrightText: "\u00a9 Herm\u00e8s 2026. Tous droits r\u00e9serv\u00e9s", serviceDeliveryBody: "Livraison standard gratuite. Hermès offre plusieurs modes de livraison rapides et sécurisés.", serviceReturnsBody: "", servicePaymentBody: "Toutes les transactions effectuées sur Hermes.com sont sécurisées.", chatEnabled: true, chatWelcome: "", legalLinksJson: "[[\"Conditions Générales de Vente\",\"terms\"],[\"Conditions Générales d'Utilisation\",\"cgu\"],[\"Données personnelles\",\"privacy\"],[\"Mentions légales\",\"legal\"],[\"Plan du site\",\"sitemap\"]]" };
  // Offers (Admin Panel > Offers): refresh the module-level active offer
  // before any tile/PDP renders so price helpers see the current config.
  const offerCfg = parseOffer(settings);
  ACTIVE_OFFER = offerIsActive(offerCfg) ? offerCfg : null;
  const [offerDismissed, setOfferDismissed] = useState(() => { try { return sessionStorage.getItem("hlx-offer-dismissed") || ""; } catch { return ""; } });
  const offerBannerOn = !!ACTIVE_OFFER && ACTIVE_OFFER.banner && offerDismissed !== (ACTIVE_OFFER.title + "|" + ACTIVE_OFFER.endsAt);

  // Real URLs (History API routing): the initial view comes from the URL
  // when it is a routed one (category, contact page, or home); a product
  // URL keeps its ref and resolves to the product once the catalog has
  // loaded (effect below) — the URL is already correct, so nothing is
  // pushed on load.
  const initialRoute = useMemo(() => {
    if (typeof window === "undefined") return { view: null as View | null, productRef: null as string | null };
    const parsed = parseUrl(window.location.pathname, [], SUBS_BY_CAT);
    if (parsed && parsed.kind === "category") return { view: { t: "category", cat: parsed.cat, sub: parsed.sub } as View, productRef: null as string | null };
    if (parsed && parsed.kind === "contact") return { view: { t: "page", page: "contact" } as View, productRef: null as string | null };
    if (parsed && parsed.kind === "account") return { view: { t: "account" } as View, productRef: null as string | null };
    if (parsed && parsed.kind === "cart") return { view: { t: "cart" } as View, productRef: null as string | null };
    if (parsed && parsed.kind === "bespoke") return { view: { t: "page", page: "bespoke-equestrian" } as View, productRef: null as string | null };
    if (parsed && parsed.kind === "defile") return { view: { t: "page", page: parsed.page } as View, productRef: null as string | null };
    if (parsed && parsed.kind === "faq") return { view: { t: "faq", topic: parsed.topic } as View, productRef: null as string | null };
    // routing.ts only parses the payment FAQ topic; every other FAQ topic
    // (and the /fr/fr/faq/ landing) is resolved here from the path.
    if (!parsed) {
      const clean = window.location.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
      if (clean === "fr/fr/faq" || clean === "us/en/faq" || clean === "faq") return { view: { t: "faq", topic: "index" } as View, productRef: null as string | null };
      const fm = clean.replace(/^(?:fr\/fr|us\/en)\//, "").match(/^faq\/([a-z-]+)\/([a-z0-9-]+)$/);
      if (fm && FAQ_BY_SLUG[fm[2]]) return { view: { t: "faq", topic: fm[2] } as View, productRef: null as string | null };
    }
    if (parsed && parsed.kind === "home") return { view: { t: "home" } as View, productRef: null as string | null };
    return { view: null as View | null, productRef: productRefFromPath(window.location.pathname) };
  }, []);
  const [view, setView] = useState<View>(initialRoute.view ?? { t: "home" });
  const pendingProductRef = useRef<string | null>(initialRoute.productRef);
  const productsRef = useRef<Product[]>([]);
  const viewRef = useRef<View>(initialRoute.view ?? { t: "home" });
  // Per-category list state, so browser Back restores a category exactly
  // as it was left (how many products were loaded + scroll position).
  const catStateRef = useRef<Record<string, { visible: number; scrollY: number }>>({});
  // The category (or home) a product was opened from — the product page's
  // Back controls return to it, never to the default bags category.
  const [fromView, setFromView] = useState<View | null>(null);
  // Desktop sticky buy bar visibility, reported up from ProductView so
  // the chat bubble can sit above the bar .
  const [buyBarVisible, setBuyBarVisible] = useState(false);
  const [cart, setCart] = useState<CartItem[]>(() => load("hlx-cart", []));
  // Sessions last 24 h and are re-checked against the account store on load:
  // a deleted or disabled account must not stay signed in.
  const [user, setUser] = useState<{ name: string; email: string; expiresAt?: number } | null>(() => {
    const u = load<{ name: string; email: string; expiresAt?: number } | null>("hlx-user", null);
    return u && u.expiresAt && u.expiresAt < Date.now() ? null : u;
  });
  const [addedDialog, setAddedDialog] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQ, setSearchQ] = useState("");
  const [menuCat, setMenuCat] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const [mobileSub, setMobileSub] = useState<string | null>(null);
  const [navOverrides, setNavOverrides] = useState<NavOverrides>(() => load("hlx-nav-overrides", {}));
  const headerRef = useRef<HTMLElement>(null);
  const mega = useMemo(() => applyNavOverrides(navOverrides), [navOverrides]);
  useEffect(() => { save("hlx-nav-overrides", navOverrides); }, [navOverrides]);
  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuCat(null); }; const onDoc = (e: MouseEvent) => { if (menuCat && headerRef.current && !headerRef.current.contains(e.target as Node)) setMenuCat(null); }; document.addEventListener("keydown", onKey); document.addEventListener("mousedown", onDoc); return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("mousedown", onDoc); }; }, [menuCat]);
  const [mobileNav, setMobileNav] = useState(false);
  const [navLoading, setNavLoading] = useState(false);
  const [veilLeaving, setVeilLeaving] = useState(false);
  const [veilMs, setVeilMs] = useState(2200);
  const loadTimer = useRef<number>(0);
  const fadeTimer = useRef<number>(0);
  // Show the veil for `ms`, then fade it OUT over ~300ms before unmounting —
  // no hard cut, no flash, and it can never get stuck (timers always run).
  const pulse = (ms = 2200) => {
    window.clearTimeout(loadTimer.current); window.clearTimeout(fadeTimer.current);
    setVeilMs(ms); setVeilLeaving(false); setNavLoading(true);
    loadTimer.current = window.setTimeout(() => {
      setVeilLeaving(true);
      fadeTimer.current = window.setTimeout(() => { setNavLoading(false); setVeilLeaving(false); }, 300);
    }, ms);
  };
  // DIRECTION-AWARE HEADER, as on hermes.com. Three states:
  //  - "top": at scroll 0 — no solid bar; transparent full header over the hero.
  //  - "slim": scrolling DOWN past ~250px — the full header is replaced by a
  //    slim pinned nav-only board (desktop: category nav only, no logo /
  //    Search / Account / Cart, thin black line underneath; mobile: the slim
  //    carriage header IS the board). It stays pinned the whole way down,
  //    including at the footer — it never hides.
  //  - "full": scrolling UP from anywhere — the full solid header returns
  //    immediately (logo, Search, Account, Cart, nav row).
  // Hysteresis: direction movement accumulates and only switches after
  // ~14px down / ~8px up of sustained movement, so tiny jitters never flip it.
  const [headerMode, setHeaderMode] = useState<"top" | "slim" | "full">("top");
  useEffect(() => {
    // Position is tracked three ways so the board works everywhere: the
    // window's own scroll (normal browsers), a capture-phase document scroll
    // listener (any inner/outer scroller an embedded shell may use instead),
    // and wheel/touch movement (direction signal when no scroll offset is
    // readable at all). Whichever source reports, the state machine is the
    // same: <=24px = top; sustained down past ~250px = slim; sustained up = full.
    let virtualY = window.scrollY || document.documentElement.scrollTop || 0;
    let downAcc = 0; let upAcc = 0; let lastTouchY: number | null = null;
    const feed = (dy: number) => {
      if (virtualY <= 24) { downAcc = 0; upAcc = 0; setHeaderMode((p) => (p === "top" ? p : "top")); return; }
      if (dy > 0) {
        downAcc += dy; upAcc = 0;
        if (downAcc >= 14 && virtualY > 250) setHeaderMode((p) => (p === "slim" ? p : "slim"));
        else if (downAcc >= 14) setHeaderMode((p) => (p === "top" ? "full" : p));
      } else if (dy < 0) {
        upAcc += -dy; downAcc = 0;
        if (upAcc >= 8) setHeaderMode((p) => (p === "full" ? p : "full"));
      }
    };
    const onScroll = (e?: Event) => {
      const t = e?.target as (HTMLElement & { scrollTop?: number }) | null;
      const y = (t && typeof t.scrollTop === "number" ? t.scrollTop : 0) || window.scrollY || document.documentElement.scrollTop || 0;
      const dy = y - virtualY; virtualY = y; feed(dy);
    };
    const onWheel = (e: WheelEvent) => { virtualY = Math.max(0, virtualY + e.deltaY); feed(e.deltaY); };
    const onTouchStart = (e: TouchEvent) => { lastTouchY = e.touches[0]?.clientY ?? null; };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY; if (y === undefined) return;
      if (lastTouchY !== null) { const dy = lastTouchY - y; virtualY = Math.max(0, virtualY + dy); feed(dy); }
      lastTouchY = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, []);
  // Fallback for embedded shells where an outer scroller moves the page and
  // window.scrollY never changes: a 1px sentinel at the very top of the page
  // leaves the viewport the moment the page moves; that alone can only flip
  // top <-> full (direction needs real scroll deltas), which still guarantees
  // the header board is present and solid once the page has moved.
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [sentinelGone, setSentinelGone] = useState(false);
  useEffect(() => { const el = sentinelRef.current; if (!el || typeof IntersectionObserver === "undefined") return; const io = new IntersectionObserver((es) => { for (const e of es) setSentinelGone(!e.isIntersecting); }, { threshold: 0 }); io.observe(el); return () => io.disconnect(); }, []);
  useEffect(() => { setHeaderMode((p) => (sentinelGone ? (p === "top" ? "full" : p) : "top")); }, [sentinelGone]);
  // Pinned offset for the category sub-nav: the height of the header block
  // that is actually pinned at the top RIGHT NOW — the main nav row plus
  // the logo/Search row above it when it is shown. In slim mode (scrolled
  // down) the logo row is hidden, so the offset is just the nav's height
  // (~44px) and the sub-nav docks directly under the pinned nav with no
  // gap; scrolling up restores the full header and the offset grows with
  // it, so header + sub-nav stay one continuous pinned block.
  // WHY NOT A SINGLE ResizeObserver ON THE HEADER (Phase 1): that effect
  // ran on mount while the store was still loading — the component returns
  // the loading veil before the header exists, so headerRef.current was
  // null and the effect bailed; its [view.t] deps never re-ran it after
  // the header mounted, so headerH stayed at its initial 141 forever —
  // 141 - 46 = 95px, exactly the floating gap the verifier saw. Callback
  // refs fire when the element itself mounts, whatever the render history,
  // so they cannot go stale this way.
  const [navH, setNavH] = useState(44);
  const [topRowH, setTopRowH] = useState(55);
  const navRoRef = useRef<ResizeObserver | null>(null);
  const topRowRoRef = useRef<ResizeObserver | null>(null);
  const measureNav = useCallback((el: HTMLElement | null) => {
    navRoRef.current?.disconnect(); navRoRef.current = null;
    if (!el) return;
    setNavH(el.offsetHeight);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { const h = el.offsetHeight; setNavH((prev) => (prev === h ? prev : h)); });
    ro.observe(el); navRoRef.current = ro;
  }, []);
  const measureTopRow = useCallback((el: HTMLElement | null) => {
    topRowRoRef.current?.disconnect(); topRowRoRef.current = null;
    if (!el) return;
    setTopRowH(el.offsetHeight);
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => { const h = el.offsetHeight; setTopRowH((prev) => (prev === h ? prev : h)); });
    ro.observe(el); topRowRoRef.current = ro;
  }, []);
  // Height of the pinned header block the sub-nav must dock under.
  const pinTop = topRowH + navH + (offerBannerOn ? 36 : 0);
  const subNavTop = headerMode === "slim" ? navH : pinTop;
  // The sub-nav's sticky offset is the header height that is ACTUALLY
  // pinned right now: just the nav row (~44px) in slim mode (scrolled
  // down), the full header (logo row + nav, ~99px) otherwise. The user
  // (2026-11-12 20:46) chose "Original jaisa pin karo": hermes.com pins
  // its category sub-nav under the header while scrolling, so ours does
  // the same. (Round 11 had made it scroll away on the claim that
  // hermes.com's sub-nav scrolls away — the live category audit showed
  // that claim is wrong for category pages: the original pins it.)
  // Full-header height for the product page's top padding: the live
  // measured header height while the header is FULL, frozen while slim so
  // scrolling never shifts the page (the padding only matters at scroll 0,
  // where the header is always full). The old hardcoded lg:pt-[142px] came
  // from the stale-141 bug and left a ~45px gap above the gallery — the
  // original's gallery starts exactly at the header's bottom edge.
  const [fullPinTop, setFullPinTop] = useState(99);
  useEffect(() => { if (headerMode !== "slim") setFullPinTop(pinTop); }, [pinTop, headerMode]);
  const [themeIdx, setThemeIdx] = useState(0);
  // Last viewed (hermes.com): persists across page loads in this browser
  // (localStorage, like the cart) — the original shows a product viewed
  // earlier even after a direct URL load of another PDP, so an in-memory
  // list (which resets on reload) never showed it. It only ever holds
  // products actually opened in this browser; a fresh browser shows none.
  const [lastViewedIds, setLastViewedIds] = useState<number[]>(() => load("hlx-lastviewed", []));
  useEffect(() => { save("hlx-lastviewed", lastViewedIds); }, [lastViewedIds]);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => { save("hlx-cart", cart); }, [cart]);
  useEffect(() => { save("hlx-user", user); }, [user]);
  useEffect(() => {
    if (!user) return;
    void api.getUserStatus({ email: user.email }).then((s) => {
      if (!s.exists || s.disabled) { setUser(null); save("hlx-user", null); }
    }).catch(() => {});
  }, []);
  useEffect(() => { productsRef.current = products; }, [products]);
  useEffect(() => { viewRef.current = view; }, [view]);
  // Deep link to a product: the ref in the URL resolves once the catalog loads.
  useEffect(() => {
    if (!pendingProductRef.current || products.length === 0) return;
    const ref = pendingProductRef.current;
    pendingProductRef.current = null;
    const found = products.find((x) => (x.refCode || "").replace(/\s+/g, "").toLowerCase() === ref.toLowerCase());
    if (found) setView({ t: "product", id: found.id });
  }, [products]);
  useEffect(() => { try { let k = localStorage.getItem("hlx-visitor"); if (!k) { k = "v-" + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem("hlx-visitor", k); } const day = new Date().toISOString().slice(0, 10); const flag = `hlx-visit-${day}`; if (!localStorage.getItem(flag)) { localStorage.setItem(flag, "1"); api.recordVisit({ visitorKey: k, day }).catch(() => {}); } } catch { /* ignore */ } }, []);
  const catKey = (cat: string, sub?: string) => `${cat}|${sub ?? ""}`;
  const saveCatState = (v: View) => {
    if (v.t !== "category") return;
    const k = catKey(v.cat, v.sub);
    const prev = catStateRef.current[k] ?? { visible: 40, scrollY: 0 };
    catStateRef.current[k] = { visible: prev.visible, scrollY: window.scrollY };
  };
  const restoreCatScroll = (cat: string, sub?: string) => {
    const saved = catStateRef.current[catKey(cat, sub)];
    const y = saved?.scrollY ?? 0;
    requestAnimationFrame(() => { window.setTimeout(() => window.scrollTo({ top: y }), 60); });
  };
  const go = (v: View, opts?: { restore?: boolean }) => {
    if (v.t === "page" && v.page === "track") return go({ t: "account" }, opts);
    const cur = viewRef.current;
    // External menu links open the original's own France URL in a new tab.
    if (v.t === "external") { window.open(v.url, "_blank", "noopener,noreferrer"); return; }
    if (cur.t === "category") saveCatState(cur);
    if (v.t === "product" && (cur.t === "category" || cur.t === "home")) setFromView(cur);
    // Real URL for routed views (home / category / product / contact /
    // account / faq / cart); other views (checkout, admin, other pages,
    // about) stay unrouted. The cart IS routed — the original's cart is
    // a full page at /fr/fr/cart/, and without its own history entry
    // browser Back from the cart skipped the product page entirely.
    const url = v.t === "home" ? "/" : v.t === "category" ? categoryUrl(v.cat, v.sub) : v.t === "product" ? (() => { const pr = products.find((x) => x.id === v.id); return pr ? productUrl(pr.name, pr.refCode, pr.id) : null; })() : v.t === "page" && v.page === "contact" ? contactUrl() : v.t === "page" && v.page === "bespoke-equestrian" ? bespokeUrl() : v.t === "page" ? defileUrl(v.page) : v.t === "account" ? accountUrl() : v.t === "cart" ? "/fr/fr/cart/" : v.t === "faq" ? faqPath(v.topic) : null;
    if (url) { try { window.history.pushState(null, "", url); } catch { /* ignore */ } }
    if (v.t === "category" && !opts?.restore) pulse(2200);
    setView(v); setMobileNav(false); setMenuCat(null);
    if (opts?.restore && v.t === "category") restoreCatScroll(v.cat, v.sub);
    else { topRef.current?.scrollIntoView(); window.scrollTo({ top: 0 }); }
  };
  // ---- History (browser Back) --------------------------------------------
  // popstate: the URL already changed; render the view it names and restore
  // the category's saved list/scroll state instead of resetting it.
  useEffect(() => {
    const onPop = () => {
      const parsed = parseUrl(window.location.pathname, productsRef.current, SUBS_BY_CAT);
      if (!parsed) {
        // routing.ts only parses the payment FAQ topic — resolve the other
        // FAQ topics and the FAQ landing here, the same as on initial load.
        const clean = window.location.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
        const cur = viewRef.current;
        if (clean === "fr/fr/faq" || clean === "us/en/faq" || clean === "faq") {
          if (cur.t === "category") saveCatState(cur);
          setView({ t: "faq", topic: "index" }); setMobileNav(false); setMenuCat(null);
          window.scrollTo({ top: 0 });
          return;
        }
        const fm = clean.replace(/^(?:fr\/fr|us\/en)\//, "").match(/^faq\/([a-z-]+)\/([a-z0-9-]+)$/);
        if (fm && FAQ_BY_SLUG[fm[2]]) {
          if (cur.t === "category") saveCatState(cur);
          setView({ t: "faq", topic: fm[2] }); setMobileNav(false); setMenuCat(null);
          window.scrollTo({ top: 0 });
        }
        return;
      }
      const cur = viewRef.current;
      if (parsed.kind === "home") {
        if (cur.t === "category") saveCatState(cur);
        setView({ t: "home" }); setMobileNav(false); setMenuCat(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (parsed.kind === "contact") {
        if (cur.t === "category") saveCatState(cur);
        setView({ t: "page", page: "contact" }); setMobileNav(false); setMenuCat(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (parsed.kind === "account") {
        if (cur.t === "category") saveCatState(cur);
        setView({ t: "account" }); setMobileNav(false); setMenuCat(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (parsed.kind === "cart") {
        if (cur.t === "category") saveCatState(cur);
        setView({ t: "cart" }); setMobileNav(false); setMenuCat(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (parsed.kind === "bespoke") {
        if (cur.t === "category") saveCatState(cur);
        setView({ t: "page", page: "bespoke-equestrian" }); setMobileNav(false); setMenuCat(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (parsed.kind === "defile") {
        if (cur.t === "category") saveCatState(cur);
        setView({ t: "page", page: parsed.page }); setMobileNav(false); setMenuCat(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (parsed.kind === "faq") {
        if (cur.t === "category") saveCatState(cur);
        setView({ t: "faq", topic: parsed.topic }); setMobileNav(false); setMenuCat(null);
        window.scrollTo({ top: 0 });
        return;
      }
      if (parsed.kind === "category") {
        if (cur.t === "category") saveCatState(cur);
        if (cur.t === "category" || cur.t === "home") setFromView(cur);
        setView({ t: "category", cat: parsed.cat, sub: parsed.sub }); setMobileNav(false); setMenuCat(null);
        restoreCatScroll(parsed.cat, parsed.sub);
        return;
      }
      if (cur.t === "category" || cur.t === "home") setFromView(cur);
      setView({ t: "product", id: parsed.id }); setMobileNav(false); setMenuCat(null);
      window.scrollTo({ top: 0 });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  // Cart prices always follow the LIVE catalog, as on hermes.com: a price
  // corrected after an item was added (Kelly Pocket 18 belt $1,375 -> $2,150)
  // must show the current price in the cart, not the price stored at add-time.
  // Fall back to the stored price only if the product is no longer in the catalog.
  const livePrice = (i: CartItem) => {
    const p = products.find((x) => x.id === i.productId) ?? (i.refCode ? products.find((x) => (x.refCode ?? "") === i.refCode) : undefined);
    return p ? p.price : i.price;
  };
  const pricedCart = cart.map((i) => ({ ...i, price: livePrice(i) }));
  const cartTotal = pricedCart.reduce((s, i) => s + i.qty * i.price, 0);

  // Cart lines cap at 9 units (SECURITY 2026-11-18): quantities were
  // unbounded, so a line could grow without limit.
  const addToCart = (p: Product, color = "", size = "", qty = 1) => {
    const c = color || p.colors[0]?.name || "";
    const key = `${p.id}|${c}|${size}`;
    setCart((prev) => {
      const ex = prev.find((i) => i.key === key);
      if (ex) return prev.map((i) => (i.key === key ? { ...i, qty: Math.min(9, i.qty + qty) } : i));
      return [...prev, { key, productId: p.id, name: p.name, price: p.price, qty: Math.min(9, qty), color: c, size, glyph: p.glyph, tone: p.tone, refCode: p.refCode ?? "" }];
    });
    setAddedDialog(p.name);
  };

  const searchResults = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return [];
    // Plural/singular-insensitive search: singularize tokens on both sides
    // ("sneakers" matches "sneaker", "scarves" matches "scarf") and require
    // every query term to match, so "silk scarf" narrows instead of OR-ing.
    // The query is split on NON-alphanumeric characters (the same split the
    // product text uses) — the old whitespace-only split left punctuation
    // inside terms, so "Men's shoes" ("men's" -> "men'"), "long-sleeve"
    // and "sneaker," never matched anything. Single-letter fragments left
    // by apostrophes ("men's" -> "s") are dropped — they match everything.
    // refCode IS indexed: a ref search ("H261015Zv90", "H6H2800DEMO")
    // returned 0 before because refCode was never in the token list.
    const VARIANTS: Record<string, string> = { scarves: "scarf", sneakers: "sneaker", glasses: "glass" };
    const norm = (w: string) => {
      const v = VARIANTS[w];
      if (v) return v;
      if (/ies$/.test(w) && w.length > 3) return w.slice(0, -3) + "y";
      // French plurals (Stage B): chevaux -> cheval, bateaux -> bateau,
      // cheveux -> cheveu, bijoux -> bijou. A bare trailing "x" is never
      // stripped, so "prix" stays "prix". "eaux" is checked before "aux"
      // ("bateaux" ends in "aux" too — "bateal" would be wrong).
      if (/eaux$/.test(w)) return w.slice(0, -4) + "eau";
      if (/aux$/.test(w)) return w.slice(0, -3) + "al";
      if (/eux$/.test(w)) return w.slice(0, -3) + "eu";
      if (/oux$/.test(w)) return w.slice(0, -3) + "ou";
      if (/s$/.test(w) && !/ss$/.test(w)) return w.slice(0, -1);
      return w;
    };
    const terms = q.split(/[^a-z0-9\u00e0-\u00ff]+/).map(norm).filter((t) => t.length >= 2);
    if (terms.length === 0) return [];
    return products.filter((p) => {
      const tokens = [p.name, p.refCode, p.category, p.subcategory, p.line, p.material, p.theme]
        .join(" ").toLowerCase().split(/[^a-z0-9\u00e0-\u00ff]+/).map(norm);
      return terms.every((t) => tokens.some((tok) => tok.includes(t)));
    });
  }, [searchQ, products]);

  if (store.isPending) return <div className="flex min-h-screen items-center justify-center" style={{ background: "#fcf7f1" }}><img src={carriageBlackImg} alt="Hermès Paris" className="h-10 w-auto object-contain" /></div>;
  if (store.error) return <div className="p-8 text-center"><p>La boutique n’a pas pu se charger.</p><button aria-label="Réessayer de charger la boutique" className="mt-4 border border-black px-6 py-2 text-xs uppercase tracking-widest" onClick={() => store.refetch()}>Réessayer</button></div>;

  return (
    <div ref={topRef} className="relative min-h-screen overflow-x-clip" style={{ background: settings.bgColor || "#fcf7f1", color: "#000" }}>
      <div ref={sentinelRef} aria-hidden="true" className="pointer-events-none absolute left-0 top-0 h-2 w-px" />
      {/* HEADER — fixed and DIRECTION-AWARE, exactly like hermes.com.
          "top" (scroll 0, homepage): transparent over the hero, white logo + icons.
          "slim" (scrolling down past ~250px): a slim pinned board — desktop shows
          ONLY the category nav row in black on white with a thin black line
          underneath (no logo, no Search, no Account, no Cart); mobile keeps its
          slim carriage header, which is its board. It never hides, even at the footer.
          "full" (scrolling up from anywhere): the full solid white header returns
          at once — black HERMÈS PARIS lockup (desktop) / carriage (mobile),
          Search, Account, Cart and the nav row.
          Hidden on the standalone cart/checkout pages, like hermes.com. */}
      {view.t !== "cart" && view.t !== "checkout" && (() => {
        const onHero = view.t === "home" && headerMode === "top" && !menuCat;
        const slim = headerMode === "slim";
        const ink = onHero ? "#ffffff" : "#191919";
        return (
      <header ref={headerRef} className={`fixed inset-x-0 top-0 z-40 pt-safe transition-[border-color,color] duration-300 ${onHero ? "border-b border-transparent" : "border-b border-[#f6f1eb]"}`} style={{ background: onHero ? "transparent" : "#fcf7f1", color: ink }}>
        {offerBannerOn && ACTIVE_OFFER && <OfferBanner offer={ACTIVE_OFFER} onClose={() => { const k = ACTIVE_OFFER!.title + "|" + ACTIVE_OFFER!.endsAt; try { sessionStorage.setItem("hlx-offer-dismissed", k); } catch { /* ignore */ } setOfferDismissed(k); }} />}
        {/* Top row (logo / Search / Account / Cart). In the slim state this row
            is gone on DESKTOP — only the nav board below remains. On mobile the
            slim carriage header IS the board, so the row stays at every width
            below lg. */}
        <div ref={measureTopRow} className={`grid grid-cols-[1fr_auto_1fr] items-center px-4 pb-1.5 pt-1 sm:px-6 lg:pb-0 lg:pt-[7px] ${slim ? "lg:hidden" : ""}`}>
          <div className="flex items-center">
            <button aria-label="Open menu" className="flex h-9 w-9 items-center justify-center lg:hidden" onClick={() => setMobileNav(true)}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.5" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18" /></svg>
            </button>
            {/* hermes.com has a real text input at the far left edge (not a
                button): magnifier at its left, placeholder "Search", thin
                underline. Focusing it opens the search panel (which carries
                the same query), so typing shows results at once. */}
            <div className="hidden items-center gap-2 lg:flex">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.8" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
              <input aria-label="Rechercher un article" className="w-44 bg-transparent pb-0.5 text-xs outline-none" placeholder="Rechercher" value={searchQ} onChange={(e) => { setSearchQ(e.target.value); if (e.target.value.trim()) setSearchOpen(true); }} onFocus={() => { if (searchQ.trim()) setSearchOpen(true); }} style={{ borderBottom: `1px solid ${onHero ? "rgba(255,255,255,.7)" : "rgba(0,0,0,.6)"}`, color: onHero ? "#fff" : "#525252" }} />
            </div>
            <button aria-label="Search" className="flex h-9 w-9 items-center justify-center lg:hidden" onClick={() => setSearchOpen(true)}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
            </button>
          </div>
          <button aria-label="Hermès Paris home" className="translate-x-[5px] justify-self-center text-center" onClick={() => go({ t: "home" })}>
            {/* Desktop full header: the full HERMÈS PARIS lockup centred.
                Mobile: ONLY the small carriage emblem, as in the user's video. */}
            <span className="hidden lg:block"><HermesLogo settings={settings} light={onHero} variant="headerfull" /></span>
            <span className="lg:hidden"><HermesLogo settings={settings} light={onHero} variant="header" /></span>
          </button>
          <div className="flex items-center justify-end gap-0.5 sm:gap-2">
            {/* Header has Account + Cart icons only — hermes.com has NO
                Sign up / Login text buttons (user-confirmed 2026-11-10 from
                side-by-side screenshots). The Account icon opens the
                account / sign-in page, where "Create an account" lives. */}
            <button aria-label="Account" className="flex h-9 w-9 items-center justify-center" onClick={() => go({ t: "account" })}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2" /></svg>
            </button>
            <button aria-label={cartCount === 0 ? "Cart, empty" : `Cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`} className="relative flex h-9 w-9 items-center justify-center" onClick={() => go({ t: "cart" })}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={ink} strokeWidth="1.5" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
              {cartCount > 0 && <span className={`absolute right-0 top-0 flex h-4 w-4 items-center justify-center rounded-full text-[10px] ${onHero ? "bg-white text-black" : "bg-black text-white"}`}>{cartCount}</span>}
            </button>
          </div>
        </div>
        <nav ref={measureNav} aria-label="Main navigation" className={`relative hidden items-center justify-center gap-0 px-4 pb-0 pt-0 lg:flex`} onMouseLeave={() => setMenuCat(null)}>
          {mega.map((n) => (
            <div key={n.key} className="flex items-center" onMouseEnter={() => setMenuCat(n.key)}>
              {/* hermes.com has a vertical "|" separator between GIFTS and
                  ABOUT HERMÈS; it sits directly before the last nav item. */}
              {n.key === "about" && <span aria-hidden="true" className="mx-1 text-[10px] font-bold text-neutral-400">|</span>}
              {/* Click OPENS, never toggles: hover already opens the menu on mouseenter, so a toggle would close it again on the first click. Dismissal stays via mouse-leave / Escape / outside click. */}
              <button aria-label={`Open ${n.label} menu`} aria-expanded={menuCat === n.key} aria-haspopup="true" className={`whitespace-nowrap px-3 ${slim ? "py-[14px]" : "pb-3"} text-[10px] font-bold uppercase tracking-[1px] ${menuCat === n.key ? "underline underline-offset-8 decoration-1" : "hover:underline underline-offset-4"}`} onClick={() => setMenuCat(n.key)}>{n.label}</button>
            </div>
          ))}
          {menuCat && (() => { const entry = mega.find(e => e.key === menuCat); if (!entry) return null; const cols = entry.columns; return (
            <div className="absolute inset-x-0 top-full z-50 border-t border-[#f6f1eb] bg-[#fffcf7]" role="menu" aria-label={`${entry.label} mega menu`} onMouseEnter={() => setMenuCat(entry.key)}>
              <div className="mx-auto flex max-w-7xl gap-10 px-6 py-8">
                {entry.img ? (
                <button aria-label={`${entry.label} ${entry.caption}`} className="relative block h-[146px] w-[260px] shrink-0 overflow-hidden text-left" onClick={() => go(entry.imgView)}>
                  <img src={megaImage(entry)} alt={entry.caption} className="h-full w-full object-cover" />
                  <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-4 pb-4 pt-10 text-[13px] font-bold uppercase leading-snug tracking-wide text-white">{entry.caption}</span>
                </button>
                ) : null}
                <div className="flex flex-1 gap-10 overflow-x-auto">
                  {cols.map((col, ci) => (
                    <div key={ci} className="min-w-[170px] space-y-7">
                      {col.map((sec) => (
                        <div key={sec.heading || sec.items.join(",")}>
                          {sec.heading ? <button aria-label={`${entry.label} ${sec.heading}`} className="mb-2 block text-left text-[11px] font-bold uppercase tracking-[0.14em] hover:underline" onClick={() => { const t = frMenuTarget(entry, navOverrides, sec.heading); if (t) go(t); }}>{sec.heading}</button> : null}
                          {sec.items.map((it) => { const t = frMenuTarget(entry, navOverrides, sec.heading, it); return t ? <button key={it} aria-label={`${entry.label} ${it}`} className="block w-full py-[5px] text-left text-sm leading-5 text-black hover:underline" onClick={() => go(t)}>{it}</button> : <span key={it} className="block w-full py-[5px] text-left text-sm leading-5 text-neutral-500">{it}</span>; })}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div> ); })()}
        </nav>
      </header>
      ); })()}
      {view.t !== "cart" && view.t !== "checkout" && menuCat && <div aria-hidden="true" className={`fixed inset-0 z-30 bg-black/25 ${headerMode === "slim" ? "top-[46px]" : "top-[112px]"}`} onClick={() => setMenuCat(null)} />}
      {navLoading && <LoadingVeil leaving={veilLeaving} ms={veilMs} />}

      {mobileNav && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-label="Menu">
          <div className="drawer-left flex h-full w-full flex-col overflow-y-auto bg-[#fffcf7]">
            <div className="flex items-center justify-between px-5 pb-1 pt-5">
              <span className="text-xs uppercase tracking-[0.28em]">Menu</span>
              <button aria-label="Close menu" className="flex h-10 w-10 items-center justify-center" onClick={() => setMobileNav(false)}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
              </button>
            </div>
            <div className="flex-1 px-5 pb-4">
              {mega.map((n) => {
                const expanded = mobileExpanded === n.key;
                const sections = n.columns.flatMap((col) => col).filter((s) => s.heading || s.items.length > 0);
                const title = n.label.charAt(0) + n.label.slice(1).toLowerCase();
                return (
                  <div key={n.key} className={n.key === "about" ? "mt-7" : ""}>
                    {!expanded ? (
                      <button aria-label={`Mobile ${n.label}`} aria-expanded={false} className="flex w-full items-center justify-between py-[13px] text-left text-[12px] uppercase tracking-[0.12em]" onClick={() => { setMobileExpanded(n.key); setMobileSub(null); }}>
                        <span>{n.label}</span><span aria-hidden="true" className="text-base leading-none">+</span>
                      </button>
                    ) : (
                      <div className="pb-2">
                        <button aria-label={`Mobile ${n.label} collapse`} aria-expanded={true} className="flex w-full items-baseline justify-between pb-1 pt-2 text-left" onClick={() => { setMobileExpanded(null); setMobileSub(null); }}>
                          <span className="font-serif-d text-[27px] leading-tight">{title}</span><span aria-hidden="true" className="text-lg leading-none">−</span>
                        </button>
                        <div className="mb-3 h-px w-[55%] bg-black/50" aria-hidden="true" />
                        {sections.map((sec) => {
                          const subKey = `${n.key}|${sec.heading}`;
                          const subOpen = mobileSub === subKey;
                          const hasKids = sec.items.length > 0;
                          return (
                            <div key={subKey}>
                              <button aria-label={`Mobile ${n.label} ${sec.heading || sec.items[0]}`} aria-expanded={hasKids ? subOpen : undefined} className="flex w-full items-center justify-between py-[9px] text-left text-[11px] uppercase tracking-[0.12em]" onClick={() => { if (hasKids) setMobileSub(subOpen ? null : subKey); else { const t = frMenuTarget(n, navOverrides, sec.heading); if (t) go(t); } }}>
                                <span>{sec.heading || sec.items[0]}</span>{hasKids && <span aria-hidden="true" className="text-sm leading-none">{subOpen ? "−" : "+"}</span>}
                              </button>
                              {hasKids && subOpen && sec.items.map((it) => {
                                const t = frMenuTarget(n, navOverrides, sec.heading, it);
                                return t ? (
                                  <button key={it} aria-label={`Mobile ${n.label} ${it}`} className="block w-full py-[7px] pl-3 text-left text-sm normal-case tracking-normal text-neutral-800" onClick={() => go(t)}>{it}</button>
                                ) : (
                                  <span key={it} className="block w-full py-[7px] pl-3 text-left text-sm normal-case tracking-normal text-neutral-500">{it}</span>
                                );
                              })}
                            </div>
                          );
                        })}
                        {n.key !== "about" && (
                          <button aria-label={`Mobile ${n.label} ${n.caption}`} className="relative mt-3 block h-36 w-full overflow-hidden text-left" onClick={() => go(n.imgView)}>
                            <img src={megaImage(n)} alt={n.caption} className="h-full w-full object-cover" />
                            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-3 pb-2.5 pt-10 text-[11px] font-bold uppercase tracking-wide text-white">{n.caption}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="px-5 py-4" style={{ background: "#fcf7f1" }}>
              <button aria-label="Find a store" className="flex w-full items-center gap-3 py-2 text-left text-sm" onClick={() => go({ t: "page", page: "stores" })}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 21s-6.5-5.4-6.5-10.4A6.5 6.5 0 0 1 12 4.5a6.5 6.5 0 0 1 6.5 6.1C18.5 15.6 12 21 12 21Z" /><circle cx="12" cy="10.5" r="2.3" /></svg>
                Find a store
              </button>
              <button aria-label="Mobile menu account" className="flex w-full items-center gap-3 py-2 text-left text-sm" onClick={() => go({ t: "account" })}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="8" r="3.6" /><path d="M4.5 20c1.4-3.6 4.2-5.2 7.5-5.2s6.1 1.6 7.5 5.2" /></svg>
                Account
              </button>
              <button aria-label="Mobile menu contact us" className="flex w-full items-center gap-3 py-2 text-left text-sm" onClick={() => go({ t: "page", page: "contact" })}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H12l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-8Z" /></svg>
                Contact us
              </button>
            </div>
          </div>
        </div>
      )}

      {searchOpen && (
        <div className="fixed inset-0 z-50 bg-[#fcf7f1] fade-up overflow-y-auto">
          <div className="mx-auto max-w-5xl px-4 py-8">
            <div className="flex items-center gap-3 border-b border-black pb-3">
              <span className="text-xl">⌕</span>
              <input aria-label="Rechercher un article" autoFocus className="w-full bg-transparent text-lg outline-none" placeholder="Rechercher un article" value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
              <button aria-label="Close search" className="text-xl" onClick={() => { setSearchOpen(false); setSearchQ(""); }}>✕</button>
            </div>
            {searchQ && (<><p className="mt-4 text-xs uppercase tracking-[0.2em] text-neutral-500">Voici les résultats pour «{searchQ}»</p><p className="mt-1 text-xs text-neutral-500">{searchResults.length} produits</p></>)}
            {searchQ.trim() && (() => { const terms = [...new Set(searchResults.flatMap((p) => [p.name, p.line, p.subcategory].filter(Boolean)))].slice(0, 5); return terms.length > 0 ? (
              <div className="mt-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-neutral-500">Quelques suggestions</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {terms.map((t) => { const c = searchResults.filter((p) => [p.name, p.line, p.subcategory].includes(t)).length; return <button key={t} aria-label={`Suggested search ${t}`} className="border border-black/30 px-3.5 py-1.5 text-xs hover:border-black" onClick={() => setSearchQ(t)}>{t} <span className="text-neutral-500">({c})</span></button>; })}
                </div>
              </div> ) : null; })()}
            <div className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-4">
              {searchResults.map((p) => <ProductCard key={p.id} p={p} onOpen={(id) => { setSearchOpen(false); go({ t: "product", id }); }} />)}
            </div>
            {searchQ && searchResults.length === 0 && (<><p className="mt-10 text-center text-sm text-neutral-600">IL N’Y A PAS DE RÉSULTAT POUR «{searchQ.toUpperCase()}»</p><p className="mt-2 text-center text-sm text-neutral-600">Vous pourriez être intéressé(e) par un de ces produits :</p></>)}
          </div>
        </div>
      )}

      <main className={view.t === "home" || view.t === "cart" || view.t === "checkout" ? "" : view.t === "product" ? "" : view.t === "category" && view.cat !== "about" ? (offerBannerOn ? "pt-[98px] lg:pt-[156px]" : "pt-[62px] lg:pt-[120px]") : (offerBannerOn ? "pt-[98px] lg:pt-[178px]" : "pt-[62px] lg:pt-[142px]")} style={view.t === "product" ? { paddingTop: fullPinTop } : undefined}>
        {view.t === "home" && <HomeView settings={settings} products={products} themeIdx={themeIdx} setThemeIdx={setThemeIdx} go={go} addToCart={addToCart} pulse={pulse} />}
        {view.t === "cart" && <CartPage cart={pricedCart} setCart={setCart} settings={settings} go={go} total={cartTotal} count={cartCount} products={products} />}
        {view.t === "category" && view.cat === "about" && <AboutPage go={go} />}
        {view.t === "category" && view.cat !== "about" && <CategoryView key={view.cat + (view.sub ?? "")} products={products} cat={view.cat} sub={view.sub} go={go} addToCart={addToCart} pinTop={pinTop} stickyTop={subNavTop} initialVisible={catStateRef.current[catKey(view.cat, view.sub)]?.visible ?? 40} onVisibleChange={(n) => { const k = catKey(view.cat, view.sub); const prev = catStateRef.current[k] ?? { visible: 40, scrollY: 0 }; catStateRef.current[k] = { ...prev, visible: n }; }} />}
        {view.t === "product" && <ProductView key={view.id} products={products} id={view.id} go={go} addToCart={addToCart} settings={settings} user={user} from={fromView} lastViewedIds={lastViewedIds} onBuyBarChange={setBuyBarVisible} onViewed={(pid) => setLastViewedIds((prev) => [pid, ...prev.filter((x) => x !== pid)].slice(0, 9))} />}
        {view.t === "page" && <InfoPage page={view.page} settings={settings} go={go} user={user} setUser={setUser} />}
        {view.t === "faq" && <FaqPage key={view.topic} topic={view.topic} go={go} />}
        {view.t === "about" && <AboutPage go={go} />}
        {view.t === "account" && <AccountView key={view.mode ?? "login"} user={user} setUser={setUser} go={go} mode={view.mode} />}
        {view.t === "checkout" && <CheckoutView cart={pricedCart} setCart={setCart} user={user} go={go} total={cartTotal} settings={settings} products={products} />}
        {view.t === "admin" && <AdminView products={products} settings={settings} qc={qc} navOverrides={navOverrides} setNavOverrides={setNavOverrides} />}
      </main>

      {view.t !== "cart" && view.t !== "checkout" && <Footer settings={settings} go={go} />}

      {addedDialog && (
        <div className="fixed right-4 top-4 z-50 w-[320px] max-w-[calc(100vw-32px)] bg-[#fffcf7] p-5 fade-up" role="dialog" aria-label="Objet ajouté au panier">
          <button aria-label="Fermer la fenêtre" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center text-lg leading-none text-neutral-600" onClick={() => setAddedDialog("")}>×</button>
          <div className="flex items-start gap-3 pr-6">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="mt-0.5 shrink-0"><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
            <div>
              <p className="text-sm leading-6">Cet objet a été ajouté au panier</p>
              <p className="mt-1 text-xs text-neutral-500">{addedDialog}</p>
            </div>
          </div>
          <button aria-label="Voir le panier" className="mt-4 w-full bg-black py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-white" onClick={() => { setAddedDialog(""); go({ t: "cart" }); }}>Voir le panier</button>
          <button aria-label="Continue shopping from added dialog" className="mt-2 w-full border border-black py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-black" onClick={() => setAddedDialog("")}>Continuez vos achats</button>
        </div>
      )}

    </div>
  );
}

function HomeView({ settings, products, themeIdx, setThemeIdx, go, addToCart, pulse }: { settings: Settings; products: Product[]; themeIdx: number; setThemeIdx: (i: number) => void; go: (v: View, opts?: { restore?: boolean }) => void; addToCart: (p: Product, c?: string, s?: string, q?: number) => void; pulse: (ms?: number) => void }) {
  const activeIdx = Math.min(CAROUSEL_THEMES.length - 1, Math.max(0, themeIdx));
  const theme = CAROUSEL_THEMES[activeIdx] ?? "Cadeaux Femme";
  const strip = products.filter((p) => p.theme === theme);
  // Grid = the verified four products for this theme, in verified order, so
  // positions 1/6/11 (Belts), 2/7/12, … always show identical products/prices.
  // Resolved by refCode (THEME_GRID_ORDER); "id:" entries resolve by id.
  const orderedRefs = THEME_GRID_ORDER[theme];
  const ordered = orderedRefs ? orderedRefs.map((r) => r.startsWith("id:") ? products.find((p) => p.id === Number(r.slice(3))) : products.find((p) => p.refCode === r)).filter((p): p is Product => !!p) : [];
  const shown = (ordered.length ? ordered : strip.length ? strip : products).slice(0, 4);
  // The original's hero has NO description paragraph in NOV_PHASE_2 (the
  // homepage JSON text is just the title + CTA token) — heroText is empty
  // unless an admin sets one, and the paragraph renders only then. (The
  // old "Threading ideas" blanket text was the NOV_PHASE_1 hero copy.)
  const heroText = settings.heroText || "";
  const heroWords = (settings.heroTitle || "Les bracelets s'aventurent, en quête d'un précieux compagnon").split(" ");
  const heroFirst = heroWords[0] ?? "Les";
  const heroRest = heroWords.slice(1).join(" ") || "bracelets s'aventurent, en quête d'un précieux compagnon";
  const CAROUSEL_N = CAROUSEL_THEMES.length; // 15 slides (5 themes x 3)
  // The mobile carousel is a WINDOW (like the desktop carousel and like
  // hermes.com): 11 slides around the active index, the centre slide wide
  // (73vw, 3:4) and the side strips narrow slices. Tapping a side strip
  // GROWS it to the centre while the old centre shrinks to a strip (the
  // width transition does the move) — the user's video proves the
  // original's mobile carousel grows on tap; a scroll-snap list only
  // slides sideways at a constant width and never grows. No scrolling
  // here at all. Swipe left/right moves one theme (tap suppressed after
  // a swipe so it does not also navigate).
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const onCarouselTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
  };
  const onCarouselTouchEnd = (e: React.TouchEvent) => {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 350);
      goToSlide(activeIdx + (dx < 0 ? 1 : -1));
    }
  };
  // Desktop carousel navigation — no scrolling: the desktop carousel is a
  // fixed window (see below), so changing the theme re-renders it with the
  // new centre slide and the width transition does the move. Wraps 15→1
  // and 1→15, as on hermes.com. Used by the desktop slides + arrows and
  // by the mobile window + swipe.
  const goToSlide = (i: number) => {
    const idx = ((i % CAROUSEL_N) + CAROUSEL_N) % CAROUSEL_N;
    setThemeIdx(idx);
  };
  const themeDest = (t: string): View => {
    // FRANCE themes (2026-12-02, fr_fr homepage JSON id 403752,
    // DEC_PHASE_1): the grid products' stored `theme` values do not carry
    // these names, so the destinations are explicit — each one is the JSON
    // token's own category path (routing.ts maps cat+sub to the same
    // France URL).
    if (t === "Cadeaux Femme") return { t: "category", cat: "cadeaux", sub: "Pour femme" };
    if (t === "Bracelets Femme") return { t: "category", cat: "femme", sub: "Bracelets" };
    if (t === "Soie féminine") return { t: "category", cat: "femme", sub: "Carrés, châles et écharpes" };
    if (t === "Ceintures homme") return { t: "category", cat: "homme", sub: "Ceintures" };
    if (t === "Cadeaux Homme") return { t: "category", cat: "cadeaux", sub: "Pour homme" };
    const rep = products.find((p) => p.theme === t);
    return rep ? { t: "category", cat: rep.category } : { t: "home" };
  };
  const [vidPaused, setVidPaused] = useState(false);
  const [vidMuted, setVidMuted] = useState(true);
  // Homepage videos (DEC_PHASE_1, 2026-12-02): the hero Cottage 15 s film
  // and the Boots 6 s film — portrait MP4 + poster on phones, landscape on
  // desktop (the original serves 9:16 mobile / 16:9 desktop). MP4s live in
  // public/videos/ (Baladeur precedent); posters are the Hermes CDN stills.
  const heroIsMobile = typeof window !== "undefined" && window.matchMedia("(max-width: 640px)").matches;
  const heroFilmSrc = heroIsMobile ? "/videos/cottage-15s-mobile.mp4" : "/videos/cottage-15s-desktop.mp4";
  const heroFilmPoster = heroIsMobile ? cottage15ImgMobile : cottage15Img;
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroMuted, setHeroMuted] = useState(true);
  const boardFilmSrc = heroIsMobile ? "/videos/boots-06s-mobile.mp4" : "/videos/boots-06s-desktop.mp4";
  const boardFilmPoster = heroIsMobile ? boots06ImgMobile : boots06Img;
  // The Cottage film starts moving when scrolled into view and freezes when
  // out of view or paused — exactly the real behaviour.
  const vidRef = useRef<HTMLElement>(null);
  const [vidInView, setVidInView] = useState(false);
  useEffect(() => { const el = vidRef.current; if (!el) return; const ob = new IntersectionObserver((es) => setVidInView(!!es[0]?.isIntersecting), { threshold: 0.2 }); ob.observe(el); return () => ob.disconnect(); }, []);
  return (
    <div className="overflow-x-clip">
      {/* BOARD a) HERO — full-viewport, full-bleed video ("Les bracelets
          s'aventurent, en quête d'un précieux compagnon", DEC_PHASE_1,
          2026-12-02). On the original the video itself is a "Play the
          illustration video" button (click toggles play/pause) and ONLY the
          CTA navigates — to fashion jewelry. The title sits ~100px above
          the bottom, the CTA ~55px above it (measured live 2026-11-17,
          1919x998); Pause + sound controls sit bottom-right, ~25-30px above
          the bottom, sound closest to the right edge. */}
      <section className="relative overflow-x-clip" aria-label="Les bracelets s'aventurent, en quête d'un précieux compagnon">
        <div role="button" aria-label={heroPaused ? "Play the illustration video" : "Pause the illustration video"} aria-pressed={!heroPaused} tabIndex={0} className="cursor-pointer"
          onClick={() => setHeroPaused(!heroPaused)}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setHeroPaused(!heroPaused); } }}>
          {/* Mobile height is FULL-SCREEN (100svh, 100vh fallback), as on
              hermes.com: the user's phone screenshots (2026-11-12) show the
              original's mobile hero running to the bottom of the screen
              (text + DISCOVER near the bottom edge), while the old 70vh
              ended ~25vh early and showed the "Discover the world" board
              below — a visible size gap, and the shorter crop also made the
              image read warmer/brighter than the original's taller crop.
              100svh fills the visible screen (accounting for the mobile
              browser chrome); 100vh is the fallback for older browsers. */}
          <ProductVideo src={heroFilmSrc} poster={heroFilmPoster} playing={!heroPaused} muted={heroMuted} className="h-screen h-[100svh] w-full object-cover object-center sm:h-screen" />
        </div>
        {/* Vintage dark gradients, as on hermes.com (measured live
            2026-11-11 23:21): top darkening ~15–20% of the height,
            near-black at the very top (behind the header); bottom
            darkening ~20–22%, near-black at the very bottom (behind the
            title text). The bottom text div's own from-black/55 sits
            above the bottom overlay. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-[20%] bg-gradient-to-b from-black/90 to-transparent" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-black/90 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent pb-6 pt-6 text-white sm:pb-8 sm:pt-8">
          <div className="mx-auto max-w-[629px] px-[15px] text-center">
            <h1 className="font-serif-d text-[34px] italic leading-tight"><span>{heroFirst}</span> {heroRest}</h1>
            {heroText ? <p className="mx-auto mt-1 w-full max-w-[500px] break-words font-serif-d text-[16px] italic leading-[21px]">{heroText}</p> : null}
            <button aria-label="Découvrez la bijouterie fantaisie" className="font-mono-d mt-4 text-[11px] uppercase tracking-[1px] underline underline-offset-8 lg:mt-6" onClick={() => go({ t: "category", cat: "femme", sub: "Bijouterie fantaisie" })}>DÉCOUVREZ LA BIJOUTERIE FANTAISIE</button>
          </div>
        </div>
        <div className="absolute bottom-[10px] right-[10px] z-10 flex items-center gap-[5px]">
          <button aria-label={heroPaused ? "Play video" : "Pause video"} aria-pressed={heroPaused} className="flex h-9 w-9 items-center justify-center text-white" onClick={() => setHeroPaused(!heroPaused)}>
            {heroPaused
              ? <svg width="10" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5-13-7.5Z" /></svg>
              : <svg width="10" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" /><rect x="14" y="4" width="5" height="16" /></svg>}
          </button>
          <button aria-label={heroMuted ? "Enable sound" : "Mute"} aria-pressed={!heroMuted} className="flex h-9 w-9 items-center justify-center text-white" onClick={() => setHeroMuted(!heroMuted)}>
            {heroMuted
              ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none" /><path d="M16 9l6 6M22 9l-6 6" /></svg>
              : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>}
          </button>
        </div>
      </section>

      {/* BOARDS b)+c) DISCOVER CAROUSEL + PRODUCTS FOR THE THEME — one warm
          cream board, no divider between carousel and theme products */}
      <section className="group w-full" style={{ background: settings.bgColor || "#fcf7f1" }}>
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:pb-12 lg:pt-16">
        {/* Mobile heading — centred, two lines, as in the user's video */}
        <h2 className="font-serif-d text-center text-[34px] italic leading-snug lg:hidden">Découvrez l'univers <span className="block">Hermès</span></h2>
        {/* Desktop heading — top-left, as verified on hermes.com */}
        <div className="hidden lg:block">
          <div className="relative">
            <div className="mx-auto max-w-[629px] text-center">
              <h2 className="font-serif-d text-[34px] italic leading-snug">Découvrez l'univers Hermès</h2>
            </div>
            {/* Desktop carousel arrows, top-right. The original shows NO visible
                numeric counter here — only the segmented progress bar below the
                carousel (verified live 2026-11-15); mobile has only the
                progress line below the carousel. */}
            <div className="absolute right-0 top-1/2 flex -translate-y-1/2 items-center gap-3">
              <button type="button" aria-label="Previous theme" onClick={() => goToSlide(activeIdx - 1)} className="flex h-8 w-8 items-center justify-center text-xl leading-none text-black">‹</button>
              <button type="button" aria-label="Next theme" onClick={() => goToSlide(activeIdx + 1)} className="flex h-8 w-8 items-center justify-center text-xl leading-none text-black">›</button>
            </div>
          </div>
        </div>
        {/* DESKTOP carousel (lg+) — matches hermes.com desktop exactly
            (measured from the user's laptop screenshots of hermes.com):
            full-bleed; centre slide 60.8vw wide × 35vw tall (16:9 desktop
            editorial); side slides as 185px strips (same 16:9 image,
            centre-cropped), 2 visible per side (5 slices total — the
            128px strips the old code used showed 3 per side, 7 total);
            white label button only on the centre slide, 32px above its
            bottom. Clicking a strip (or an arrow) brings it to the centre
            with a smooth width transition and the previous centre becomes
            a strip. Starts with CADEAUX FEMME (index 0) in the centre. The window
            renders the 11 slides around the active index (circular), so
            wrapping 15→1 / 1→15 is seamless and no slide mounts/unmounts
            in view. Interaction (measured live on hermes.com 2026-11-20):
            hovering a side strip scales ONLY its photo to 1.05 (600ms
            ease-out; the strip frame does not move, the enlarged photo is
            cropped at the strip edges); the centre slide does NOT zoom on
            hover. One click on a side strip centres it only — no
            navigation; a second click on the centred slide (or its label)
            navigates to the theme page. Zoom is a plain :hover rule in
            theme.css (.carousel-slide) — Tailwind group-hover produced no
            visible zoom on this carousel in two live checks (2026-11-20)
            despite being verified in the DOM and built CSS. */}
        <div className="carousel-full-bleed mt-6 hidden overflow-hidden lg:mt-8 lg:block" role="tablist" aria-label="Discover themes">
          <div className="flex h-[35vw] justify-center gap-[3px]">
            {Array.from({ length: 11 }, (_, k) => k - 5).map((off) => {
              const logicalIdx = (((activeIdx + off) % CAROUSEL_THEMES.length) + CAROUSEL_THEMES.length) % CAROUSEL_THEMES.length;
              const t = CAROUSEL_THEMES[logicalIdx] ?? "Cadeaux Femme";
              const ed = CAROUSEL_EDITORIAL_DESKTOP[t];
              if (!ed) return null;
              const isActive = off === 0;
              return (
                <button key={logicalIdx} role="tab" aria-selected={isActive} aria-label={`Theme ${t}, ${(logicalIdx % 5) + 1} of 5`} onClick={() => { if (isActive) go(themeDest(t)); else goToSlide(logicalIdx); }}
                  className={`carousel-slide${isActive ? " carousel-slide-active" : ""} relative h-full shrink-0 overflow-hidden transition-[width] duration-500 ease-out`}
                  style={{ width: isActive ? "60.8vw" : 185 }}>
                  <img src={ed.img} alt={ed.alt} loading="lazy" className="h-full w-full object-cover" />
                  {isActive && (
                    <span className="font-mono-d absolute bottom-8 left-1/2 flex h-12 -translate-x-1/2 items-center whitespace-nowrap rounded-none bg-white px-8 text-xs font-medium uppercase text-black">{t}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        {/* MOBILE carousel — windowed (like desktop): the centre slide is
            wide (73vw, 3:4) and the side strips are narrow slices; tapping
            a side strip GROWS it to the centre while the old centre
            shrinks to a strip (width transition, exactly as on hermes.com
            — the user's video shows the side photo growing into the
            middle on tap). No scrolling: the width transition does the
            move. Swipe left/right moves one theme. The row height is the
            centre slide's height (73vw x 4/3 = 97.33vw) so it never jumps
            while the widths animate. Label only on the centre slide. */}
        <div className="-mx-4 mt-6 overflow-hidden lg:hidden" role="tablist" aria-label="Discover themes"
          onTouchStart={onCarouselTouchStart} onTouchEnd={onCarouselTouchEnd}>
          <div className="flex h-[97.33vw] justify-center gap-[3px]">
            {Array.from({ length: 11 }, (_, k) => k - 5).map((off) => {
              const logicalIdx = (((activeIdx + off) % CAROUSEL_THEMES.length) + CAROUSEL_THEMES.length) % CAROUSEL_THEMES.length;
              const t = CAROUSEL_THEMES[logicalIdx] ?? "Cadeaux Femme";
              const ed = CAROUSEL_EDITORIAL[t];
              if (!ed) return null;
              const isActive = off === 0;
              return (
                <button key={logicalIdx} role="tab" aria-selected={isActive} aria-label={`Theme ${t}, ${(logicalIdx % 5) + 1} of 5`}
                  onClick={() => { if (suppressClickRef.current) return; if (isActive) go(themeDest(t)); else goToSlide(logicalIdx); }}
                  className="relative h-full shrink-0 cursor-pointer overflow-hidden transition-[width] duration-500 ease-out"
                  style={{ width: isActive ? "73vw" : 64 }}>
                  <img src={ed.img} alt={ed.alt} loading="lazy" className="h-full w-full object-cover" />
                  {isActive && (
                    <span className="font-mono-d absolute bottom-4 left-1/2 flex h-12 -translate-x-1/2 items-center whitespace-nowrap rounded-none bg-white px-8 text-sm font-medium uppercase text-black">{t}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
        <div className="mx-auto mt-6 h-px w-[120px] bg-black/15 lg:mt-8" aria-hidden="true">
          <div className="h-full bg-black transition-transform duration-300" style={{ width: `${100 / CAROUSEL_THEMES.length}%`, transform: `translateX(${activeIdx * 100}%)` }} />
        </div>
        {/* No counter/arrows on mobile — the original's mobile carousel has only
            the progress line above (verified on hermes.com, phone). The 1/15
            counter + arrows are in the desktop heading above (hidden lg:block). */}
        {/* The original renders this heading sr-only (visually hidden,
            screen-reader only) — verified in hermes.com's rendered HTML:
            <h2 class="sr-only">Products for the theme Belts</h2>. The 4
            products below ARE visible on the original, so only the heading
            is hidden, not the products. */}
        <h2 className="sr-only">PRODUITS POUR LE THÈME {theme.toUpperCase()}</h2>
        <div key={theme} className="-mx-4 mt-6 grid grid-cols-2 gap-x-[2px] gap-y-8 sm:mx-0 lg:mt-8 lg:grid-cols-4 lg:gap-[2px]">
          {shown.map((p) => <ProductCard key={p.id} p={p} plainTile eyebrow={theme === "Beauty" ? BEAUTY_EYEBROWS[p.id] : undefined} onOpen={(id) => go({ t: "product", id })} onQuickBuy={isSneakerProduct(p) ? (prod) => addToCart(prod) : undefined} />)}
        </div>
      </div>
      </section>

      {/* BOARD d) VIDEO — Boots 6 s film, full-bleed board (France homepage,
          DEC_PHASE_1, verified 2026-12-02 via the fr_fr homepage content
          JSON, id 403752). Same board geometry as the old Cottage board
          (desktop FULL viewport height, 100vh; mobile 75vh) and the same
          overlay pattern: a dark gradient over the bottom ~53% (near-black
          at the bottom) and NO black block below the video. The original
          shows NO title here — only the CTA, centred ~60px above the video
          bottom. Controls are bare white glyphs (no white squares) at the
          video's bottom-right, ~25px above the bottom, sound closest to
          the right edge. The Chalet banner abuts directly below (no gap).
          CTA "Explorez nos collections" goes to women's shoes, the JSON
          token's own path. */}
      <section ref={vidRef} className="relative overflow-hidden bg-black" aria-label="Explorez nos collections — vidéo">
        <div className="relative overflow-hidden">
        <ProductVideo src={boardFilmSrc} poster={boardFilmPoster} playing={!vidPaused && vidInView} muted={vidMuted} className="h-[75vh] w-full object-cover lg:h-screen" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[53%] bg-gradient-to-t from-black via-black/60 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-[58px] z-10 px-4 text-center text-white">
          <button aria-label="Explorez nos collections" className="font-mono-d pointer-events-auto text-xs font-medium uppercase tracking-normal underline underline-offset-8" onClick={() => go({ t: "category", cat: "femme", sub: "Chaussures" })}>Explorez nos collections</button>
        </div>
        <div className="absolute bottom-[10px] right-[10px] z-10 flex items-center gap-[5px]">
          <button aria-label={vidPaused ? "Play video" : "Pause video"} aria-pressed={vidPaused} className="flex h-9 w-9 items-center justify-center text-white" onClick={() => setVidPaused(!vidPaused)}>
            {vidPaused
              ? <svg width="10" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5-13-7.5Z" /></svg>
              : <svg width="10" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" /><rect x="14" y="4" width="5" height="16" /></svg>}
          </button>
          <button aria-label={vidMuted ? "Enable sound" : "Mute"} aria-pressed={!vidMuted} className="flex h-9 w-9 items-center justify-center text-white" onClick={() => setVidMuted(!vidMuted)}>
            {vidMuted
              ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none" /><path d="M16 9l6 6M22 9l-6 6" /></svg>
              : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>}
          </button>
        </div>
        </div>
      </section>

      {/* Chalet static banner — France homepage (block_full_hero_media,
          DEC_PHASE_1, verified 2026-12-02 via the fr_fr homepage content
          JSON, id 403752): below the Boots video board, above the service
          strip. A red leather bag and enamel bracelets on snow-dusted
          mossy mounds in a pine forest. The original shows NO description
          text here — image + CTA only. CTA "Découvrez la petite
          maroquinerie" goes to the wallets category
          (petite-maroquinerie/portefeuilles), the JSON token's own path. */}
      <section className="relative mb-12 cursor-pointer overflow-hidden lg:mb-16" onClick={() => go({ t: "category", cat: "maroquinerie", sub: "Portefeuilles" })} aria-label="Découvrez la petite maroquinerie">
        <div className="relative aspect-[9/16] overflow-hidden sm:aspect-auto">
          <picture>
            <source media="(max-width: 640px)" srcSet={chaletImgMobile} />
            <img src={chaletImg} alt="Red leather bag and enamel bracelets on snow-dusted mossy mounds in a pine forest" className="block w-full" />
          </picture>
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[38%] bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 pb-6 pt-6 text-center text-white sm:pb-8 sm:pt-8">
            <button aria-label="Découvrez la petite maroquinerie" className="font-mono-d mt-4 text-xs font-medium uppercase tracking-normal underline underline-offset-8 lg:mt-6" onClick={() => go({ t: "category", cat: "maroquinerie", sub: "Portefeuilles" })}>Découvrez la petite maroquinerie</button>
          </div>
        </div>
      </section>
    </div>
  );
}

// Colour-name → filter family, as on hermes.com where the COLOR facet groups
// specific colourways into families (Black, Beige/Natural, Blue …).
function colorFamily(name: string): string {
  const n = name.toLowerCase();
  if (/multi|colorblock|tricolore/.test(n)) return "Multicolore";
  if (/noir|black/.test(n)) return "Noir";
  if (/blanc|white|céramique|ceramique|craie|neige/.test(n)) return "Blanc";
  if (/vert|green|loden|sauge|jade|céladon|celadon|menthe|olive/.test(n)) return "Vert";
  if (/bleu|blue|marine|indigo|saphire|saphir|céleste|celeste|hydra|atoll|jean/.test(n)) return "Bleu";
  if (/gris|grey|gray|graphite|ardoise|acier|étoupe|etoupe/.test(n)) return "Gris";
  if (/rouge|red|vermillon|lie de vin|amarante|bourgogne|corail/.test(n)) return "Rouge";
  if (/rose|pink|pivoine|sakura|fuchsia/.test(n)) return "Rose";
  if (/orange|boîte|boite/.test(n)) return "Orange";
  if (/jaune|yellow|souffre|lime|curry/.test(n)) return "Jaune";
  if (/violet|mauve|prune|cassis|lilas|purple/.test(n)) return "Violet";
  if (/marron|brown|chocolat|ébène|ebene|noisette|havane|cognac|moka/.test(n)) return "Marron";
  if (/beige|natural|naturel|gold|caramel|fauve|alezan|alézan|biscuit|chai|sable|paille|argile|kraft|miel|bois|doré|dore/.test(n)) return "Beige/Naturel";
  return "Autres";
}

// ---- Filter-facet derivations (verified from hermes.com's served facet
// JSONs for women's belts + men's shoes, 2026-11-10; counts are always OUR
// catalogue's, never the original's) ----
// Belt width in mm — the France rows' modelSize is mostly empty, so the
// width is resolved from the composite refCode (U_BELT_{mm}…, tolerant
// of _ARGENT/_FEMME suffixes), the name ("… 24 mm" / "Ceinture Kelly
// 18, …"). Validated 2026-11-24 against the original's live Ceintures
// facet counts (Extra fin 71 vs 73, Fin 142 vs 145, Large 60 vs 60,
// Extra large 3 vs 3; the 2 unresolvable rows are buckle accessories
// with no width in their data).
function beltWidthMm(p: { name: string; modelSize?: string; refCode?: string }): number | null {
  const m0 = parseInt((p.modelSize || "").trim(), 10);
  if (!Number.isNaN(m0)) return m0;
  const m1 = /^U_BELT_(\d+)/.exec(p.refCode ?? "");
  if (m1) return parseInt(m1[1], 10);
  const m2 = /(\d+)\s*mm/.exec(p.name);
  if (m2) return parseInt(m2[1], 10);
  const m3 = /^Ceinture .*? (\d+),/.exec(p.name);
  if (m3) return parseInt(m3[1], 10);
  return null;
}
// Belt Width buckets — France facet values (live read 2026-11-24):
// Extra fin <=15 mm, Fin 16-24 mm, Large 25-40 mm, Extra large >40 mm.
function beltWidthBucket(p: { name: string; modelSize?: string; refCode?: string }): string {
  const m = beltWidthMm(p);
  if (m === null) return "";
  if (m <= 15) return "Extra fin";
  if (m <= 24) return "Fin";
  if (m <= 40) return "Large";
  return "Extra large";
}
// A belt kit is a buckle + a strap sold together ("buckle & ... strap") —
// the original's Customizable / Personalize: Yes products.
function isBeltKit(p: { name: string; refCode?: string }): boolean { return /^(U_BELT|SANGLE)/.test(p.refCode ?? "") || /buckle &|& cuir de ceinture/i.test(p.name); }
// A product is buyable when its page shows ADD TO CART on hermes.com.
// "Available soon" tiles show ADD TO CART on their product pages (verified
// in the live extraction), so they are buyable here too — the tile shows
// no on-photo badge (the status is screen-reader-only on desktop, a
// small-caps line below the photo on mobile) and the product page buy box
// shows no status label either.
function isBuyableStatus(s: string): boolean { return s === "available" || s === "available_soon"; }
// Configurable ("Customizable") products show PERSONALIZE on hermes.com
// instead of ADD TO CART — the buyer chooses colours/finishes first.
// The store has no configurator yet, so the button opens an honest notice
// (ProductPage, configOpen); configUrl preserves the original config page.
function isConfigProduct(p: { configUrl?: string }): boolean { return !!p.configUrl; }
// Belts Universe — France facet values (live read 2026-11-24): kit belts
// by their width ("Ceintures à composer 13/24/32 mm"), complete belts
// under "Ceintures", straps alone under "Bandes seules". Kit widths
// other than 13/24/32mm have no Universe option on the original; those
// rows simply carry no Universe value, as on hermes.com.
function beltUniverse(p: { name: string; modelSize?: string; refCode?: string }): string {
  if ((p.refCode ?? "").startsWith("SANGLE")) return "Bandes seules";
  if (p.name.startsWith("Cuir de ceinture")) return "Bandes seules";
  if (!isBeltKit(p)) return "Ceintures";
  const m = beltWidthMm(p);
  if (m === 13 || m === 24 || m === 32) return `Ceintures à composer ${m} mm`;
  return "";
}
// Belts Category — France facet values (live read 2026-11-24). The
// original's categories overlap (a reversible kit counts under both
// "Ceintures à composer" and "Ceintures réversibles"); the clone's
// facet model is single-value, so each row takes its primary type:
// kits, then straps, then the name's type, else plain leather.
// Validated 2026-11-24 (composer 154 vs 154, en cuir 66 vs 63,
// cuirs seuls 55 vs 53, réversibles 2 vs 6, textiles 1 vs 3).
function beltCategory(p: { name: string; material?: string; refCode?: string; configUrl?: string }): string {
  if (isBeltKit(p)) return "Ceintures à composer";
  const n = p.name;
  if (n.startsWith("Cuir de ceinture")) return "Cuirs seuls";
  const low = n.toLowerCase();
  if (low.includes("réversible")) return "Ceintures réversibles";
  if (low.includes("taille unique")) return "Ceintures taille unique";
  if (low.includes("textile") || (p.material || "").toLowerCase().includes("textile")) return "Ceintures textiles";
  if (p.configUrl) return "Produits personnalisables";
  if (low.startsWith("boucle de ceinture")) return "Accessoires de ceinture";
  return "Ceintures en cuir";
}
// Men's-shoes type from the product name (the original's Category facet for
// men's shoes is the shoe type, not our flat "Shoes" subcategory).
function shoeType(p: { name: string }): string {
  const n = p.name.toLowerCase();
  if (/sneaker/.test(n)) return "Sneakers";
  if (/sandal/.test(n)) return "Sandals";
  if (/espadrille/.test(n)) return "Espadrilles";
  if (/boot/.test(n)) return "Ankle boots";
  if (/derby/.test(n)) return "Derbies";
  if (/oxford/.test(n)) return "Oxford shoes";
  if (/loafer/.test(n)) return "Loafers";
  if (/mule/.test(n)) return "Mules";
  return "Shoes";
}
// Men's-shoes Universe — the coarser grouping of the same types.
function shoeUniverse(p: { name: string }): string {
  const t = shoeType(p);
  if (t === "Loafers" || t === "Mules") return "Loafers and mules";
  if (t === "Derbies" || t === "Oxford shoes") return "Derbies and oxford shoes";
  if (t === "Ankle boots") return "Boots and ankle boots";
  return t;
}
// Metallic finish families — the original's France facet groups
// finishes into Argenté / Doré jaune / Doré rose / Noir.
function finishFamily(f: string): string {
  const v = (f || "").toLowerCase();
  if (/argent|palladium|silver/.test(v)) return "Argenté";
  if (/gold plated|^gold$|yellow gold/.test(v)) return "Doré jaune";
  if (/rose/.test(v)) return "Doré rose";
  if (/black|noir/.test(v)) return "Noir";
  return f;
}
// Men's-shoes material families — the original's Material facet options.
function materialFamily(m: string): string {
  const v = (m || "").toLowerCase();
  if (/shearling/.test(v)) return "Shearling";
  if (/alligator|crocodile|python|ostrich|lizard|precious/.test(v)) return "Precious leather";
  if (/suede/.test(v)) return "Suede leather";
  if (/textile|canvas|fabric|twill|mesh/.test(v)) return "Textile";
  if (/grain|textured|emboss/.test(v)) return "Textured leather";
  return "Smooth leather";
}
// Colour-facet image tiles — the original's Color facet uses MAIN_COLOR_*
// image tiles (verified HTTP 200, 2026-11-10), not flat hex circles.
function colorMainUrl(family: string): string | null {
  const map: Record<string, string> = {
    "Black": "MAIN_COLOR_NOIR", "Beige/Natural": "MAIN_COLOR_BEIGE", "Red": "MAIN_COLOR_ROUGE",
    "Brown": "MAIN_COLOR_MARRON", "Grey": "MAIN_COLOR_GRIS", "Pink": "MAIN_COLOR_ROSE",
    "Purple": "MAIN_COLOR_VIOLET", "White": "MAIN_COLOR_BLANC", "Blue": "MAIN_COLOR_BLEU",
    "Orange": "MAIN_COLOR_ORANGE", "Green": "MAIN_COLOR_VERT", "Yellow": "MAIN_COLOR_JAUNE",
  };
  const code = map[family];
  if (!code) return null;
  return `https://assets.hermes.com/is/image/hermesproduct/${code}?wid=100&hei=100&fit=fit`;
}

// "Product theme" carousel cards shown below every category grid, as on
// hermes.com (15 themed link cards).
const THEME_CARDS: { label: string; view: View }[] = [
  { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" } },
  { label: "Jewelry", view: { t: "category", cat: "jewelry" } },
  { label: "Fine jewelry", view: { t: "category", cat: "jewelry" } },
  { label: "Women's scarves", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" } },
  { label: "Ex-libris", view: { t: "category", cat: "home" } },
  { label: "Women's beauty", view: { t: "category", cat: "fragrances", sub: "Make-up" } },
  { label: "Women's sneakers", view: { t: "category", cat: "women", sub: "Sneakers" } },
  { label: "Women's accessories", view: { t: "category", cat: "women" } },
  { label: "Women's ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-Wear" } },
  { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" } },
  { label: "Women's shoes", view: { t: "category", cat: "women", sub: "Shoes" } },
  { label: "Women's sandals", view: { t: "category", cat: "women", sub: "Sandals" } },
  { label: "Pompons", view: { t: "category", cat: "home" } },
  { label: "Women's watches", view: { t: "category", cat: "watches" } },
  { label: "Women's belts", view: { t: "category", cat: "women", sub: "Belts" } },
];
// "Product theme" carousel — per-page themes, verified from hermes.com's
// served category HTML (2026-11-10). The original shows 5 page-dependent
// related categories x 3 repeats = 15 slides, each an EDITORIAL image
// (hermesedito) with the overlay title bottom-right — NO heading, NO
// counter, NO arrows, swipe-only. All 20 image URLs verified HTTP 200.
// Only the two pages with verified data are mapped; other pages keep the
// existing fixed 15-card list until their own data is fetched.
const ED = (name: string) => `https://assets.hermes.com/is/image/hermesedito/${encodeURIComponent(name)}?fit=wrap%2C0&wid=767&resMode=sharp2&op_usm=1%2C1%2C6%2C0`;
type ThemeSlide = { label: string; imgMo: string; imgDesktop: string; view: View };
const THEME_CAROUSEL_DATA: Record<string, ThemeSlide[]> = {
  belts: [
    { label: "Shoes", imgMo: ED("U_BELT_FEMME_LV2_P1_MO"), imgDesktop: ED("U_BELT_FEMME_LV2_P1_DESKTOP"), view: { t: "category", cat: "women", sub: "Shoes" } },
    { label: "Scarves, shawls and stoles", imgMo: ED("U_BELT_FEMME_LV2_P2_MO"), imgDesktop: ED("U_BELT_FEMME_LV2_P2_DESKTOP"), view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" } },
    { label: "Fashion jewelry", imgMo: ED("U_BELT_FEMME_LV2_P3_MO"), imgDesktop: ED("U_BELT_FEMME_LV2_P3_DESKTOP"), view: { t: "category", cat: "fashion-jewelry" } },
    { label: "Ready-to-wear", imgMo: ED("U_BELT_FEMME_LV2_P4_MO"), imgDesktop: ED("U_BELT_FEMME_LV2_P4_DESKTOP"), view: { t: "category", cat: "women", sub: "Ready-to-Wear" } },
    { label: "Small leather goods", imgMo: ED("U_BELT_FEMME_LV2_P5_MO"), imgDesktop: ED("U_BELT_FEMME_LV2_P5_DESKTOP"), view: { t: "category", cat: "leather", sub: "Small leather goods" } },
  ],
  menshoes: [
    { label: "Jewelry", imgMo: ED("HSHOES-bij-homme-3_4 P1-1"), imgDesktop: ED("HSHOES-bij-homme-16_9_P1new"), view: { t: "category", cat: "jewelry" } },
    { label: "Scarves", imgMo: ED("HSHOES-soie homme 34 P2-1"), imgDesktop: ED("HSHOES-soie homme 169 P2-1"), view: { t: "category", cat: "men", sub: "Scarves, shawls and stoles" } },
    { label: "Ready-to-wear", imgMo: ED("HSHOES-Pap homme 34 P3-1"), imgDesktop: ED("HSHOES-Pap homme 169 P3-1"), view: { t: "category", cat: "men", sub: "Ready-to-Wear" } },
    { label: "Timepieces", imgMo: ED("HSHOES-horlo-homme-3_4_P4-1"), imgDesktop: ED("HSHOES-horlo-homme-16_9_P4-1"), view: { t: "category", cat: "watches" } },
    { label: "Hats and gloves", imgMo: ED("HSHOES-gants chapeaux homme 34 P5-1"), imgDesktop: ED("HSHOES-gants chapeaux homme 169 P5-1"), view: { t: "category", cat: "men", sub: "Hats and gloves" } },
  ],
  fallwinter: [
    // Fall-Winter 2026 Collection page carousel — 5 themes verified live on
    // hermes.com 2026-11-11 (browser tasks 1f7267c5 + 6fc222ae). Editorial
    // image IDs come from the user's own Chrome DevTools Inspect (<source>
    // elements inside each slide's <picture>); every URL verified HTTP 200
    // at wid=3840 and wid=1920. Desktop uses wid=3840; mobile reuses the
    // SAME image ID at wid=1920 — no mobile-only IDs were ever published
    // for these slides, so none are invented.
    { label: "SMALL LEATHER GOODS", imgMo: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P1_DESKTOP-1?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", imgDesktop: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P1_DESKTOP-1?fit=wrap%2C0&wid=3840&resMode=sharp2&op_usm=1%2C1%2C6%2C0", view: { t: "category", cat: "leather", sub: "Small leather goods" } },
    { label: "BELTS", imgMo: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P2_DESKTOP-1?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", imgDesktop: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P2_DESKTOP-1?fit=wrap%2C0&wid=3840&resMode=sharp2&op_usm=1%2C1%2C6%2C0", view: { t: "category", cat: "women", sub: "Belts" } },
    { label: "LOAFERS AND MULES", imgMo: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P3_DESKTOP-1?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", imgDesktop: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P3_DESKTOP-1?fit=wrap%2C0&wid=3840&resMode=sharp2&op_usm=1%2C1%2C6%2C0", view: { t: "category", cat: "women", sub: "Loafers and mules" } },
    { label: "FASHION JEWELRY", imgMo: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P4_DESKTOP-1?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", imgDesktop: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P4_DESKTOP-1?fit=wrap%2C0&wid=3840&resMode=sharp2&op_usm=1%2C1%2C6%2C0", view: { t: "category", cat: "fashion-jewelry" } },
    { label: "HATS AND GLOVES", imgMo: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P5_DESKTOP-1?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", imgDesktop: "https://assets.hermes.com/is/image/hermesedito/PAP_F_LV2_P5_DESKTOP-1?fit=wrap%2C0&wid=3840&resMode=sharp2&op_usm=1%2C1%2C6%2C0", view: { t: "category", cat: "women", sub: "Hats and gloves" } },
  ],
};
const MOSAIC_ASPECTS = ["aspect-[3/4]", "aspect-square", "aspect-[4/5]", "aspect-[4/3]", "aspect-[3/4]", "aspect-[5/6]", "aspect-square"];

type FGroup = "category" | "line" | "material" | "modelSize" | "finish" | "size" | "color" | "width" | "personalize" | "universe";
type FSection = { key: string; title: string; kind: "checks" | "color" | "size" | "price" | "sort"; group?: FGroup; options: { value: string; count: number; hex?: string }[] };

// French display labels for the catalogue's English facet values
// (subcategory / material / metallicFinish / line) — display only, the
// stored values and filter matching stay unchanged.
const FR_FACET_LABELS: Record<string, string> = {
  "Shoes": "Chaussures", "Belts": "Ceintures", "Tableware": "Art de la table",
  "Small leather goods": "Petite maroquinerie", "Decor": "Décoration",
  "Scarves, shawls and stoles": "Écharpes, châles et étoles", "Bracelets": "Bracelets",
  "Ties": "Cravates", "Perfumes": "Parfums", "Coats and jackets": "Manteaux et vestes",
  "Rings": "Bagues", "Knitwear and twillaines": "Mailles et twillaines",
  "Furniture": "Mobilier", "Bags and clutches": "Sacs et pochettes",
  "Hats and gloves": "Chapeaux et gants", "Earrings": "Boucles d’oreilles",
  "Ready-to-Wear": "Prêt-à-porter", "Fashion jewelry": "Bijouterie fantaisie",
  "Make-up": "Maquillage", "Textiles": "Textiles", "Pants and shorts": "Pantalons et shorts",
  "Blankets and throws": "Couvertures et plaids", "Dresses and skirts": "Robes et jupes",
  "Tack": "Sellerie", "Rider clothing": "Vêtements du cavalier",
  "T-shirts and sweatshirts": "T-shirts et sweat-shirts", "Watches": "Montres",
  "Tops and shirts": "Tops et chemises", "Pendants": "Pendentifs", "Necklaces": "Colliers",
  "Beachwear": "Bain", "Straps": "Bracelets de montre", "Hair accessories": "Accessoires cheveux",
  "For pets": "Pour les animaux", "Luggage and bags": "Bagages et sacs",
  "For men": "Pour homme", "Key rings": "Porte-clés", "For children": "Pour enfant",
  "For women": "Pour femme", "Leather": "Cuir",
  "Palladium plated": "Palladié", "Palladium-plated": "Palladié",
  "Stainless steel": "Acier inoxydable", "Yellow gold plated": "Plaqué or jaune",
  "Steel": "Acier", "Brushed palladium": "Palladium brossé", "White gold": "Or blanc",
  "Gold plated": "Plaqué or", "Brushed black PVD-plated": "PVD noir brossé",
  "Shiny black PVD-plated": "PVD noir brillant", "Rose gold plated": "Plaqué or rose",
  "Brushed yellow gold plated": "Plaqué or jaune brossé", "Gold-plated steel": "Acier plaqué or",
  "Fall-Winter 2026": "Automne-Hiver 2026", "Spring-Summer 2026": "Printemps-Été 2026",
  "Spring-Summer 2027": "Printemps-Été 2027", "Gold jewelry": "Bijoux en or",
  "Silver jewelry": "Bijoux en argent",
};
const FR_MATERIAL_WORDS: [RegExp, string][] = [
  [/\brose gold\b/gi, "or rose"], [/\bwhite gold\b/gi, "or blanc"], [/\byellow gold\b/gi, "or jaune"],
  [/\bsterling silver\b/gi, "argent massif"], [/\bstainless steel\b/gi, "acier inoxydable"],
  [/\bcalfskin\b/gi, "veau"], [/\bgoatskin\b/gi, "chèvre"], [/\bbullskin\b/gi, "taurillon"],
  [/\bsilk\b/gi, "soie"], [/\bcashmere\b/gi, "cachemire"], [/\bcotton\b/gi, "coton"],
  [/\bwool\b/gi, "laine"], [/\bmetal\b/gi, "métal"], [/\bleather\b/gi, "cuir"],
  [/\bsuede\b/gi, "velours"], [/\benamel\b/gi, "émail"], [/\bgold\b/gi, "or"],
  [/\bsilver\b/gi, "argent"], [/\bsteel\b/gi, "acier"], [/\bporcelain\b/gi, "porcelaine"],
  [/\bcanvas\b/gi, "toile"], [/\bhorn\b/gi, "corne"], [/\bbraided\b/gi, "tressé"],
  [/\blacquered\b/gi, "laqué"], [/\bprinted\b/gi, "imprimé"], [/\bterry cloth\b/gi, "éponge"],
  [/\bfibers\b/gi, "fibres"], [/\bother\b/gi, "autres"], [/\bglitter\b/gi, "pailleté"],
  [/\bstriped\b/gi, "rayé"], [/\bstitched\b/gi, "cousu"], [/\bhand-woven\b/gi, "tissé main"],
  [/\band\b/gi, "et"],
];
function frFacetLabel(v: string): string {
  if (FR_FACET_LABELS[v]) return FR_FACET_LABELS[v];
  let out = v;
  for (const [re, fr] of FR_MATERIAL_WORDS) out = out.replace(re, fr);
  return out.charAt(0).toUpperCase() + out.slice(1);
}

const EMPTY_SEL: Record<FGroup, string[]> = { category: [], line: [], material: [], modelSize: [], finish: [], size: [], color: [], width: [], personalize: [], universe: [] };

// Fall-Winter theme carousel — the original's category-page carousel for
// this page (verified live 2026-11-11): 5 themes x 3 repeats = 15 slides,
// NO arrows, NO auto-advance. Desktop: wide 16:9 centre slide (60.8vw,
// 35vw tall) with 128px side strips, 2 visible per side; the white label
// button sits ON the centre slide near its bottom and links to the theme's
// category; clicking a side strip brings it to the centre. Mobile:
// portrait 3:4 swipeable slides, label button 16px above the slide bottom.
// Progress line below: thin light-grey track with a ~1/5 black segment
// that moves per theme. Mirrors the homepage Discover carousel geometry.
function FallWinterThemeCarousel({ go, themes: themesProp }: { go: (v: View, opts?: { restore?: boolean }) => void; themes?: ThemeSlide[] }) {
  // themes defaults to the Fall-Winter editorial slides; the SLG parent +
  // sub-pages pass their own 5 product-photo slides (2026-11-15 — no
  // verified hermesedito URLs exist for the SLG carousel yet, so the
  // slides use real original product photos; see CategoryView slgThemes).
  const themes = themesProp ?? THEME_CAROUSEL_DATA.fallwinter ?? [];
  const slides = [...themes, ...themes, ...themes];
  const [activeIdx, setActiveIdx] = useState(0);
  const themeIdx = themes.length ? activeIdx % themes.length : 0;
  const goTo = (i: number) => setActiveIdx(slides.length ? ((i % slides.length) + slides.length) % slides.length : 0);
  // The mobile carousel is a WINDOW (like the desktop carousel and like
  // hermes.com): the centre slide is wide (73vw, 3:4) and the side strips
  // are narrow slices; tapping a side strip GROWS it to the centre while
  // the old centre shrinks to a strip (width transition). No scrolling.
  // Swipe left/right moves one theme (tap suppressed after a swipe).
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const suppressClickRef = useRef(false);
  const onCarouselTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    touchRef.current = { x: t.clientX, y: t.clientY };
  };
  const onCarouselTouchEnd = (e: React.TouchEvent) => {
    const start = touchRef.current;
    touchRef.current = null;
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      suppressClickRef.current = true;
      window.setTimeout(() => { suppressClickRef.current = false; }, 350);
      goTo(activeIdx + (dx < 0 ? 1 : -1));
    }
  };
  if (slides.length === 0) return null;
  return (
    <div>
      {/* DESKTOP (lg+) — centre slide + side strips, as on hermes.com */}
      <div className="carousel-full-bleed mt-6 hidden overflow-hidden lg:mt-8 lg:block" role="tablist" aria-label="Product theme carousel">
        <div className="flex h-[35vw] justify-center gap-[3px]">
          {Array.from({ length: 11 }, (_, k) => k - 5).map((off) => {
            const logicalIdx = (((activeIdx + off) % slides.length) + slides.length) % slides.length;
            const slide = slides[logicalIdx];
            if (!slide) return null;
            const isActive = off === 0;
            const n = (logicalIdx % themes.length) + 1;
            return (
              <div key={logicalIdx} role="tab" aria-selected={isActive} aria-label={`Visible Category ${slide.label}, ${n} of ${themes.length}`} tabIndex={0}
                onClick={() => { if (isActive) go(slide.view); else goTo(logicalIdx); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !isActive) goTo(logicalIdx); }}
                className={`carousel-slide${isActive ? " carousel-slide-active" : ""} relative h-full shrink-0 cursor-pointer overflow-hidden transition-[width] duration-500 ease-out`}
                style={{ width: isActive ? "60.8vw" : 128 }}>
                <img src={slide.imgDesktop} alt={slide.label} loading="lazy" className="h-full w-full object-cover" />
                {isActive && (
                  <button aria-label={`Go to ${slide.label}`} className="font-mono-d absolute bottom-8 left-1/2 flex h-12 -translate-x-1/2 items-center whitespace-nowrap rounded-none bg-white px-8 text-xs font-medium uppercase text-black" onClick={(e) => { e.stopPropagation(); go(slide.view); }}>{slide.label}</button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {/* MOBILE — windowed (like desktop): centre slide wide (73vw, 3:4),
          side strips narrow; tapping a side strip GROWS it to the centre
          (width transition, as on hermes.com). No scrolling. */}
      <div className="-mx-4 mt-6 overflow-hidden lg:hidden" role="tablist" aria-label="Product theme carousel"
        onTouchStart={onCarouselTouchStart} onTouchEnd={onCarouselTouchEnd}>
        <div className="flex h-[97.33vw] justify-center gap-[3px]">
          {Array.from({ length: 11 }, (_, k) => k - 5).map((off) => {
            const logicalIdx = (((activeIdx + off) % slides.length) + slides.length) % slides.length;
            const slide = slides[logicalIdx];
            if (!slide) return null;
            const isActive = off === 0;
            const n = (logicalIdx % themes.length) + 1;
            return (
              <div key={logicalIdx} role="tab" aria-selected={isActive} aria-label={`Visible Category ${slide.label}, ${n} of ${themes.length}`} tabIndex={0}
                onClick={() => { if (suppressClickRef.current) return; if (isActive) go(slide.view); else goTo(logicalIdx); }}
                onKeyDown={(e) => { if (e.key === "Enter" && !isActive) goTo(logicalIdx); }}
                className="relative h-full shrink-0 cursor-pointer overflow-hidden transition-[width] duration-500 ease-out"
                style={{ width: isActive ? "73vw" : 64 }}>
                <img src={slide.imgMo} alt={slide.label} loading="lazy" className="h-full w-full object-cover" />
                {isActive && (
                  <button aria-label={`Go to ${slide.label}`} className="font-mono-d absolute bottom-4 left-1/2 flex h-12 -translate-x-1/2 items-center whitespace-nowrap rounded-none bg-white px-8 text-sm font-medium uppercase text-black" onClick={(e) => { e.stopPropagation(); go(slide.view); }}>{slide.label}</button>
                )}
              </div>
            );
          })}
        </div>
      </div>
      {/* Progress line — thin light-grey track, ~1/5 black segment per theme */}
      <div className="mx-auto mt-6 h-px w-[120px] bg-black/15 lg:mt-8" aria-hidden="true">
        <div className="h-full bg-black transition-transform duration-300" style={{ width: `${100 / themes.length}%`, transform: `translateX(${themeIdx * 100}%)` }} />
      </div>
    </div>
  );
}

function CategoryView({ products, cat, sub, go, addToCart, pinTop, stickyTop, initialVisible, onVisibleChange }: { products: Product[]; cat: string; sub?: string; go: (v: View, opts?: { restore?: boolean }) => void; addToCart: (p: Product) => void; pinTop: number; stickyTop: number; initialVisible?: number; onVisibleChange?: (n: number) => void }) {
  const nav = NAV[cat];
  const label = catLabel(cat);
  const base = useMemo(() => {
    if (!sub) {
      // France parents (A1 page-field-map.json): each parent page lists
      // exactly the rows carrying its parent position field.
      if (cat === "femme") return products.filter(frHas("frFemmeParentPos"));
      if (cat === "homme") return products.filter(frHas("frHommeParentPos"));
      if (cat === "maroquinerie") return products.filter(frHas("frMaroquinerieParentPos"));
      if (cat === "bijouterie") return products.filter(frHas("frBijouterieParentPos"));
      if (cat === "montres") return products.filter(frHas("frMontresParentPos"));
      if (cat === "parfums-et-maquillage") return products.filter(frHas("frParfumsMaquillageParentPos"));
      if (cat === "maison-art-de-vivre") return products.filter(frHas("frMaisonParentPos"));
      if (cat === "equitation") return products.filter(frHas("frEquitationParentPos"));
      if (cat === "cadeaux") return products.filter(frHas("frCadeauxParentPos"));
      return [];
    }
    const low = sub.toLowerCase();
    // France syn map: one entry per buildable page, keyed
    // `${cat}|${sub.toLowerCase()}`. Predicates are FIELD-ONLY — a syn
    // never category-gates (the SYN CATEGORY-GATE TRAP: rows span
    // categories). The Collections pages (Kelly, Chaînes d'ancre,
    // L'Equestre, Les Fétiches, Moments précieux), Hermessence and
    // Parfums now use real extracted position fields (2026-11-21,
    // Bijouterie + Parfums build) — no Stage B approximation remains
    // for them.
    const syn: Record<string, (p: Product) => boolean> = {
    "femme|chaussures": frAny("frFemmeSandalesPos", "frFemmeSneakersPos", "frFemmeBottesEtBottinesPos", "frFemmeEscarpinsPos", "frFemmeMocassinsEtMulesPos", "frFemmeBallerinesPos"),
    "femme|collection automne-hiver 2026": frHas("frFemmeCollAHPos"),
    "femme|collection printemps-été 2027": frHas("frFemmeCollPEPos"),
    "femme|manteaux et vestes": frHas("frFemmeManteauxEtVestesPos"),
    "femme|cuir": frHas("frFemmeCuirPos"),
    "femme|robes et jupes": frHas("frFemmeRobesEtJupesPos"),
    "femme|hauts et chemises": frHas("frFemmeHautsEtChemisesPos"),
    "femme|pantalons et shorts": frHas("frFemmePantalonsEtShortsPos"),
    "femme|mailles et twillaines": frHas("frFemmeMaillesEtTwillainesPos"),
    "femme|t-shirts et sweat-shirts": frHas("frFemmeTshirtsPos"),
    "femme|bain": frHas("frFemmeBainPos"),
    "femme|sandales": frHas("frFemmeSandalesPos"),
    "femme|sneakers": frHas("frFemmeSneakersPos"),
    "femme|bottes et bottines": frHas("frFemmeBottesEtBottinesPos"),
    "femme|escarpins": frHas("frFemmeEscarpinsPos"),
    "femme|mocassins et mules": frHas("frFemmeMocassinsEtMulesPos"),
    "femme|ballerines": frHas("frFemmeBallerinesPos"),
    "femme|carrés et accessoires de soie": frHas("frFemmeCarresEtAccessoiresDeSoiePos"),
    "femme|châles et écharpes en cachemire": frHas("frFemmeChalesEtEcharpesEnCachemirePos"),
    "femme|twillys et autres petits formats": frHas("frFemmeTwillysEtAutresPetitsFormatsPos"),
    "femme|carrés, châles et écharpes": frAny("frFemmeCarresEtAccessoiresDeSoiePos", "frFemmeChalesEtEcharpesEnCachemirePos", "frFemmeTwillysEtAutresPetitsFormatsPos"),
    "femme|bracelets": frHas("frFemmeBraceletsPos"),
    "femme|colliers et pendentifs": frHas("frFemmeColliersEtPendentifsPos"),
    "femme|boucles d'oreilles": frHas("frFemmeBouclesDOreillesPos"),
    "femme|bagues": frHas("frFemmeBaguesPos"),
    "femme|bijouterie fantaisie": frAny("frFemmeBraceletsPos", "frFemmeColliersEtPendentifsPos", "frFemmeBouclesDOreillesPos", "frFemmeBaguesPos"),
    "femme|ceintures": frHas("frFemmeCeinturesPos"),
    "femme|chapeaux et gants": frHas("frFemmeChapeauxEtGantsPos"),
    "femme|accessoires cheveux": frHas("frFemmeAccessoiresCheveuxPos"),
    "homme|écharpes et carrés": frHas("frHommeEcharpesEtCarresPos"),
    "homme|collection automne-hiver 2026": frHas("frHommeCollAHPos"),
    "homme|manteaux et parkas": frHas("frHommeManteauxEtParkasPos"),
    "homme|blousons et vestes": frHas("frHommeBlousonsEtVestesPos"),
    "homme|mailles": frHas("frHommeMaillesPos"),
    "homme|chemises": frHas("frHommeChemisesPos"),
    "homme|t-shirts et sweat-shirts": frHas("frHommeTShirtsEtSweatShirtsPos"),
    "homme|pantalons et shorts": frHas("frHommePantalonsEtShortsPos"),
    "homme|bain": frHas("frHommeBainPos"),
    "homme|sneakers": frHas("frHommeSneakersPos"),
    "homme|sandales": frHas("frHommeSandalesPos"),
    "homme|mocassins et mules": frHas("frHommeMocassinsEtMulesPos"),
    "homme|derbies et richelieus": frHas("frHommeDerbiesEtRichelieusPos"),
    "homme|bottes et bottines": frHas("frHommeBottesEtBottinesPos"),
    "homme|chaussures": frAny("frHommeMocassinsEtMulesPos", "frHommeDerbiesEtRichelieusPos", "frHommeBottesEtBottinesPos", "frHommeSneakersPos", "frHommeSandalesPos"),
    "homme|cravates, nœuds papillons et pochettes": frHas("frHommeCravatesNUdsPapillonsEtPochettesPos"),
    "homme|bijouterie fantaisie": frHas("frHommeBijouterieFantaisiePos"),
    "homme|ceintures": frHas("frHommeCeinturesPos"),
    "homme|chapeaux et gants": frHas("frHommeChapeauxEtGantsPos"),
    "maroquinerie|petite maroquinerie": frAny("frMaroquineriePortefeuillesToGoPos", "frMaroquinerieTroussesEtEtuisPos", "frMaroquineriePortefeuillesPos", "frMaroquineriePorteCartesPos"),
    "maroquinerie|sacs et pochettes femme": frHas("frMaroquinerieSacsEtPochettesFemmePos"),
    "maroquinerie|sacs et pochettes homme": frHas("frMaroquinerieSacsEtPochettesHommePos"),
    "maroquinerie|sacs et pochettes": frAny("frMaroquinerieSacsEtPochettesFemmePos", "frMaroquinerieSacsEtPochettesHommePos"),
    "maroquinerie|portefeuilles to go": frHas("frMaroquineriePortefeuillesToGoPos"),
    "maroquinerie|portefeuilles": frHas("frMaroquineriePortefeuillesPos"),
    "maroquinerie|porte-cartes": frHas("frMaroquineriePorteCartesPos"),
    "maroquinerie|trousses et étuis": frHas("frMaroquinerieTroussesEtEtuisPos"),
    "maroquinerie|accessoires de sac": frHas("frMaroquinerieAccessoiresDeSacPos"),
    "maroquinerie|bandoulières": frHas("frMaroquinerieBandoulieresPos"),
    "maroquinerie|lire et écrire": frHas("frMaroquinerieLireEtEcrirePos"),
    "maroquinerie|valises et sacs de voyage": frHas("frMaroquinerieValisesEtSacsDeVoyagePos"),
    "maroquinerie|accessoires de voyage": frHas("frMaroquinerieAccessoiresDeVoyagePos"),
    "bijouterie|bijoux en or": frAny("frBijouterieBijouxEnOrBaguesPos", "frBijouterieAlliancesPos", "frBijouterieBijouxEnOrBraceletsPos", "frBijouterieBijouxEnOrColliersEtPendentifsPos", "frBijouterieBijouxEnOrBijouxDOreillesPos"),
    "bijouterie|bagues": frHas("frBijouterieBijouxEnOrBaguesPos"),
    "bijouterie|alliances": frHas("frBijouterieAlliancesPos"),
    "bijouterie|bracelets": frHas("frBijouterieBijouxEnOrBraceletsPos"),
    "bijouterie|colliers et pendentifs": frHas("frBijouterieBijouxEnOrColliersEtPendentifsPos"),
    "bijouterie|bijoux d'oreilles": frHas("frBijouterieBijouxEnOrBijouxDOreillesPos"),
    "bijouterie|bagues en argent": frHas("frBijouterieBijouxEnArgentBaguesPos"),
    "bijouterie|bracelets en argent": frHas("frBijouterieBijouxEnArgentBraceletsPos"),
    "bijouterie|colliers et pendentifs en argent": frHas("frBijouterieBijouxEnArgentColliersEtPendentifsPos"),
    "bijouterie|bijoux d'oreilles en argent": frHas("frBijouterieBijouxEnArgentBijouxDOreillesPos"),
    "bijouterie|bijoux en argent": frAny("frBijouterieBijouxEnArgentBaguesPos", "frBijouterieBijouxEnArgentBraceletsPos", "frBijouterieBijouxEnArgentColliersEtPendentifsPos", "frBijouterieBijouxEnArgentBijouxDOreillesPos"),
      "bijouterie|kelly": frHas("frBijouterieKellyPos"),
      "bijouterie|chaînes d'ancre": frHas("frBijouterieChaineAncrePos"),
      "bijouterie|l'equestre": frHas("frBijouterieLEquestrePos"),
      "bijouterie|les fétiches": frHas("frBijouterieLesFetichesPos"),
      "bijouterie|moments précieux": frHas("frBijouterieMomentsPrecieuxPos"),
    "bijouterie|homme": frHas("frBijouterieHommePos"),
    "montres|femme": frHas("frMontresFemmePos"),
    "montres|homme": frHas("frMontresHommePos"),
    "montres|bracelets": frHas("frMontresBraceletsPos"),
    "montres|apple watch hermès": frHas("frMontresAppleWatchHermesPos"),
    "montres|horlogerie": frHas("frHorlogeriePos"),
    "parfums-et-maquillage|maquillage": frAny("frMaquillageLevresPos", "frMaquillageTeintPos", "frMaquillageYeuxPos", "frMaquillageMainsPos", "frMaquillageAccessoiresPos"),
      "parfums-et-maquillage|hermessence": frHas("frParfumsHermessencePos"),
    "parfums-et-maquillage|femme": frHas("frParfumsFemmePos"),
    "parfums-et-maquillage|homme": frHas("frParfumsHommePos"),
    "parfums-et-maquillage|bain": frHas("frParfumsLArtDeVivrePos"),
      "parfums-et-maquillage|parfums": frHas("frParfumsPos"),
    "parfums-et-maquillage|lèvres": frHas("frMaquillageLevresPos"),
    "parfums-et-maquillage|teint": frHas("frMaquillageTeintPos"),
    "parfums-et-maquillage|yeux": frHas("frMaquillageYeuxPos"),
    "parfums-et-maquillage|mains": frHas("frMaquillageMainsPos"),
    "parfums-et-maquillage|accessoires": frHas("frMaquillageAccessoiresPos"),
    "maison-art-de-vivre|art de la table": frHas("frArtTablePos"),
    "maison-art-de-vivre|textiles": frHas("frMaisonTextilesPos"),
    "maison-art-de-vivre|objets": frHas("frMaisonObjetsPos"),
    "maison-art-de-vivre|mobilier et luminaires": frHas("frMaisonMobilierEtLuminairesPos"),
    "maison-art-de-vivre|bureau et écriture": frHas("frMaisonBureauEtEcriturePos"),
    "maison-art-de-vivre|trousses et linge de toilette": frHas("frMaisonTroussesEtLingeDeToilettePos"),
    "maison-art-de-vivre|enfant et naissance": frHas("frMaisonEnfantEtNaissancePos"),
    "maison-art-de-vivre|plage": frHas("frMaisonPlagePos"),
    "maison-art-de-vivre|sports et plein air": frHas("frMaisonSportsEtPleinAirPos"),
    "maison-art-de-vivre|univers tech": frHas("frMaisonUniversTechPos"),
    "maison-art-de-vivre|petit h": frHas("frPetitHPos"),
    "equitation|cheval": frHas("frEquitationChevalPos"),
    "equitation|cavalier": frHas("frEquitationCavalierPos"),
    "cadeaux|pour femme": frHas("frCadeauxPourFemmePos"),
    "cadeaux|pour homme": frHas("frCadeauxPourHommePos"),
    "cadeaux|enfants et naissance": frHas("frCadeauxEnfantsEtNaissancePos"),
    "cadeaux|pour chien": frHas("frCadeauxPourChienPos"),
    };
    // Route: the France syn table is the only source of truth. A page
    // with no syn entry renders the empty state rather than a wrong list.
    const key = `${cat}|${low}`;
    const pred = syn[key];
    if (!pred) return [];
    return products.filter(pred);
  }, [products, cat, sub]);

  // ---- Page identity -------------------------------------------------------
  const subLow = (sub ?? "").toLowerCase();
  // Men's RTW sub-pages sort by subPos (their own order on that page),
  // not by fwPos (the FW collection order). The FW collection page itself
  // is not a sub-page, so it still sorts by fwPos.
  // France conversion (Stage B): every US page flag is false. The US
  // editorial inserts, descriptive paragraphs, facet orders and theme
  // carousels they gate render nothing on France pages; the France
  // replacements are unbuilt until the browser reads land
  // (STAGE-B-REMAINDER.md G2). The original flag names are preserved
  // so every gated branch keeps compiling.
  const isMensRtwSub = false;
  const isMensRtwPage = false;
  const isWomensRtwPage = false;
  const isSpringSummerPage = false;
  const isWomensTshirtsPage = false;
  const isWomensKnitwearPage = false;
  const isSlgSub = false;
  const isSlgParent = false;
  const isMensFwPage = false;
  const isJewelryPage = false;
  const isFashionJewelryPage = false;
  const isFashionJewelryParentPage = false;
  const isHomePage = false;
  const isWomensShoesPage = false;
  const isWomensScarvesPage = false;
  const isWomensBeltsPage = false;
  const isWomensDressesPage = false;
  const isWomensBagsPage = false;
  const isMensBagsPage = false;
  const isBagsViewPage = false;
  const isWatchesPage = false;
  const isTimepiecesPage = false;
  const isWatchWomenPage = false;
  const isWatchMenPage = false;
  const isPetitHPage = false;
  const isHomeArtPage = false;
  const isFragrancesPage = false;
  const isBathPage = false;
  const isWomensUniPage = false;
  const isMensUniPage = false;
  const isHermPage = false;
  const isLipsPage = false;
  const isFacePage = false;
  const isEyesPage = false;
  const isHandsPage = false;
  const isAccPage = false;
  const isMakeupPage = false;
  const isFragViewPage = false;
  const isCharmsPage = false;
  const isTravAccPage = false;
  const isSuitcasesPage = false;
  const isTechPage = false;
  const isLeatherAccPage = false;
  const isLuggagePage = false;
  const isWomensAccPage = false;
  const isStrapsPage = false;
  const isTiesPage = false;
  const isMensScarvesPage = false;
  const isMenTiesParentPage = false;
  const isFurnPage = false;
  const isTwillyPage = false;
  const isChildPage = false;
  const isBalletPage = false;
  const isWondersPage = false;
  const isPreciousPage = false;
  const isJewelryMenPage = false;
  const isCollectionsPage = false;
  const isChainedAncrePage = false;
  const isCasesPage = false;
  const isOfficePage = false;
  const isReadingPage = false;
  const isObjectsPage = false;
  const isTextilesPage = false;
  const isSportsPage = false;
  const isBeachPage = false;
  const isEquestrianPage = false;
  const isHorsePage = false;
  const isRiderPage = false;
  const isGiftsPage = false;
  const isGiftWomenPage = false;
  const isGiftMenPage = false;
  const tileColourPage = null;
  const isGiftChildPage = false;
  const isGiftDogsPage = false;
  const isHairPage = false;
  const isTablewarePage = false;
  const isMensShoesParentPage = false;
  const isMensBags = false;
  const isBagsPage = false;
  const isSneakersPage = false;
  const isDressesPage = false;
  const isCollectionSub = false;
  const isRTWPage = false;
  const isShoesPage = false;
  const isBeltsPage = false;
  const isBeltsPageLive = subLow === "ceintures";
  const isTextilesPageLive = cat === "maison-art-de-vivre" && subLow === "textiles";
  const isMaroquinerieParentLive = cat === "maroquinerie" && !sub;
  const isMensShoesPage = false;

  const RTW_SUBS = [
    "Dresses",
    "Skirts",
    "Tops and blouses",
    "Trousers",
    "Jeans",
    "Coats and jackets",
    "Knitwear",
    "Sweatshirts",
    "Beachwear",
    "Sweaters",
    "T-shirts",
  ];
  // Category titles render in proper case (hermes.com: "Fall-Winter 2026
  // Collection"). The `sub` values come from the URL slug map in
  // routing.ts, which is lowercase — map the two season collections to
  // their display titles here instead of title-casing every sub: other
  // subs are already proper case (e.g. "Bags and clutches") and a generic
  // title-case would wrongly capitalise small words ("and").
  // France collection titles (Stage B): only the subs whose display title
  // differs from the sentence-cased sub value. The argent pages keep their
  // plain H1s ("Bagues", "Bracelets", ...) while their view subs stay
  // section-qualified ("Bagues en argent", ...).
  const COLLECTION_TITLES_FR: Record<string, string> = {
    "apple watch hermès": "Apple Watch Hermès",
    "collection automne-hiver 2026": "Collection Automne-Hiver 2026",
    "collection printemps-été 2027": "Collection Printemps-Été 2027",
    "boucles d'oreilles": "Boucles d’oreilles",
    "bijoux d'oreilles": "Bijoux d’oreilles",
    "t-shirts et sweat-shirts": "T-shirts et sweat-shirts",
    "textiles": "Plaids et coussins",
    "bagues en argent": "Bagues",
    "bijoux d'oreilles en argent": "Bijoux d'oreilles",
    "bracelets en argent": "Bracelets",
    "colliers et pendentifs en argent": "Colliers et pendentifs",
    "l'equestre": "L'Equestre",
    "les fétiches": "Les Fétiches",
    "chaînes d'ancre": "Chaînes d'ancre",
    "petit h": "petit h",
    "portefeuilles to go": "Portefeuilles To Go",
  };
  // Group 11 (2026-11-18): the original's fine-jewelry listing IS the
  // Gold Jewelry category (/jewelry/gold-jewelry/, H1 "Gold Jewelry");
  // the clone's jewelry parent page (cat "jewelry", no sub) shows
  // that listing, so its H1 is "Gold Jewelry", not "Jewelry".
  // France headings (live-verified 2026-11-21): the original's Parfums Femme/Homme
  // pages are titled "L'Univers Femme"/"L'Univers Homme" and the parent page
  // "Parfums et maquillage" (lowercase m). Cat-scoped here because "Femme"/"Homme"
  // are also Montres/Bijouterie subs with plain titles.
  const titleText = (cat === "parfums-et-maquillage" && subLow === "femme") ? "L'Univers Femme"
    : (cat === "parfums-et-maquillage" && subLow === "homme") ? "L'Univers Homme"
    : (cat === "parfums-et-maquillage" && !sub) ? "Parfums et maquillage"
    : COLLECTION_TITLES_FR[subLow] ?? (sub ? sentenceCaseSub(sub) : catLabel(cat));
  // Breadcrumb second level differs from the H1 on a few pages (the
  // original's Textiles page: "MAISON ET ART DE VIVRE | MAISON").
  const CRUMB_SECOND: Record<string, string> = { "textiles": "Maison" };
  const crumbTop = !sub ? "" : `${catLabel(cat).toUpperCase()} | ${(CRUMB_SECOND[subLow] ?? titleText).toUpperCase()}`;

  // Sub-nav siblings — the row under the title, current one underlined,
  // ending with "View all" (lists verified on hermes.com for bags /
  // sneakers / dresses; other categories list their own menu siblings).
  type Sib = { label: string; view: View; current: boolean };
  let siblings: Sib[] = [];
  if (isBagsPage) {
    // Group 11 (2026-11-18): on the "View all" parent page the
    // "View all" item is the current one (it was always
    // current=false, so the page showed NO current item); the
    // Women's item is current only on the women's page itself.
    const isViewAll = subLow === "bags and clutches";
    siblings = [
      { label: "Women's bags and clutches", view: { t: "category", cat, sub: "Women's bags and clutches" }, current: !isMensBags && !isViewAll },
      { label: "Men's bags and clutches", view: { t: "category", cat, sub: "Men's bags and clutches" }, current: isMensBags },
      { label: "Tout voir", view: { t: "category", cat, sub: "Bags and clutches" }, current: isViewAll },
    ];
  } else if (isSneakersPage) {
    siblings = ["Sneakers", "Sandals", "Loafers and mules", "Derbies and Oxford shoes", "Boots and ankle boots"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
    siblings.push({ label: "Tout voir", view: { t: "category", cat, sub: "Shoes" }, current: false });
  } else if (isRTWPage) {
    // The original lists only the CURRENT collection first — the other
    // season is not a sibling on a collection page (the Fall-Winter page
    // has no Spring-Summer item, and vice versa).
    const rtwList = RTW_SUBS.filter((l) => {
      const ll = l.toLowerCase();
      if (ll === "spring-summer 2027 collection" && (subLow === "fall-winter 2026 collection" || subLow === "fall-winter 2026")) return false;
      if (ll === "fall-winter 2026 collection" && (subLow === "spring-summer 2027 collection" || subLow === "spring-summer 2027")) return false;
      return true;
    });
    siblings = rtwList.map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow || (isCollectionSub && l.toLowerCase() === `${subLow} collection`) || (l === "Dresses and skirts" && isDressesPage && !RTW_SUBS.some((x) => x.toLowerCase() === subLow)) }));
  } else if (cat === "fashion-jewelry") {
    // The original's fashion-jewelry sub-pages (WOMEN menu, desktop).
    // Group 12 (2026-11-18): "Pins and brooches" and "Hairbands and
    // hatbands" REMOVED — neither exists on the original (no menu node;
    // both URLs 404 on hermes.com, confirmed by text fetch 2026-11-18),
    // so the clone no longer links to the sorry-message pages.
    siblings = ["Bracelets", "Earrings", "Necklaces", "Rings", "Hair accessories and combs"].map((l) => ({ label: l, view: (l === "Hair accessories and combs" ? { t: "category", cat: "women", sub: "Hair accessories" } : { t: "category", cat, sub: l }) as View, current: l.toLowerCase() === subLow }));
    siblings.push({ label: "Tout voir", view: { t: "category", cat }, current: !sub });
  } else if (isGiftsPage || isGiftWomenPage || isGiftMenPage || isGiftChildPage || isGiftDogsPage) {
    // The original's Gifts parent page has NO sub-navigation buttons
    // (verified live 2026-11-16) — the siblings row stays empty. The
    // sticky bar itself (FILTER + Product/Mosaic toggle) still renders.
    // Group 9 (2026-11-18): the four sub-pages have none either (the
    // live sub-page reads report no sub-nav row).
    siblings = [];
  } else if (cat === "equestrian") {
    // The original's Equestrian sub-nav: SADDLES is the bespoke
    // editorial page, HORSE and RIDER are the sub-pages (2026-11-17).
    siblings = [
      { label: "Saddles", view: { t: "page", page: "bespoke-equestrian" } as View, current: false },
      { label: "Horse", view: { t: "category", cat, sub: "Horse" } as View, current: isHorsePage },
      { label: "Rider", view: { t: "category", cat, sub: "Rider" } as View, current: isRiderPage },
    ];
    siblings.push({ label: "Tout voir", view: { t: "category", cat }, current: isEquestrianPage });
  } else if (isFragrancesPage) {
    // The original's Fragrances parent page has NO sub-navigation buttons
    // (verified live 2026-11-17, twice) — the siblings row stays empty.
    // The sticky bar itself (FILTER + Product/Mosaic toggle) still renders.
    siblings = [];
  } else if (cat === "fragrances" && sub) {
    // The original's sub-nav is per-section (2026-11-17): FRAGRANCES
    // pages list Hermessence / The Women's Universe / The Men's Universe
    // / Bath / View all; MAKE-UP pages list Lips / Face / Eyes / Hands /
    // Accessories / View all. (The old full-menu list is what the user
    // saw wrong on the Bath page.) The parent page (no sub) has no
    // sub-nav at all — see the isFragrancesPage branch above.
    const isMkPage = ["lips", "face", "eyes", "hands", "accessories", "make-up"].includes(subLow);
    const sibList = isMkPage ? ["Lips", "Face", "Eyes", "Hands", "Accessories"] : ["Hermessence collection", "The Women's Universe", "The Men's Universe", "Bath"];
    siblings = sibList.map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
    siblings.push({ label: "Tout voir", view: { t: "category", cat, sub: isMkPage ? "Make-up" : "Fragrances" } as View, current: isMkPage ? subLow === "make-up" : subLow === "fragrances" });
  } else if (isCharmsPage || isReadingPage || isStrapsPage) {
    // The original's Charms sub-nav (SSR HTML, 2026-11-17): Charms /
    // Straps / Reading and writing — NO "View all" (the Accessories
    // section has none on the original). The Reading and writing page
    // shows the same section sub-nav (Group 1, 2026-11-17); the Straps
    // page is the same section's third sub-page (Group 4, 2026-11-17).
    siblings = ["Charms", "Straps", "Reading and writing"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
  } else if (isTravAccPage || isSuitcasesPage) {
    // The original's Luggage sub-nav (SSR HTML, 2026-11-17): Suitcases
    // and travel bags / Travel accessories — NO "View all".
    siblings = ["Suitcases and travel bags", "Travel accessories"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
  } else if (isTechPage) {
    // The original's Tech universe page has NO sub-navigation row at all
    // (no filter-siblings-categories nav in the SSR HTML, 2026-11-17).
    siblings = [];
  } else if (isFurnPage || isCasesPage || isOfficePage || isObjectsPage || isTextilesPage) {
    // The original's Home sub-nav (SSR HTML, 2026-11-17): the same 5
    // items on all five pages — Blankets and pillows / Decorative
    // objects and games / Furniture, lighting and rugs / Office and
    // writing / Cases and bath linens — NO "View all". (Objects and
    // Textiles pages show the same list, Group 3, 2026-11-17.)
    siblings = ["Blankets and pillows", "Decorative objects and games", "Furniture, lighting and rugs", "Office and writing", "Cases and bath linens"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
  } else if (isChildPage) {
    // The original's Children and baby page has NO sub-navigation row
    // at all (no filter-siblings-categories nav in the SSR HTML,
    // 2026-11-17) — same as Tech universe.
    siblings = [];
  } else if (isSportsPage || isBeachPage) {
    // The original's Sports and outdoor / Beach pages have NO
    // sub-navigation row at all (no filter-siblings-categories nav in
    // the SSR HTML, 2026-11-17) — same as Children and baby / Tech
    // universe.
    siblings = [];
  } else if (isBalletPage) {
    // The original's Women's Shoes sub-nav (SSR HTML, 2026-11-17):
    // Sandals / Sneakers / Boots and ankle boots / Pumps / Loafers and
    // mules / Ballet flats / View all.
    siblings = ["Sandals", "Sneakers", "Boots and ankle boots", "Pumps", "Loafers and mules", "Ballet flats"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
    siblings.push({ label: "Tout voir", view: { t: "category", cat, sub: "Shoes" }, current: false });
  } else if (isTwillyPage) {
    // The original's Scarves sub-nav (SSR HTML, 2026-11-17): Silk
    // scarves and accessories / Cashmere shawls and stoles / Twilly and
    // other small formats / View all. (Silk / Cashmere pages are
    // wrong-content until Group 3 builds their live lists — the links
    // land on the scarves parent content for now.)
    siblings = ["Silk scarves and accessories", "Cashmere shawls and stoles", "Twilly and other small formats"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
    siblings.push({ label: "Tout voir", view: { t: "category", cat, sub: "Scarves, shawls and stoles" }, current: false });
  } else if (isWondersPage || isPreciousPage || isChainedAncrePage) {
    // The original's Jewelry Collections sub-nav (SSR HTML,
    // 2026-11-17): Kelly / Chaînes d'ancre / Equestrian / The Wonders /
    // Precious moments — NO "View all". (Kelly / Equestrian pages are
    // not built yet — their links show the dead-collection message
    // until the menu-gap build. Chaînes d'ancre built in Group 2.)
    siblings = ["Kelly", "Chaînes d'ancre", "Equestrian", "The Wonders", "Precious moments"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow }));
  } else if (isCollectionsPage) {
    // The original's Collections parent page has NO sub-navigation row
    // at all (no filter-siblings-categories nav in the SSR HTML,
    // 2026-11-17) — same as Tech universe / Children.
    siblings = [];
  } else if (isLeatherAccPage || isLuggagePage || isWomensAccPage) {
    // Group 4 (2026-11-17): the original's Accessories / Luggage /
    // Women's Hats and gloves parent pages have NO sub-navigation row
    // at all (no filter-siblings-categories nav in the SSR HTML) —
    // same as Tech universe / Children. Without this branch the `nav`
    // default below would show the menu subs + "View all".
    siblings = [];
  } else if (isTiesPage || isMensScarvesPage) {
    // Group 5 (2026-11-17): the original's Ties and scarves sub-nav
    // (SSR HTML): Ties, bow ties and pocket squares / Scarves — NO
    // "View all". The parent page has NO sub-nav row at all (see the
    // isMenTiesParentPage branch below). The Scarves item is current
    // for every scarves alias sub (the homepage carousel links with
    // sub "Scarves, shawls and stoles").
    siblings = ["Ties, bow ties and pocket squares", "Scarves"].map((l) => ({ label: l, view: { t: "category", cat, sub: l } as View, current: l.toLowerCase() === subLow || (l === "Scarves" && ["scarves, shawls and stoles", "scarves shawls and stoles", "scarves and stoles"].includes(subLow)) }));
  } else if (isMenTiesParentPage) {
    // The original's Ties and scarves parent page has NO sub-navigation
    // row at all (no filter-siblings-categories nav in the SSR HTML,
    // 2026-11-17) — same as Tech universe / Children.
    siblings = [];
  } else if (isTimepiecesPage) {
    // Group 6 (2026-11-17): the original's Timepieces page has NO
    // sub-navigation row at all (no filter-siblings-categories nav
    // in the live category page text fetch) — same as Tech universe.
    siblings = [];
  } else if (isWatchWomenPage || isWatchMenPage) {
    // Group 9 (2026-11-18): the original's Watches Women / Men
    // pages have NO sub-navigation row at all (no
    // filter-siblings-categories nav in the live category page text
    // fetch) — same as Timepieces.
    siblings = [];
  } else if (isJewelryMenPage) {
    // Group 10 (2026-11-18): the original's Jewelry Men page has NO
    // sub-navigation row at all (no filter-siblings-categories nav
    // in the live category page text fetch) — same as the Watches
    // gender pages. Without this branch the `nav` default below
    // would show the jewelry menu subs + "View all".
    siblings = [];
  } else if (isPetitHPage) {
    // Group 7 (2026-11-18): the original's Petit h page has NO
    // sub-navigation row at all (no filter-siblings-categories nav
    // in the SSR HTML) — same as Tech universe / Children. Without
    // this branch the `nav` default below would show the home menu
    // subs + "View all".
    siblings = [];
  } else if (isHomeArtPage) {
    // Group 8 (2026-11-18): the original's Home and Art of living
    // page has NO sub-navigation row at all (no
    // filter-siblings-categories nav in the SSR HTML) — same as
    // Petit h / Tech universe / Children. Without this branch the
    // `nav` default below would show the home menu subs + "View all".
    siblings = [];
  } else if (isHomePage) {
    // Home rebuild (2026-11-18): the original's /home/ page has NO
    // sub-navigation row at all (verified live 2026-11-18: only the
    // main nav + the "Home [1271]" header with FILTER + view toggle;
    // the "HOME" heading in the mega-menu is a plain non-link
    // heading) — same as Petit h / Home and Art of living. Without
    // this branch the `nav` default below would show the home menu
    // subs + "View all", starting with a "Home" link to /home/home/
    // → the [0] sorry message.
    siblings = [];
  } else if (cat === "equitation") {
    // France (Stage B): the Équitation sub-nav is Selles (the bespoke
    // editorial page), Cheval, Cavalier, View all — the menu order.
    siblings = [
      { label: "Selles", view: { t: "page", page: "bespoke-equestrian" } as View, current: false },
      { label: "Cheval", view: { t: "category", cat, sub: "Cheval" } as View, current: sub === "Cheval" },
      { label: "Cavalier", view: { t: "category", cat, sub: "Cavalier" } as View, current: sub === "Cavalier" },
    ];
    siblings.push({ label: "Tout voir", view: { t: "category", cat }, current: !sub });
  } else if ((cat === "femme" && FEMME_PAP_SIBS.some((s) => s.sub.toLowerCase() === subLow)) || (cat === "homme" && HOMME_PAP_SIBS.some((s) => s.sub.toLowerCase() === subLow))) {
    // France (2026-11-21, collections fix): the original's Prêt-à-porter
    // pages show only the section's own siblings — no "View all", no
    // parent-wide list. Covers the 4 new collection pages and the other
    // Prêt-à-porter subs (same code path).
    const papList = cat === "femme" ? FEMME_PAP_SIBS : HOMME_PAP_SIBS;
    siblings = papList.map((s) => ({ label: s.label, view: { t: "category", cat, sub: s.sub } as View, current: s.sub.toLowerCase() === subLow }));
  } else if (cat === "bijouterie" && BIJOUTERIE_COLLECTIONS_SIBS.some((s) => s.sub.toLowerCase() === subLow)) {
    // France (2026-11-21, Bijouterie + Parfums build): the original's
    // Bijouterie COLLECTIONS pages show only the section's own
    // siblings — no "View all" (pattern-based, see the list above).
    siblings = BIJOUTERIE_COLLECTIONS_SIBS.map((s) => ({ label: s.label, view: { t: "category", cat, sub: s.sub } as View, current: s.sub.toLowerCase() === subLow }));
  } else if (cat === "parfums-et-maquillage" && PARFUMS_SECTION_SIBS.some((s) => s.sub.toLowerCase() === subLow)) {
    // France (2026-11-21, Bijouterie + Parfums build): the original's
    // PARFUMS-section pages show only the section's own siblings —
    // Hermessence, Femme, Homme, Bain, Parfums — no "View all"
    // (pattern-based, see the list above).
    siblings = PARFUMS_SECTION_SIBS.map((s) => ({ label: s.label, view: { t: "category", cat, sub: s.sub } as View, current: s.sub.toLowerCase() === subLow }));
  } else if (nav) {
    siblings = nav.subs.map((s) => ({ label: s, view: { t: "category", cat, sub: s } as View, current: s === sub }));
    siblings.push({ label: "Tout voir", view: { t: "category", cat }, current: !sub });
  }

  // ---- Filter state — selections are STAGED in the drawer (§F) and only
  // applied to the grid when APPLY is clicked or the drawer is closed;
  // they do NOT update the grid immediately. Applied state (sel /
  // onlineOnly / sort / priceMin / priceMax) drives the grid; draft state
  // (dSel / dOnline / dSort / dPriceMin / dPriceMax) is what the drawer
  // edits. Opening the drawer snapshots the applied state into the draft.
  const [fOpen, setFOpen] = useState(false);
  const [mosaic, setMosaic] = useState(false);
  const [visible, setVisible] = useState(initialVisible ?? 40);
  // Persist the loaded count so browser Back restores the category as left.
  useEffect(() => { onVisibleChange?.(visible); }, [visible]);
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [sel, setSel] = useState<Record<FGroup, string[]>>(EMPTY_SEL);
  const [sort, setSort] = useState("relevance");
  const [priceMin, setPriceMin] = useState<number | null>(null);
  const [priceMax, setPriceMax] = useState<number | null>(null);
  const [dSel, setDSel] = useState<Record<FGroup, string[]>>(EMPTY_SEL);
  const [dOnline, setDOnline] = useState(false);
  const [dSort, setDSort] = useState("relevance");
  const [dPriceMin, setDPriceMin] = useState<number | null>(null);
  const [dPriceMax, setDPriceMax] = useState<number | null>(null);
  // All sections collapsed by default, except men's shoes where LINE is
  // expanded by default (§F).
  const [openKey, setOpenKey] = useState(isMensShoesPage ? "line" : "");
  const [loadedMsg, setLoadedMsg] = useState("");
  const [slgParaOpen, setSlgParaOpen] = useState(false);
  const [homeParaOpen, setHomeParaOpen] = useState(false);
  const [giftParaOpen, setGiftParaOpen] = useState(false);
  const [bathParaOpen, setBathParaOpen] = useState(false);
  const [charmParaOpen, setCharmParaOpen] = useState(false);
  const [travAccParaOpen, setTravAccParaOpen] = useState(false);
  const [suitParaOpen, setSuitParaOpen] = useState(false);
  const [techParaOpen, setTechParaOpen] = useState(false);
  const [furnParaOpen, setFurnParaOpen] = useState(false);
  const [casesParaOpen, setCasesParaOpen] = useState(false);
  const [officeParaOpen, setOfficeParaOpen] = useState(false);
  const [wondersParaOpen, setWondersParaOpen] = useState(false);
  const [preciousParaOpen, setPreciousParaOpen] = useState(false);
  const [readingParaOpen, setReadingParaOpen] = useState(false);
  const [chainParaOpen, setChainParaOpen] = useState(false);
  const [objectsParaOpen, setObjectsParaOpen] = useState(false);
  const [textilesParaOpen, setTextilesParaOpen] = useState(false);
  const [maroParaOpen, setMaroParaOpen] = useState(false);
  const [sportsParaOpen, setSportsParaOpen] = useState(false);
  const [beachParaOpen, setBeachParaOpen] = useState(false);
  const [leatherAccParaOpen, setLeatherAccParaOpen] = useState(false);
  const [luggageParaOpen, setLuggageParaOpen] = useState(false);
  const [womensAccParaOpen, setWomensAccParaOpen] = useState(false);
  const [tiesParaOpen, setTiesParaOpen] = useState(false);
  const [menTiesParentParaOpen, setMenTiesParentParaOpen] = useState(false);
  const [timepiecesParaOpen, setTimepiecesParaOpen] = useState(false);
  const [petitHParaOpen, setPetitHParaOpen] = useState(false);
  const [giftWomenParaOpen, setGiftWomenParaOpen] = useState(false);
  const [giftMenParaOpen, setGiftMenParaOpen] = useState(false);
  const [giftChildParaOpen, setGiftChildParaOpen] = useState(false);
  const [giftDogsParaOpen, setGiftDogsParaOpen] = useState(false);
  const [watchWomenParaOpen, setWatchWomenParaOpen] = useState(false);
  const [watchMenParaOpen, setWatchMenParaOpen] = useState(false);
  // Group 10 (2026-11-18): Jewelry Men descriptive paragraph.
  const [jewelryMenParaOpen, setJewelryMenParaOpen] = useState(false);
  // Group 11 (2026-11-18): the Fine jewelry (Gold Jewelry) paragraph
  // collapse toggle (Bath pattern, same as the Jewelry Men paragraph).
  const [fineJewelryParaOpen, setFineJewelryParaOpen] = useState(false);
  const subNavRef = useRef<HTMLElement>(null);
  // On mount, scroll the sideways sub-nav so the CURRENT sibling is in view
  // (the row itself scrolls horizontally; the page never moves).
  useEffect(() => {
    // Scroll the sideways sub-nav so the CURRENT sibling is fully in view.
    // The current item's position is measured against the nav's own scroll
    // content: offsetLeft is relative to the sticky bar (the offsetParent),
    // not the nav, so the first item scrolls to exactly 0 and is never
    // clipped at the left edge.
    const navEl = subNavRef.current; if (!navEl) return;
    const ensureVisible = () => {
      const cur = navEl.querySelector<HTMLElement>("[data-current='true']"); if (!cur) return;
      const pos = cur.offsetLeft - navEl.offsetLeft;
      const left = Math.max(0, pos - 12);
      const right = pos + cur.offsetWidth;
      if (navEl.scrollLeft > left || navEl.scrollLeft + navEl.clientWidth < right) navEl.scrollTo({ left });
    };
    ensureVisible();
    const t = window.setTimeout(ensureVisible, 400);
    return () => window.clearTimeout(t);
  }, []);
  const themeRef = useRef<HTMLDivElement>(null);

  const priceLo = base.length ? Math.min(...base.map((p) => p.price)) : 0;
  const priceHi = base.length ? Math.max(...base.map((p) => p.price)) : 0;
  const pMin = priceMin ?? priceLo;
  const pMax = priceMax ?? priceHi;
  const priceNarrowed = pMin > priceLo || pMax < priceHi;

  // Per-page derived facet values (see the helpers above). On the belts
  // page Category is kit-vs-complete and Finish is the family; on men's
  // shoes Category is the shoe type and Material is the family.
  const catVal = (p: Product) => (isBeltsPage || isBeltsPageLive) ? beltCategory(p) : isMensShoesPage ? shoeType(p) : p.subcategory;
  const finishVal = (p: Product) => (isBeltsPage || isBeltsPageLive) ? finishFamily(p.metallicFinish) : p.metallicFinish;
  const matVal = (p: Product) => isMensShoesPage ? materialFamily(p.material) : p.material;
  const universeVal = (p: Product) => (isBeltsPage || isBeltsPageLive) ? beltUniverse(p) : isMensShoesPage ? shoeUniverse(p) : "";
  const filterList = (s: Record<FGroup, string[]>, on: boolean, lo: number, hi: number) => base.filter((p) =>
    (!on || isBuyableStatus(p.status)) &&
    (!s.category.length || s.category.includes(catVal(p))) &&
    (!s.line.length || s.line.includes(p.line)) &&
    (!s.material.length || s.material.includes(matVal(p))) &&
    (!s.modelSize.length || s.modelSize.includes(p.modelSize)) &&
    (!s.finish.length || s.finish.includes(finishVal(p))) &&
    (!s.size.length || (p.sizeOptions ?? []).some((sz) => s.size.includes(sz.label))) &&
    (!s.color.length || p.colors.some((c) => s.color.includes(colorFamily(c.name)))) &&
    (!s.width.length || s.width.includes(beltWidthBucket(p))) &&
    (!s.personalize.length || (isConfigProduct(p) && s.personalize.includes("Oui"))) &&
    (!s.universe.length || s.universe.includes(universeVal(p))) &&
    p.price >= lo && p.price <= hi);
  // France (2026-11-21): the grid lists the page's rows in the original's
  // live order — the page's own fr*Pos field (FR_PAGE_FIELDS). The store
  // returns products in the global (sortOrder, id) order, which is NOT any
  // page's order (verified live 2026-11-21: Sacs Femme showed Bel-Il at 24/25
  // instead of 10/12, Sandales Oran Blanc at 69 instead of 18 — the
  // (sortOrder, id) order reproduces the live DOM order exactly). Only
  // single-field pages sort here; merged pages (several fields, e.g. the
  // Chaussures parent) keep the store order — their true merged order was
  // never extracted as one sequence. Rows without the field sort last,
  // stable, like every other branch below.
  const frPageFields = FR_PAGE_FIELDS[`${cat}|${(sub ?? "").toLowerCase()}`];
  const frSortField = frPageFields && frPageFields.length === 1 ? (frPageFields[0] as keyof Product) : undefined;
  const filtered = useMemo(() => {
    let list = filterList(sel, onlineOnly, pMin, pMax);
    if (sort === "low") list = [...list].sort((a, b) => a.price - b.price);
    else if (sort === "high") list = [...list].sort((a, b) => b.price - a.price);
    // Fall-Winter 2026 (batch 16 men 1-143, batch 17 women 1-330,
    // user-approved 2026-11-11): the FW rows carry fwPos = the original's
    // extraction position, and the grid lists them in the original's
    // order — Blue Eperon (fwPos 1) first on men's, Cashmere coat with
    // shawl collar (fwPos 1) first on women's. Only a list containing
    // fwPos rows is reordered; every other row has no fwPos, so every
    // other page keeps its exact order.
    // Spring-Summer 2027 (2026-11-15, re-read 2026-11-19): the SS rows carry ssPos the same
    // way (1-143), and the SS collection page lists them in the original's
    // order. A list with fwPos rows sorts by fwPos; otherwise a list with
    // ssPos rows sorts by ssPos.
    // Stable sort: rows without fwPos keep their relative order after
    // the positioned rows, so sub-category views keep relative order too.
    // Men's RTW sub-pages (2026-11-15) sort by subPos — their own order
    // on that page — before the fwPos/ssPos collection orders.
    // SLG sub-pages (2026-11-15) sort by slgPos — their own order on the
    // dedicated page — the same way, before fwPos/ssPos. The SLG PARENT
    // page sorts by slgParentPos — the original's live parent order.
    // Fine jewelry (2026-11-15) sorts by jewPos and fashion jewelry by
    // fashPos — their own original orders — the same way.
    // Women's Shoes (2026-11-15) sorts by shoePos — the original's
    // order — the same way (men's shoes are a separate page).
    else if (isMensRtwSub && list.some((p) => p.subPos !== undefined)) list = [...list].sort((a, b) => (a.subPos ?? Infinity) - (b.subPos ?? Infinity));
    // Group 10 (2026-11-18): the women's T-shirts / Knitwear
    // sub-pages sort by their own live orders (tshirtPos 1..53,
    // knitPos 1..154) — before the fwPos/ssPos collection orders,
    // like the men's RTW sub-pages above.
    else if (isWomensTshirtsPage && list.some((p) => p.tshirtPos !== undefined)) list = [...list].sort((a, b) => (a.tshirtPos ?? Infinity) - (b.tshirtPos ?? Infinity));
    else if (isWomensKnitwearPage && list.some((p) => p.knitPos !== undefined)) list = [...list].sort((a, b) => (a.knitPos ?? Infinity) - (b.knitPos ?? Infinity));
    else if (isSlgParent && list.some((p) => p.slgParentPos !== undefined)) list = [...list].sort((a, b) => (a.slgParentPos ?? Infinity) - (b.slgParentPos ?? Infinity));
    else if (isSlgSub && list.some((p) => p.slgPos !== undefined)) list = [...list].sort((a, b) => (a.slgPos ?? Infinity) - (b.slgPos ?? Infinity));
    // Jewelry Collections sub-pages (2026-11-17) sort by their own
    // position field — BEFORE the jewPos branch, because isJewelryPage
    // (cat === "jewelry") is also true here and these rows carry jewPos.
    // Group 10 (2026-11-18): the Jewelry Men page sorts by menJewPos
    // the same way — isJewelryPage is true here too, and the rows
    // carry jewPos.
    else if (isJewelryMenPage && list.some((p) => p.menJewPos !== undefined)) list = [...list].sort((a, b) => (a.menJewPos ?? Infinity) - (b.menJewPos ?? Infinity));
    else if (isWondersPage && list.some((p) => p.wondersPos !== undefined)) list = [...list].sort((a, b) => (a.wondersPos ?? Infinity) - (b.wondersPos ?? Infinity));
    else if (isPreciousPage && list.some((p) => p.preciousPos !== undefined)) list = [...list].sort((a, b) => (a.preciousPos ?? Infinity) - (b.preciousPos ?? Infinity));
    // Group 2 (2026-11-17): these sort branches MUST sit BEFORE the
    // isJewelryPage branch — the rows carry jewPos, so the jewPos
    // branch would win if it came first (same trap as wonders/precious).
    else if (isCollectionsPage && list.some((p) => p.collectionsPos !== undefined)) list = [...list].sort((a, b) => (a.collectionsPos ?? Infinity) - (b.collectionsPos ?? Infinity));
    else if (isChainedAncrePage && list.some((p) => p.chainedancrePos !== undefined)) list = [...list].sort((a, b) => (a.chainedancrePos ?? Infinity) - (b.chainedancrePos ?? Infinity));
    else if (isJewelryPage && list.some((p) => p.jewPos !== undefined)) list = [...list].sort((a, b) => (a.jewPos ?? Infinity) - (b.jewPos ?? Infinity));
    else if ((isFashionJewelryPage || (cat === "women" && ["rings", "bracelets", "earrings", "necklaces", "necklaces and pendants"].includes(subLow))) && list.some((p) => p.fashPos !== undefined)) list = [...list].sort((a, b) => (a.fashPos ?? Infinity) - (b.fashPos ?? Infinity));
    else if (isHomePage && list.some((p) => p.homePos !== undefined)) list = [...list].sort((a, b) => (a.homePos ?? Infinity) - (b.homePos ?? Infinity));
    else if (isWomensShoesPage && list.some((p) => p.shoePos !== undefined)) list = [...list].sort((a, b) => (a.shoePos ?? Infinity) - (b.shoePos ?? Infinity));
    // Men's Shoes (2026-11-15) sorts by menShoePos — the original's
    // order — the same way (women's shoes are a separate page).
    else if (isMensShoesParentPage && list.some((p) => p.menShoePos !== undefined)) list = [...list].sort((a, b) => (a.menShoePos ?? Infinity) - (b.menShoePos ?? Infinity));
    // Women's Scarves (2026-11-15) sorts by scarfPos — the original's
    // order — the same way (men's scarves are a separate page).
    else if (isWomensScarvesPage && list.some((p) => p.scarfPos !== undefined)) list = [...list].sort((a, b) => (a.scarfPos ?? Infinity) - (b.scarfPos ?? Infinity));
    else if (isWomensBeltsPage && list.some((p) => p.beltPos !== undefined)) list = [...list].sort((a, b) => (a.beltPos ?? Infinity) - (b.beltPos ?? Infinity));
    else if (isWomensDressesPage && list.some((p) => p.dressPos !== undefined)) list = [...list].sort((a, b) => (a.dressPos ?? Infinity) - (b.dressPos ?? Infinity));
    // Women's Bags (2026-11-15) sorts by wBagPos — the original's
    // order — the same way (men's bags are a separate page).
    else if (isWomensBagsPage && list.some((p) => p.wBagPos !== undefined)) list = [...list].sort((a, b) => (a.wBagPos ?? Infinity) - (b.wBagPos ?? Infinity));
    // Men's Bags (2026-11-15) sorts by mBagPos — the original's
    // order — the same way (women's bags are a separate page).
    else if (isMensBagsPage && list.some((p) => p.mBagPos !== undefined)) list = [...list].sort((a, b) => (a.mBagPos ?? Infinity) - (b.mBagPos ?? Infinity));
    // Bags and clutches parent ("View all", Group 11, 2026-11-18)
    // sorts by bagsViewPos — the original's own parent order (143
    // tiles), NOT a merge of the women's/men's orders. Placed right
    // after the mBagPos branch: the rows carry wBagPos/mBagPos too,
    // and those branches must not win here.
    else if (isBagsViewPage && list.some((p) => p.bagsViewPos !== undefined)) list = [...list].sort((a, b) => (a.bagsViewPos ?? Infinity) - (b.bagsViewPos ?? Infinity));
    // Watches (2026-11-15) sorts by watchPos — the original's
    // order — the same way (the parent page lists exactly the 370
    // live tiles).
    else if (isWatchesPage && list.some((p) => p.watchPos !== undefined)) list = [...list].sort((a, b) => (a.watchPos ?? Infinity) - (b.watchPos ?? Infinity));
    else if (isTimepiecesPage && list.some((p) => p.timepiecePos !== undefined)) list = [...list].sort((a, b) => (a.timepiecePos ?? Infinity) - (b.timepiecePos ?? Infinity));
    // Petit h (Group 7, 2026-11-18) sorts by petitHPos — the
    // original's live order. Placed here (after Timepieces): the
    // isHomePage branch requires NO sub, so it cannot shadow this
    // page, and no earlier branch matches cat "home" + sub "petit h".
    else if (isPetitHPage && list.some((p) => p.petitHPos !== undefined)) list = [...list].sort((a, b) => (a.petitHPos ?? Infinity) - (b.petitHPos ?? Infinity));
    // Home and Art of living (Group 8, 2026-11-18) sorts by homeArtPos —
    // the original's live order. Placed here (after Petit h): the
    // isHomePage branch requires NO sub, so it cannot shadow this
    // page, and no earlier branch matches cat "home" + sub
    // "home and art of living".
    else if (isHomeArtPage && list.some((p) => p.homeArtPos !== undefined)) list = [...list].sort((a, b) => (a.homeArtPos ?? Infinity) - (b.homeArtPos ?? Infinity));
    // Group 9 (2026-11-18) — Gifts sub-pages + Watches Women / Men
    // sort by their own position fields (the original's live order).
    // Placed here (after Home Art): the flags are cat+sub specific,
    // so no earlier branch can shadow them.
    else if (isGiftWomenPage && list.some((p) => p.giftWomenPos !== undefined)) list = [...list].sort((a, b) => (a.giftWomenPos ?? Infinity) - (b.giftWomenPos ?? Infinity));
    else if (isGiftMenPage && list.some((p) => p.giftMenPos !== undefined)) list = [...list].sort((a, b) => (a.giftMenPos ?? Infinity) - (b.giftMenPos ?? Infinity));
    else if (isGiftChildPage && list.some((p) => p.giftChildPos !== undefined)) list = [...list].sort((a, b) => (a.giftChildPos ?? Infinity) - (b.giftChildPos ?? Infinity));
    else if (isGiftDogsPage && list.some((p) => p.giftDogsPos !== undefined)) list = [...list].sort((a, b) => (a.giftDogsPos ?? Infinity) - (b.giftDogsPos ?? Infinity));
    else if (isWatchWomenPage && list.some((p) => p.watchWomenPos !== undefined)) list = [...list].sort((a, b) => (a.watchWomenPos ?? Infinity) - (b.watchWomenPos ?? Infinity));
    else if (isWatchMenPage && list.some((p) => p.watchMenPos !== undefined)) list = [...list].sort((a, b) => (a.watchMenPos ?? Infinity) - (b.watchMenPos ?? Infinity));
    // Fragrances (2026-11-15) sorts by fragPos — the original's
    // order — the same way (the parent page lists exactly the 272
    // live tiles).
    else if (isFragrancesPage && list.some((p) => p.fragPos !== undefined)) list = [...list].sort((a, b) => (a.fragPos ?? Infinity) - (b.fragPos ?? Infinity));
    // Fragrances sub-pages (2026-11-17) sort by their own position
    // field — the original's live order for each page.
    else if (isBathPage && list.some((p) => p.bathPos !== undefined)) list = [...list].sort((a, b) => (a.bathPos ?? Infinity) - (b.bathPos ?? Infinity));
    else if (isWomensUniPage && list.some((p) => p.wUniPos !== undefined)) list = [...list].sort((a, b) => (a.wUniPos ?? Infinity) - (b.wUniPos ?? Infinity));
    else if (isMensUniPage && list.some((p) => p.mUniPos !== undefined)) list = [...list].sort((a, b) => (a.mUniPos ?? Infinity) - (b.mUniPos ?? Infinity));
    else if (isHermPage && list.some((p) => p.hermPos !== undefined)) list = [...list].sort((a, b) => (a.hermPos ?? Infinity) - (b.hermPos ?? Infinity));
    else if (isLipsPage && list.some((p) => p.lipsPos !== undefined)) list = [...list].sort((a, b) => (a.lipsPos ?? Infinity) - (b.lipsPos ?? Infinity));
    else if (isFacePage && list.some((p) => p.facePos !== undefined)) list = [...list].sort((a, b) => (a.facePos ?? Infinity) - (b.facePos ?? Infinity));
    else if (isEyesPage && list.some((p) => p.eyesPos !== undefined)) list = [...list].sort((a, b) => (a.eyesPos ?? Infinity) - (b.eyesPos ?? Infinity));
    else if (isHandsPage && list.some((p) => p.handsPos !== undefined)) list = [...list].sort((a, b) => (a.handsPos ?? Infinity) - (b.handsPos ?? Infinity));
    else if (isAccPage && list.some((p) => p.accPos !== undefined)) list = [...list].sort((a, b) => (a.accPos ?? Infinity) - (b.accPos ?? Infinity));
    else if (isMakeupPage && list.some((p) => p.mkPos !== undefined)) list = [...list].sort((a, b) => (a.mkPos ?? Infinity) - (b.mkPos ?? Infinity));
    else if (isFragViewPage && list.some((p) => p.frgViewPos !== undefined)) list = [...list].sort((a, b) => (a.frgViewPos ?? Infinity) - (b.frgViewPos ?? Infinity));
    // Leather Accessories / Luggage + Home Tech universe (2026-11-17)
    // sort by their own position field — the original's live order.
    else if (isCharmsPage && list.some((p) => p.charmPos !== undefined)) list = [...list].sort((a, b) => (a.charmPos ?? Infinity) - (b.charmPos ?? Infinity));
    else if (isTravAccPage && list.some((p) => p.travAccPos !== undefined)) list = [...list].sort((a, b) => (a.travAccPos ?? Infinity) - (b.travAccPos ?? Infinity));
    else if (isSuitcasesPage && list.some((p) => p.suitPos !== undefined)) list = [...list].sort((a, b) => (a.suitPos ?? Infinity) - (b.suitPos ?? Infinity));
    else if (isTechPage && list.some((p) => p.techPos !== undefined)) list = [...list].sort((a, b) => (a.techPos ?? Infinity) - (b.techPos ?? Infinity));
    // Group 4 empty pages (2026-11-17) sort by their own position
    // field — the original's live order for each page.
    else if (isLeatherAccPage && list.some((p) => p.leatherAccPos !== undefined)) list = [...list].sort((a, b) => (a.leatherAccPos ?? Infinity) - (b.leatherAccPos ?? Infinity));
    else if (isLuggagePage && list.some((p) => p.luggagePos !== undefined)) list = [...list].sort((a, b) => (a.luggagePos ?? Infinity) - (b.luggagePos ?? Infinity));
    else if (isWomensAccPage && list.some((p) => p.wAccPos !== undefined)) list = [...list].sort((a, b) => (a.wAccPos ?? Infinity) - (b.wAccPos ?? Infinity));
    // Group 5 empty pages (2026-11-17) sort by their own position
    // field — the original's live order for each page. The parent
    // (menTiesPos) is PARTIAL: only positions 1..40 are verified
    // (SSR first-40); rows without a menTiesPos sort to the end in
    // stable (catalogue) order until the parent order 41..634 is
    // extracted live — see the Group 5 build report.
    else if (isTiesPage && list.some((p) => p.tiePos !== undefined)) list = [...list].sort((a, b) => (a.tiePos ?? Infinity) - (b.tiePos ?? Infinity));
    else if (isMensScarvesPage && list.some((p) => p.menScarfPos !== undefined)) list = [...list].sort((a, b) => (a.menScarfPos ?? Infinity) - (b.menScarfPos ?? Infinity));
    else if (isMenTiesParentPage && list.some((p) => p.menTiesPos !== undefined)) list = [...list].sort((a, b) => (a.menTiesPos ?? Infinity) - (b.menTiesPos ?? Infinity));
    // Group 1 empty pages (2026-11-17) sort by their own position
    // field — the original's live order for each page.
    else if (isFurnPage && list.some((p) => p.furnPos !== undefined)) list = [...list].sort((a, b) => (a.furnPos ?? Infinity) - (b.furnPos ?? Infinity));
    else if (isTwillyPage && list.some((p) => p.twillyPos !== undefined)) list = [...list].sort((a, b) => (a.twillyPos ?? Infinity) - (b.twillyPos ?? Infinity));
    else if (isChildPage && list.some((p) => p.childPos !== undefined)) list = [...list].sort((a, b) => (a.childPos ?? Infinity) - (b.childPos ?? Infinity));
    else if (isBalletPage && list.some((p) => p.balletPos !== undefined)) list = [...list].sort((a, b) => (a.balletPos ?? Infinity) - (b.balletPos ?? Infinity));
    else if (isCasesPage && list.some((p) => p.casesPos !== undefined)) list = [...list].sort((a, b) => (a.casesPos ?? Infinity) - (b.casesPos ?? Infinity));
    else if (isOfficePage && list.some((p) => p.officePos !== undefined)) list = [...list].sort((a, b) => (a.officePos ?? Infinity) - (b.officePos ?? Infinity));
    else if (isReadingPage && list.some((p) => p.readingPos !== undefined)) list = [...list].sort((a, b) => (a.readingPos ?? Infinity) - (b.readingPos ?? Infinity));
    // Group 3 empty pages (2026-11-17) sort by their own position
    // field — the original's live order for each page.
    else if (isObjectsPage && list.some((p) => p.objectsPos !== undefined)) list = [...list].sort((a, b) => (a.objectsPos ?? Infinity) - (b.objectsPos ?? Infinity));
    else if (isTextilesPage && list.some((p) => p.textilesPos !== undefined)) list = [...list].sort((a, b) => (a.textilesPos ?? Infinity) - (b.textilesPos ?? Infinity));
    else if (isSportsPage && list.some((p) => p.sportsPos !== undefined)) list = [...list].sort((a, b) => (a.sportsPos ?? Infinity) - (b.sportsPos ?? Infinity));
    else if (isBeachPage && list.some((p) => p.beachPos !== undefined)) list = [...list].sort((a, b) => (a.beachPos ?? Infinity) - (b.beachPos ?? Infinity));
    // Equestrian (2026-11-16) sorts by eqPos — the original's
    // order — the same way (the parent page lists exactly the 149
    // live tiles).
    else if (isEquestrianPage && list.some((p) => p.eqPos !== undefined)) list = [...list].sort((a, b) => (a.eqPos ?? Infinity) - (b.eqPos ?? Infinity));
    // Equestrian Horse (2026-11-17) sorts by horsePos — the original's
    // order — the same way (the page lists exactly the 50 live tiles).
    else if (isHorsePage && list.some((p) => p.horsePos !== undefined)) list = [...list].sort((a, b) => (a.horsePos ?? Infinity) - (b.horsePos ?? Infinity));
    // Equestrian Rider (2026-11-17) sorts by riderPos — the original's
    // order — the same way (the page lists exactly the 103 live tiles).
    else if (isRiderPage && list.some((p) => p.riderPos !== undefined)) list = [...list].sort((a, b) => (a.riderPos ?? Infinity) - (b.riderPos ?? Infinity));
    // Tableware (2026-11-15) sorts by tabPos — the original's
    // order — the same way (the page lists exactly the 534 live tiles).
    else if (isTablewarePage && list.some((p) => p.tabPos !== undefined)) list = [...list].sort((a, b) => (a.tabPos ?? Infinity) - (b.tabPos ?? Infinity));
    // Women's RTW parent (2026-11-16) sorts by wRtwPos — the original's
    // order — the same way (the parent lists exactly the 421 live tiles).
    else if (isWomensRtwPage && list.some((p) => p.wRtwPos !== undefined)) list = [...list].sort((a, b) => (a.wRtwPos ?? Infinity) - (b.wRtwPos ?? Infinity));
    // Men's RTW parent (2026-11-16) sorts by mRtwPos — the original's
    // order — the same way (the parent lists exactly the 207 live tiles).
    else if (isMensRtwPage && list.some((p) => p.mRtwPos !== undefined)) list = [...list].sort((a, b) => (a.mRtwPos ?? Infinity) - (b.mRtwPos ?? Infinity));
    // Gifts (2026-11-16) sorts by giftPos — the original's order —
    // the same way (the parent page lists exactly the 620 live tiles).
    else if (isGiftsPage && list.some((p) => p.giftPos !== undefined)) list = [...list].sort((a, b) => (a.giftPos ?? Infinity) - (b.giftPos ?? Infinity));
    // Hair accessories (2026-11-16) sorts by hairPos — the original's
    // order — the same way (the page lists exactly the 26 live tiles).
    else if (isHairPage && list.some((p) => p.hairPos !== undefined)) list = [...list].sort((a, b) => (a.hairPos ?? Infinity) - (b.hairPos ?? Infinity));
    // France pages (2026-11-21) sort by their own fr*Pos field — the
    // original's live order for that page (see frSortField above). Placed
    // here, before the fwPos/ssPos fallbacks: a France page's rows carry no
    // US *Pos field, so no earlier branch matches them, and the fwPos/ssPos
    // collection orders must not win on a France category page.
    else if (frSortField && list.some((p) => p[frSortField] !== undefined)) list = [...list].sort((a, b) => ((a[frSortField] as number | undefined) ?? Infinity) - ((b[frSortField] as number | undefined) ?? Infinity));
    else if (list.some((p) => p.fwPos !== undefined)) list = [...list].sort((a, b) => (a.fwPos ?? Infinity) - (b.fwPos ?? Infinity));
    else if (list.some((p) => p.ssPos !== undefined)) list = [...list].sort((a, b) => (a.ssPos ?? Infinity) - (b.ssPos ?? Infinity));
    return list;
  }, [base, sel, onlineOnly, sort, pMin, pMax, cat, sub, isMensRtwSub, isSlgParent, isSlgSub, isJewelryPage, isFashionJewelryPage, isHomePage, isWomensShoesPage, isMensShoesParentPage, isWomensScarvesPage, isWomensBeltsPage, isWomensDressesPage, isWomensBagsPage, isMensBagsPage, isWatchesPage, isTimepiecesPage, isPetitHPage, isHomeArtPage, isFragrancesPage, isBathPage, isWomensUniPage, isMensUniPage, isHermPage, isLipsPage, isFacePage, isEyesPage, isHandsPage, isAccPage, isMakeupPage, isFragViewPage, isCharmsPage, isTravAccPage, isSuitcasesPage, isTechPage, isLeatherAccPage, isLuggagePage, isWomensAccPage, isStrapsPage, isTiesPage, isMensScarvesPage, isMenTiesParentPage, isFurnPage, isTwillyPage, isChildPage, isBalletPage, isWondersPage, isPreciousPage, isCollectionsPage, isChainedAncrePage, isCasesPage, isOfficePage, isReadingPage, isObjectsPage, isTextilesPage, isSportsPage, isBeachPage, isEquestrianPage, isHorsePage, isRiderPage, isTablewarePage, isWomensRtwPage, isMensRtwPage, isGiftsPage, isGiftWomenPage, isGiftMenPage, isGiftChildPage, isGiftDogsPage, isWatchWomenPage, isWatchMenPage, isHairPage]);
  // How many of OUR products the staged draft selection would show — the
  // number in the drawer's "APPLY Update {N} products" button (§F).
  const draftCount = useMemo(() => filterList(dSel, dOnline, dPriceMin ?? priceLo, dPriceMax ?? priceHi).length, [base, dSel, dOnline, dPriceMin, dPriceMax, priceLo, priceHi]);
  const openDrawer = () => { setDSel(sel); setDOnline(onlineOnly); setDSort(sort); setDPriceMin(priceMin); setDPriceMax(priceMax); setFOpen(true); };
  const applyDraft = () => { setSel(dSel); setOnlineOnly(dOnline); setSort(dSort); setPriceMin(dPriceMin); setPriceMax(dPriceMax); setVisible(40); setLoadedMsg(""); };
  const closeDrawer = () => { applyDraft(); setFOpen(false); };

  const totalSel = (Object.keys(EMPTY_SEL) as FGroup[]).reduce((n, g) => n + sel[g].length, 0) + (onlineOnly ? 1 : 0) + (priceNarrowed ? 1 : 0);
  const filtersActive = totalSel > 0;
  // France conversion (Stage B): the US Home / Women's Belts tile orders
  // (HOME_TILE_ORDER / BELT_TILE_ORDER) are dropped — the grid is the
  // filtered list in the page's own position order (FR_PAGE_FIELDS sort).
  const gridList = filtered;
  const displayCount = filtersActive ? filtered.length : base.length;
  const totalForCounter = displayCount;

  // Drawer toggles edit the STAGED draft only — the grid is untouched until
  // APPLY / drawer close commits the draft (§F).
  const toggle = (group: FGroup, val: string) => {
    setDSel((s) => ({ ...s, [group]: s[group].includes(val) ? s[group].filter((x) => x !== val) : [...s[group], val] }));
  };
  const clearFilters = () => { setSel(EMPTY_SEL); setOnlineOnly(false); setSort("relevance"); setPriceMin(null); setPriceMax(null); setVisible(40); setLoadedMsg(""); };

  // Selected-filter pills (removable) + "Clear filters applied"
  type Pill = { group: FGroup | "online" | "price"; value: string; label: string };
  const pills: Pill[] = [
    ...(Object.keys(EMPTY_SEL) as FGroup[]).flatMap((g) => sel[g].map((v) => ({ group: g as FGroup | "online" | "price", value: v, label: frFacetLabel(v) }))),
    ...(onlineOnly ? [{ group: "online" as const, value: "online", label: "Disponible en ligne" }] : []),
    ...(priceNarrowed ? [{ group: "price" as const, value: "price", label: `${fmt(pMin)} – ${fmt(pMax)}` }] : []),
  ];
  const removePill = (pl: Pill) => {
    if (pl.group === "online") setOnlineOnly(false);
    else if (pl.group === "price") { setPriceMin(null); setPriceMax(null); }
    else { const g = pl.group; setSel((s) => ({ ...s, [g]: s[g].filter((x) => x !== pl.value) })); }
    setVisible(40); setLoadedMsg("");
  };

  // ---- Facet sections, built from THIS category's own products ------------
  const countBy = (fn: (p: Product) => string) => {
    const m = new Map<string, number>();
    for (const p of base) { const v = fn(p); if (v) m.set(v, (m.get(v) ?? 0) + 1); }
    return [...m.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => a.value.localeCompare(b.value));
  };
  const sizeCount = new Map<string, number>();
  for (const p of base) for (const s of (p.sizeOptions ?? [])) sizeCount.set(s.label, (sizeCount.get(s.label) ?? 0) + 1);
  const sizeOpts = [...sizeCount.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => (parseFloat(a.value) - parseFloat(b.value)) || a.value.localeCompare(b.value));
  const famMap = new Map<string, { count: number; hex: string }>();
  for (const p of base) {
    const seen = new Set<string>();
    for (const c of p.colors) {
      const f = colorFamily(c.name);
      if (seen.has(f)) continue;
      seen.add(f);
      const e = famMap.get(f);
      if (e) e.count += 1; else famMap.set(f, { count: 1, hex: c.hex });
    }
  }
  const colorOpts = [...famMap.entries()].map(([value, e]) => ({ value, count: e.count, hex: e.hex })).sort((a, b) => a.value.localeCompare(b.value, "fr"));

  // The original's Width / Universe value orders are curated, not
  // alphabetical (live read 2026-11-24) — sort those two facets by
  // these lists; every other facet stays alphabetical.
  const WIDTH_ORDER = ["Extra fin", "Fin", "Large", "Extra large"];
  const UNIVERSE_ORDER = ["Ceintures à composer 13 mm", "Ceintures à composer 24 mm", "Ceintures à composer 32 mm", "Ceintures", "Bandes seules"];
  const inOrder = (opts: { value: string; count: number }[], order: string[]) => [...opts].sort((a, b) => (order.indexOf(a.value) === -1 ? 99 : order.indexOf(a.value)) - (order.indexOf(b.value) === -1 ? 99 : order.indexOf(b.value)));
  const secCategory: FSection | null = base.length ? { key: "category", title: "Catégorie", kind: "checks", group: "category", options: countBy((p) => catVal(p)) } : null;
  const secLine: FSection | null = countBy((p) => p.line).length ? { key: "line", title: isRTWPage ? "Collection" : "Ligne", kind: "checks", group: "line", options: countBy((p) => p.line) } : null;
  const secMaterial: FSection | null = countBy((p) => matVal(p)).length ? { key: "material", title: "Matière", kind: "checks", group: "material", options: countBy((p) => matVal(p)) } : null;
  const secModelSize: FSection | null = countBy((p) => p.modelSize).length ? { key: "modelsize", title: "Taille", kind: "checks", group: "modelSize", options: countBy((p) => p.modelSize) } : null;
  const secFinish: FSection | null = countBy((p) => finishVal(p)).length ? { key: "finish", title: "Finition métallique", kind: "checks", group: "finish", options: countBy((p) => finishVal(p)) } : null;
  const secSize: FSection | null = sizeOpts.length ? { key: "size", title: "Taille", kind: "size", group: "size", options: sizeOpts } : null;
  const secColor: FSection | null = colorOpts.length ? { key: "color", title: "Couleur", kind: "color", group: "color", options: colorOpts } : null;
  // Belts-only facets (verified facet JSON): Width buckets from the mm
  // modelSize; Personalize "Yes" for belt kits; Universe kit-width/complete.
  const secWidth: FSection | null = countBy((p) => beltWidthBucket(p)).length ? { key: "width", title: "Largeur", kind: "checks", group: "width", options: inOrder(countBy((p) => beltWidthBucket(p)), WIDTH_ORDER) } : null;
  const secPersonalize: FSection | null = countBy((p) => isConfigProduct(p) ? "Oui" : "").length ? { key: "personalize", title: "Personnaliser", kind: "checks", group: "personalize", options: countBy((p) => isConfigProduct(p) ? "Oui" : "") } : null;
  const secUniverse: FSection | null = countBy((p) => universeVal(p)).length ? { key: "universe", title: "Univers", kind: "checks", group: "universe", options: inOrder(countBy((p) => universeVal(p)), UNIVERSE_ORDER) } : null;
  const secPrice: FSection | null = priceHi - priceLo >= 50 ? { key: "price", title: "Prix", kind: "price", options: [] } : null;
  const secSort: FSection = { key: "sort", title: "Trier par", kind: "sort", options: [] };
  const sections: FSection[] = [];
  const pushSec = (s: FSection | null) => { if (s) sections.push(s); };
  // Facet order per category — live extraction §F (belts: Available
  // online, Category, Metallic finish, Width, Personalize, Color, Size,
  // Price, Universe, Line, Sort by; men's shoes: Line, Material, Size,
  // Category, Universe, Color, Price, Sort by). "Available online" is the
  // switch rendered at the very top of the drawer, before the sections;
  // Sort by is a section inside the drawer and stays last. Other pages
  // keep their existing order.
  if (isBeltsPage || isBeltsPageLive) { pushSec(secCategory); pushSec(secFinish); pushSec(secUniverse); pushSec(secLine); pushSec(secColor); pushSec(secSize); pushSec(secPrice); pushSec(secPersonalize); pushSec(secWidth); pushSec(secSort); }
  else if (isMensShoesPage) { pushSec(secLine); pushSec(secMaterial); pushSec(secSize); pushSec(secCategory); pushSec(secUniverse); pushSec(secColor); pushSec(secPrice); pushSec(secSort); }
  else if (isRTWPage) { pushSec(secLine); pushSec(secSize); pushSec(secCategory); pushSec(secMaterial); pushSec(secColor); pushSec(secPrice); pushSec(secSort); }
  else if (isBagsPage) { pushSec(secCategory); pushSec(secLine); pushSec(secMaterial); pushSec(secModelSize); pushSec(secFinish); pushSec(secColor); pushSec(secPrice); pushSec(secSort); }
  else if (isShoesPage) { pushSec(secLine); pushSec(secMaterial); pushSec(secSize); pushSec(secColor); pushSec(secPrice); pushSec(secSort); }
  else { pushSec(secCategory); pushSec(secLine); pushSec(secMaterial); pushSec(secModelSize); pushSec(secSize); pushSec(secFinish); pushSec(secColor); pushSec(secPrice); pushSec(secSort); }
  const openSection = sections.some((s) => s.key === openKey) ? openKey : "";

  const quickBuyOn = /sneaker/.test(subLow);

  // Editorial text interludes inside the unfiltered grid, as on
  // hermes.com — TEXT-ONLY tiles (heading + line, no image, no link).
  // Positions are 1-based PRODUCT positions in the page's sorted order
  // (subPos on men's RTW sub-pages, fwPos on the FW collection page,
  // slgPos on SLG pages); inserts never shift later insert positions.
  // Copy is verbatim from the extraction files (SLG: slg-subcats-
  // results.json + the parent page's own fetch; men's RTW: mens-rtw-
  // results.json editorial_inserts), positions verified against the
  // original's indexed page text where available (Wallets 9/31, To Go
  // 8). The wide IMAGE tile stays removed everywhere: the original's
  // Shoes page has NO editorial tile at all (its "Light on your feet"
  // tile was invented), the Belts page has no image tile, and the Bags
  // page's two real wide tiles ("The goldsmith's touch" + "City style",
  // heading + italic subtext BELOW the photo + DISCOVER) cannot be wired
  // yet — their image URLs do not expose in the browser (lazy-load
  // placeholder). The invented AI-photo wide tile + the invented "Ready
  // to carry" text tile are gone.
  type EdInsert = { after: number; title: string; body: string; img?: string; imgMo?: string; col?: number };
  // France conversion (Stage B): the US editorial inserts are dropped —
  // the France insert titles/bodies are unverified (STAGE-B-REMAINDER.md G2).
  const edInserts: EdInsert[] = [];
  type GridItem = { kind: "product"; p: Product; tileKey?: string } | { kind: "video"; p: Product; tileKey?: string } | { kind: "text"; title: string; body: string; imgDesktop?: string; imgMo?: string; col?: number };
  const gridItems: GridItem[] = [];
  // The Fall-Winter collection page carries NO editorial tiles on the
  // original (verified in its first 120 products). Every other page
  // with inserts shows them only unfiltered + relevance-sorted.
  const isFallWinterPage = isRTWPage && (subLow === "fall-winter 2026 collection" || subLow === "fall-winter 2026");
  const showEdInserts = !filtersActive && sort === "relevance" && !isFallWinterPage && edInserts.length > 0;
  gridList.slice(0, visible).forEach((p, i) => {
    // Fall-Winter video tiles: the 6 tile-video products render as wide
    // autoplay video tiles instead of photo tiles (original behaviour).
    // Home colourway tiles (2026-11-15): duplicate rows need a unique
    // React key — the live tile position — or the grid drops repeats.
    const tileKey = undefined;
    if (isFallWinterPage && FW_VIDEO_TILE_IDS.has(p.id)) gridItems.push({ kind: "video", p, tileKey });
    else gridItems.push({ kind: "product", p, tileKey });
    if (showEdInserts) for (const ins of edInserts) if (ins.after === i + 1) gridItems.push({ kind: "text", title: ins.title, body: ins.body, imgDesktop: ins.img, imgMo: ins.imgMo, col: ins.col });
    // Women's Bags iconic block (Group 11, 2026-11-18): the original's
    // Birkin / Constance / Kelly "Discover" block sits BETWEEN #8 and
    // #9 — a feature tile for the Bel-Il bag (#9) + three Discover
    // links. It is a full-width row, not a text tile, so it has its
    // own GridItem kind. Same showEdInserts gate as the text inserts
    // (unfiltered + relevance-sorted).
  });

  // SLG parent filter cards — the original's 5 subcategory cards under
  // the title, each with its first product's photo, label and count.
  // Counts are the ORIGINAL's live filter-view counts, re-read on the
  // original's SLG parent page 2026-11-20 (To Go 59, Wallets 170, Card
  // holders 89, Pouches and cases 40, Customizable 2) — these are the
  // filter-view counts, NOT the dedicated-page totals: the sub-pages
  // they link to show the dedicated totals. (2026-11-19 read was To Go
  // 59, Wallets 171, Card holders 91, Pouches and cases 41. The Card
  // holders filtered view itself read [89] on 2026-11-20 while its
  // sub-tile showed [90]; the filtered view is the ground truth.)
  const SLG_CARDS: { label: string; count: number; view: View; first: Product | undefined }[] = [
    { label: "To Go wallets", count: 59, view: { t: "category", cat: "leather", sub: "To Go wallets" }, first: base.find((p) => p.fineSub === "To Go wallets" && p.slgPos === 1) },
    { label: "Wallets", count: 170, view: { t: "category", cat: "leather", sub: "Wallets" }, first: base.find((p) => p.fineSub === "Wallets" && p.slgPos === 1) },
    { label: "Card holders", count: 89, view: { t: "category", cat: "leather", sub: "Card holders" }, first: base.find((p) => p.fineSub === "Card holders" && p.slgPos === 1) },
    { label: "Pouches and cases", count: 40, view: { t: "category", cat: "leather", sub: "Pouches and cases" }, first: base.find((p) => p.fineSub === "Pouches and cases" && p.slgPos === 1) },
    { label: "Customizable", count: 2, view: { t: "category", cat: "leather", sub: "Customizable" }, first: base.find((p) => /customizable/i.test(p.name)) },
  ];
  // SLG theme carousel slides (2026-11-15) — the original's 5 themes in
  // order: Bags and clutches, Gold Jewelry, Shoes, Belts, Scarves,
  // shawls and stoles. No verified hermesedito editorial image URLs
  // exist for these slides (the category text fetches list the links
  // but no image URLs, and the homepage content API is homepage-only),
  // so each slide uses the first Hermes-CDN product photo of its theme
  // — a real original photo, not an invented image. (The original's
  // Card holders carousel shows "Ties" as the 5th card instead of
  // Scarves; the clone has no Ties category page, so Scarves stands
  // there — flagged, not silently changed.)
  const slgThemes: ThemeSlide[] = (() => {
    if (!isSlgParent && !isSlgSub) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Shoes", view: { t: "category", cat: "women", sub: "Shoes" }, match: (p) => p.category === "women" && p.subcategory === "Shoes" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.subcategory === "Belts" },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
    ];
    return defs.map((d) => {
      const rep = products.find((p) => d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Home theme carousel slides (2026-11-15) — the original's 5
  // cross-universe cards in order: Small leather goods, Rider,
  // Horizons Ateliers, Jewelry, Timepieces. No verified hermesedito
  // editorial image URLs exist for these slides (the category text
  // fetches list the links but no image URLs, and the homepage
  // content API is homepage-only), so each slide uses the first
  // Hermes-CDN product photo of its theme — a real original photo,
  // not an invented image. (FLAGGED: the original's exact
  // destinations for Rider / Horizons Ateliers were not captured in
  // home-page-findings.json — Rider links to the Equestrian universe
  // page, Horizons Ateliers to the About page, the closest existing
  // pages in the clone.)
  const homeThemes: ThemeSlide[] = (() => {
    if (!isHomePage) return [];
    // Home rebuild (2026-11-18): the original's 5 cross-universe cards
    // in the same order as the artliving page's (Small leather goods,
    // Rider, Horizons Ateliers, Jewelry, Timepieces) — these use the
    // REAL hermesedito editorial images (the same 10 URLs as
    // homeArtThemes, all HEAD-verified 200 on 2026-11-18), not the
    // product-photo stand-ins the Home parent used before. Destinations
    // verified from THIS page's own live carousel hrefs (2026-11-18):
    // Rider → the dedicated Rider sub-page, Timepieces → the dedicated
    // Timepieces page (both exist in the clone); Horizons Ateliers is a
    // content page the clone does not have, so it keeps the {t:"about"}
    // fallback; Small leather goods → the SLG parent, Jewelry → the
    // Jewelry parent.
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; imgMo: string; imgDesktop: string; view: View }[] = [
      { label: "Small leather goods", imgMo: `${base}LV1HOME-P1_34`, imgDesktop: `${base}LV1HOME-P1_169`, view: { t: "category", cat: "leather", sub: "Small leather goods" } },
      { label: "Rider", imgMo: `${base}LV1HOME-cavalier-3-4-P2`, imgDesktop: `${base}LV1HOME-cavalier-P2`, view: { t: "category", cat: "equestrian", sub: "Rider" } },
      { label: "Horizons Ateliers", imgMo: `${base}LV1HOME-HERMES_HORIZON_2_03_CMJN-P3`, imgDesktop: `${base}LV1HOME-HERMES_HORIZON_1_03_CMJN-P3`, view: { t: "about" } },
      { label: "Jewelry", imgMo: `${base}LV1HOME-bij-argent-3_4-P4`, imgDesktop: `${base}LV1HOME-bij-argent-16_9-P4`, view: { t: "category", cat: "jewelry" } },
      { label: "Timepieces", imgMo: `${base}LV1HOME-horlo-homme-3_4_P5`, imgDesktop: `${base}LV1HOME-horlo-homme-16_9_P5_NEW`, view: { t: "category", cat: "watches", sub: "Timepieces" } },
    ];
    return defs.map((d) => ({ label: d.label, imgMo: d.imgMo, imgDesktop: d.imgDesktop, view: d.view }));
  })();

  // Home and Art of living theme carousel slides (Group 8, 2026-11-18)
  // — the original's 5 cross-universe cards in the SAME order as the
  // Home parent's (Small leather goods, Rider, Horizons Ateliers,
  // Jewelry, Timepieces), verified from this page's SSR category blob
  // (stopBouncing). Unlike the Home parent's slides (product-photo
  // stand-ins — no verified hermesedito URLs existed then), these use
  // the REAL hermesedito editorial images from the SSR blob (all 10
  // URLs HEAD-verified 200 on 2026-11-18): desktop 16:9 and mobile 3:4.
  // Destinations are the original's own token paths: Rider and
  // Timepieces link to their dedicated pages (the Home parent's
  // approximations link to the Equestrian / Watches parents instead —
  // flagged, not changed here). Horizons Ateliers has no content page
  // in the clone, so it falls back to the About page (same as the Home
  // parent).
  const homeArtThemes: ThemeSlide[] = (() => {
    if (!isHomeArtPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; imgMo: string; imgDesktop: string; view: View }[] = [
      { label: "Small leather goods", imgMo: `${base}LV1HOME-P1_34`, imgDesktop: `${base}LV1HOME-P1_169`, view: { t: "category", cat: "leather", sub: "Small leather goods" } },
      { label: "Rider", imgMo: `${base}LV1HOME-cavalier-3-4-P2`, imgDesktop: `${base}LV1HOME-cavalier-P2`, view: { t: "category", cat: "equestrian", sub: "Rider" } },
      { label: "Horizons Ateliers", imgMo: `${base}LV1HOME-HERMES_HORIZON_2_03_CMJN-P3`, imgDesktop: `${base}LV1HOME-HERMES_HORIZON_1_03_CMJN-P3`, view: { t: "about" } },
      { label: "Jewelry", imgMo: `${base}LV1HOME-bij-argent-3_4-P4`, imgDesktop: `${base}LV1HOME-bij-argent-16_9-P4`, view: { t: "category", cat: "jewelry" } },
      { label: "Timepieces", imgMo: `${base}LV1HOME-horlo-homme-3_4_P5`, imgDesktop: `${base}LV1HOME-horlo-homme-16_9_P5_NEW`, view: { t: "category", cat: "watches", sub: "Timepieces" } },
    ];
    return defs.map((d) => ({ label: d.label, imgMo: d.imgMo, imgDesktop: d.imgDesktop, view: d.view }));
  })();

  // Petit h theme carousel slides (Group 12, 2026-11-18) — the
  // original's 5 cross-universe cards in order: Tableware, Fashion
  // jewelry, Decorative objects and games, Charms, Horizons Ateliers,
  // verified from the petit-h page's SSR category blob
  // (petit-h-live-ssr-2026-11-18.html, captured 2026-11-18; the live
  // text fetch shows only the paragraph, no carousel links). All 10
  // hermesedito image URLs HEAD-verified 200 on 2026-11-18: mobile
  // 3:4 (the <1024px srcset) and desktop 16:9 (the 1024px+ srcset).
  // Destinations are the original's own hrefs: Tableware →
  // /us/en/category/home/tableware/; Fashion jewelry →
  // /us/en/category/women/fashion-jewelry/; Decorative objects and
  // games → /us/en/category/home/objects/; Charms →
  // /us/en/category/leather-goods/accessories/charms/; Horizons
  // Ateliers is a content page the clone does not have, so it falls
  // back to the About page (same as Home/artliving).
  const petitHThemes: ThemeSlide[] = (() => {
    if (!isPetitHPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; imgMo: string; imgDesktop: string; view: View }[] = [
      { label: "Tableware", imgMo: `${base}HOME-PETITH-069001P_-65-3x4-P1`, imgDesktop: `${base}HOME-PETITH-069001P-Tea%20time%2016x9-P1`, view: { t: "category", cat: "home", sub: "Tableware" } },
      { label: "Fashion jewelry", imgMo: `${base}HOME-PETITH-STACKING%2026_1649V2-P2`, imgDesktop: `${base}HOME-PETITH-306324F%20N3_worn_3V2-P2`, view: { t: "category", cat: "fashion-jewelry" } },
      { label: "Decorative objects and games", imgMo: `${base}HOME-PETITH-333292M%2001_019-3x4-P3`, imgDesktop: `${base}HOME-PETITH-333292M%2001_worn_3-P3`, view: { t: "category", cat: "home", sub: "Decorative objects and games" } },
      { label: "Charms", imgMo: `${base}HOME-PETITH-GRISGRIS_0042_v3-P4`, imgDesktop: `${base}HOME-PETITH-GRISGRIS_0038_v1b-P4`, view: { t: "category", cat: "leather", sub: "Charms" } },
      { label: "Horizons Ateliers", imgMo: `${base}HOME-PETITH-HERMES_HORIZON_2_03_CMJN-P5`, imgDesktop: `${base}HOME-PETITH-169-P5`, view: { t: "about" } },
    ];
    return defs.map((d) => ({ label: d.label, imgMo: d.imgMo, imgDesktop: d.imgDesktop, view: d.view }));
  })();

  // Gifts theme carousel slides (2026-11-16) — the original's 5
  // cross-universe cards in order: Fashion jewelry, Silk scarves and
  // accessories, Hair accessories, Small leather goods, Decorative
  // objects and games. No verified hermesedito editorial image URLs
  // exist for these slides (the category text fetches list the links
  // but no image URLs, and the homepage content API is homepage-only),
  // so each slide uses the first Hermes-CDN product photo of its theme
  // — a real original photo, not an invented image. The Hair
  // accessories slide uses a real hair-accessory photo (the 26 hair
  // rows carry hairPos since 2026-11-16); and the Decorative objects
  // slide prefers a games-named home product (e.g. a change tray) but
  // falls back to any home Decor photo. Each slide gets a distinct photo.
  const giftsThemes: ThemeSlide[] = (() => {
    // Group 9 (2026-11-18): the parent + women/children/dogs sub-pages
    // reuse the parent's 5 themes — the first theme ("Fashion jewelry")
    // is verified on the women and men pages (live reads, "1 of 5").
    // Sweep 2026-11-19: Gifts men shows DIFFERENT themes (live read:
    // Fashion jewelry, Ties, Sneakers, Timepieces, Office and writing),
    // so men has its own giftMenThemes def below and is excluded here.
    if (!isGiftsPage && !isGiftWomenPage && !isGiftChildPage && !isGiftDogsPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean; pick?: () => Product | undefined }[] = [
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Silk scarves and accessories", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Hair accessories", view: { t: "category", cat: "women", sub: "Hair accessories" }, match: (p) => p.hairPos !== undefined },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Decorative objects and games", view: { t: "category", cat: "home" }, match: (p) => p.category === "home" && p.subcategory === "Decor", pick: () => products.find((p) => p.category === "home" && /poker|chess|backgammon|game|change tray/i.test(p.name) && productImageFor(p).startsWith("https://assets.hermes.com")) ?? products.find((p) => p.category === "home" && p.subcategory === "Decor" && productImageFor(p).startsWith("https://assets.hermes.com")) },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.pick ? d.pick() : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Gifts men theme carousel slides (sweep 2026-11-19) — the original's
  // 5 cross-universe cards for /gifts/gifts-for-men/, in order, verified
  // from the live read: Fashion jewelry, Ties, Sneakers, Timepieces,
  // Office and writing. Same product-photo stand-in pattern as
  // giftsThemes (no verified hermesedito URLs for these slides).
  const giftMenThemes: ThemeSlide[] = (() => {
    if (!isGiftMenPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Ties", view: { t: "category", cat: "men", sub: "Ties, bow ties and pocket squares" }, match: (p) => p.tiePos !== undefined },
      { label: "Sneakers", view: { t: "category", cat: "men", sub: "Sneakers" }, match: (p) => /sneaker/i.test(p.name) },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Office and writing", view: { t: "category", cat: "home", sub: "Office and writing" }, match: (p) => p.officePos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Watches Women / Men theme carousel slides (Group 9, 2026-11-18)
  // — the original's 5 cross-universe cards per page, in order,
  // verified from the live category page text fetches (the link lists
  // after the tile grid). Women: Scarves, shawls and stoles; Bags and
  // clutches; Gold Jewelry; Small leather goods; Decorative objects
  // and games. Men: Ties and scarves; Jewelry; Bags and clutches;
  // Small leather goods; Luggage. No verified hermesedito editorial
  // image URLs exist for these slides (same as the Gifts carousel),
  // so each slide uses the first Hermes-CDN product photo of its
  // theme — a real original photo, not an invented image.
  const watchWomenThemes: ThemeSlide[] = (() => {
    if (!isWatchWomenPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean; pick?: () => Product | undefined }[] = [
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Decorative objects and games", view: { t: "category", cat: "home", sub: "Decorative objects and games" }, match: (p) => p.category === "home" && p.subcategory === "Decor", pick: () => products.find((p) => p.category === "home" && /poker|chess|backgammon|game|change tray/i.test(p.name) && productImageFor(p).startsWith("https://assets.hermes.com")) ?? products.find((p) => p.category === "home" && p.subcategory === "Decor" && productImageFor(p).startsWith("https://assets.hermes.com")) },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.pick ? d.pick() : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const watchMenThemes: ThemeSlide[] = (() => {
    if (!isWatchMenPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Ties and scarves", view: { t: "category", cat: "men", sub: "Ties and scarves" }, match: (p) => p.category === "men" && p.tiePos !== undefined },
      { label: "Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      // Luggage must match on luggagePos: NO catalogue row has subcategory
      // "Luggage" (the 48 Luggage-page rows carry subcategories Bags and
      // clutches / Key rings / Small leather goods), so the old subcategory
      // match never found a rep photo and the slide was filtered out
      // (Group 9 follow-up, 2026-11-18).
      { label: "Luggage", view: { t: "category", cat: "leather", sub: "Luggage" }, match: (p) => p.luggagePos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Group 10 (2026-11-18): Jewelry Men / women's T-shirts /
  // women's Knitwear theme carousel slides — the original's 5
  // cross-universe cards per page, in order, verified from the live
  // category page text fetches (the link lists after the tile grid).
  // Jewelry Men: Belts; Timepieces; Scarves; Small leather goods;
  // Ready-to-wear. T-shirts: Tech universe; Blankets and pillows;
  // Sneakers; Fashion jewelry; Sports and Outdoor. Knitwear:
  // Knitwear; Make-up; Bags and clutches; Silk scarves and
  // accessories; Gold Jewelry. No verified hermesedito editorial
  // image URLs exist for these slides (same as the Gifts carousel),
  // so each slide uses the first Hermes-CDN product photo of its
  // theme — a real original photo, not an invented image. Matches
  // use position fields where one exists (Group 9 follow-up lesson:
  // a subcategory match can never fire when no row carries it).
  const jewelryMenThemes: ThemeSlide[] = (() => {
    if (!isJewelryMenPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Scarves", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const tshirtThemes: ThemeSlide[] = (() => {
    if (!isWomensTshirtsPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Tech universe", view: { t: "category", cat: "home", sub: "Tech universe" }, match: (p) => p.techPos !== undefined },
      { label: "Blankets and pillows", view: { t: "category", cat: "home", sub: "Blankets and pillows" }, match: (p) => p.textilesPos !== undefined },
      { label: "Sneakers", view: { t: "category", cat: "women", sub: "Sneakers" }, match: (p) => /sneaker/i.test(p.name) },
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Sports and Outdoor", view: { t: "category", cat: "home", sub: "Sports and outdoor" }, match: (p) => p.sportsPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const knitwearThemes: ThemeSlide[] = (() => {
    if (!isWomensKnitwearPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Knitwear", view: { t: "category", cat: "women", sub: "Knitwear and twillaines" }, match: (p) => p.knitPos !== undefined },
      { label: "Make-up", view: { t: "category", cat: "fragrances", sub: "Make-up" }, match: (p) => p.mkPos !== undefined },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Silk scarves and accessories", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Group 11 (2026-11-18): Scarves / Fine jewelry / Bags (parent +
  // women's) / Women's Shoes theme carousel slides — the original's 5
  // cross-universe cards per page, in order, verified from the live
  // category page text fetches (the link lists after the tile grid).
  // Scarves: Shoes; Hats and gloves; Fashion jewelry; Leather goods;
  // Belts. Fine jewelry: Bags and clutches; Timepieces; Ready-to-wear;
  // Hats and gloves; Small leather goods. Bags (both pages): Small
  // leather goods; Timepieces; Ready-to-wear; Gold Jewelry; Scarves,
  // shawls and stoles. Shoes: Bags and clutches; Scarves, shawls and
  // stoles; Ready-to-wear; Small leather goods; Jewelry. No verified
  // hermesedito editorial image URLs exist for these slides (same as
  // the Gifts carousel), so each slide uses the first Hermes-CDN
  // product photo of its theme — a real original photo, not an
  // invented image. Matches use position fields where one exists
  // (Group 9 follow-up lesson: a subcategory match can never fire
  // when no row carries it).
  const scarvesThemes: ThemeSlide[] = (() => {
    if (!isWomensScarvesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Shoes", view: { t: "category", cat: "women", sub: "Shoes" }, match: (p) => p.shoePos !== undefined },
      { label: "Hats and gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Leather goods", view: { t: "category", cat: "leather" }, match: (p) => p.category === "leather" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Spring-Summer 2027 theme carousel slides (sweep 2026-11-19) — the
  // original's 5 cross-universe cards, in order, verified from the live
  // read: Sandals, Hats and gloves, Beach, Twilly and other small
  // formats, Make-up. Same product-photo stand-in pattern as
  // scarvesThemes (no verified hermesedito URLs for these slides).
  const ssThemes: ThemeSlide[] = (() => {
    if (!isSpringSummerPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Sandals", view: { t: "category", cat: "women", sub: "Sandals" }, match: (p) => /sandal/i.test(p.name) },
      { label: "Hats and gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
      { label: "Beach", view: { t: "category", cat: "home", sub: "Beach" }, match: (p) => p.beachPos !== undefined },
      { label: "Twilly and other small formats", view: { t: "category", cat: "women", sub: "Twilly and other small formats" }, match: (p) => p.twillyPos !== undefined },
      { label: "Make-up", view: { t: "category", cat: "fragrances", sub: "Make-up" }, match: (p) => p.mkPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Women Ready-to-wear theme carousel slides (sweep 2026-11-19) — the
  // original's 5 cross-universe cards, in order, verified from the live
  // read: Small leather goods, Belts, Loafers and mules, Fashion
  // jewelry, Hats and gloves. Same product-photo stand-in pattern.
  // (The Fall-Winter def carries the same 5 labels but must NOT be
  // reused: its images are Fall-Winter PAP_F_LV2_* editorial shots.)
  const wRtwThemes: ThemeSlide[] = (() => {
    if (!isWomensRtwPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
      { label: "Loafers and mules", view: { t: "category", cat: "women", sub: "Loafers and mules" }, match: (p) => /loafer/i.test(p.name) },
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Hats and gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Watches parent theme carousel slides (sweep 2026-11-19) — the
  // original's 5 cross-universe cards, in order, verified from the live
  // read: Scarves, shawls and stoles, Bags and clutches, Jewelry, Small
  // leather goods, Decorative objects and games. Same product-photo
  // stand-in pattern. (watchWomenThemes is close but NOT reusable: its
  // 3rd label is "Gold Jewelry" and its destinations are the women's set.)
  const watchesThemes: ThemeSlide[] = (() => {
    if (!isWatchesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean; pick?: () => Product | undefined }[] = [
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Decorative objects and games", view: { t: "category", cat: "home" }, match: (p) => p.category === "home" && p.subcategory === "Decor", pick: () => products.find((p) => p.category === "home" && /poker|chess|backgammon|game|change tray/i.test(p.name) && productImageFor(p).startsWith("https://assets.hermes.com")) ?? products.find((p) => p.category === "home" && p.subcategory === "Decor" && productImageFor(p).startsWith("https://assets.hermes.com")) },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.pick ? d.pick() : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const fineJewelryThemes: ThemeSlide[] = (() => {
    if (!(cat === "jewelry" && !sub)) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined },
      { label: "Hats and gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Fashion jewelry theme carousel slides — the original's 5 cross-universe cards in order: Shoes, Belts, Twilly and other small formats, Hats and gloves, Silk scarves and accessories (fashion-jewelry-live-full-2026-11-19.txt lines 6-7 + live text fetch 2026-11-19). No verified hermesedito editorial image URLs exist for these slides (the text fetch exposes only product photos), so each slide uses the first Hermes-CDN product photo of its theme — the documented slgThemes pattern (App.tsx:3512), a real original photo, not an invented image. Rep rows as of this data.ts (verified via the real productImageFor): Shoes id2611 Joy 70 sandal, Belts id13 Kelly Pocket 18 belt, Twilly id26 Turf, Les Courses Twilly, Hats and gloves id6621 Lisie beanie (id411 bucket hat is a local webp, skipped), Scarves id25 Colliers et Laisses pour Chiens scarf 90; all five URLs HEAD-verified 200.
  const fashJewelryThemes: ThemeSlide[] = (() => {
    if (!isFashionJewelryParentPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Shoes", view: { t: "category", cat: "women", sub: "Shoes" }, match: (p) => p.category === "women" && p.subcategory === "Shoes" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.subcategory === "Belts" },
      { label: "Twilly and other small formats", view: { t: "category", cat: "women", sub: "Twilly and other small formats" }, match: (p) => p.twillyPos !== undefined },
      { label: "Hats and gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
      { label: "Silk scarves and accessories", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
    ];
    return defs.map((d) => {
      const rep = products.find((p) => d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Sweep Wave 2 (2026-11-19) — theme carousel slides for the drifted
  // pages, each the original's 5 cross-universe cards in order, verified
  // from the 2026-11-19 live category page reads. Same product-photo
  // stand-in pattern as slgThemes (no verified hermesedito editorial
  // image URLs exist for these slides): each slide uses the first
  // Hermes-CDN product photo of its theme — a real original photo, not
  // an invented image. The Horizons Ateliers slide reuses the verified
  // hermesedito universe images from homeThemes (same universe, same
  // URLs, HEAD-verified) since no product represents that universe.
  // Destinations are the closest clone page where the exact filtered
  // view does not exist (noted per slide below).
  const beachThemes: ThemeSlide[] = (() => {
    if (!isBeachPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Sports and Outdoor", view: { t: "category", cat: "home", sub: "Sports and outdoor" }, match: (p) => p.sportsPos !== undefined },
      { label: "Hats and Gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
      { label: "Gifts for Women", view: { t: "category", cat: "gifts", sub: "for women" }, match: (p) => p.giftWomenPos !== undefined },
      { label: "Sandals", view: { t: "category", cat: "women", sub: "Sandals" }, match: (p) => /sandal/i.test(p.name) },
      { label: "Make-up", view: { t: "category", cat: "fragrances", sub: "Make-up" }, match: (p) => p.mkPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const casesThemes: ThemeSlide[] = (() => {
    if (!isCasesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined },
      { label: "Make-up", view: { t: "category", cat: "fragrances", sub: "Make-up" }, match: (p) => p.mkPos !== undefined },
      { label: "Pouches and cases", view: { t: "category", cat: "leather", sub: "Pouches and cases" }, match: (p) => p.fineSub === "Pouches and cases" },
      { label: "Cashmere shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" && /shawl|stole/i.test(p.name) },
      { label: "Children and baby", view: { t: "category", cat: "home", sub: "Children and baby" }, match: (p) => p.childPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const chainedAncreThemes: ThemeSlide[] = (() => {
    if (!isChainedAncrePage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      // No standalone Silver Jewelry page exists in the clone; the slide
      // links to the Jewelry parent (Gold Jewelry page) and its rep photo
      // is a silver-named fine-jewelry row.
      { label: "Silver Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" && /silver/i.test(p.name) },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const collectionsThemes: ThemeSlide[] = (() => {
    if (!isCollectionsPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      // No standalone Silver Jewelry page exists in the clone; the slide
      // links to the Jewelry parent (Gold Jewelry page) and its rep photo
      // is a silver-named fine-jewelry row.
      { label: "Silver Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" && /silver/i.test(p.name) },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const charmsThemes: ThemeSlide[] = (() => {
    if (!isCharmsPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Suitcases and travel bags", view: { t: "category", cat: "leather", sub: "Suitcases and travel bags" }, match: (p) => p.suitPos !== undefined },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Women's bags and clutches", view: { t: "category", cat: "leather", sub: "Women's bags and clutches" }, match: (p) => p.wBagPos !== undefined },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Hats and gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const dressesThemes: ThemeSlide[] = (() => {
    if (!isDressesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Make-up", view: { t: "category", cat: "fragrances", sub: "Make-up" }, match: (p) => p.mkPos !== undefined },
      { label: "Pumps", view: { t: "category", cat: "women", sub: "Pumps" }, match: (p) => /pump/i.test(p.name) },
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const equestrianThemes: ThemeSlide[] = (() => {
    if (!isEquestrianPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; view: View; match: (p: Product) => boolean; imgMo?: string; imgDesktop?: string }[] = [
      { label: "Women's bags and clutches", view: { t: "category", cat: "leather", sub: "Women's bags and clutches" }, match: (p) => p.wBagPos !== undefined },
      { label: "Boots and ankle boots", view: { t: "category", cat: "women", sub: "Shoes" }, match: (p) => p.category === "women" && p.subcategory === "Shoes" && /boot/i.test(p.name) },
      { label: "Sports and Outdoor", view: { t: "category", cat: "home", sub: "Sports and outdoor" }, match: (p) => p.sportsPos !== undefined },
      // No standalone women's Coats page exists in the clone; the slide
      // links to Women's ready-to-wear and its rep photo is a coat/parka.
      { label: "Coats and parkas", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined && /coat|parka/i.test(p.name) },
      { label: "Horizons Ateliers", view: { t: "about" }, match: () => false, imgMo: `${base}LV1HOME-HERMES_HORIZON_2_03_CMJN-P3`, imgDesktop: `${base}LV1HOME-HERMES_HORIZON_1_03_CMJN-P3` },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.imgMo ? undefined : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = d.imgMo ?? (rep ? productImageFor(rep) : "");
      return { label: d.label, imgMo: d.imgMo ?? img, imgDesktop: d.imgDesktop ?? img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const eyesThemes: ThemeSlide[] = (() => {
    if (!isEyesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Cases and bath linens", view: { t: "category", cat: "home", sub: "Cases and bath linens" }, match: (p) => p.casesPos !== undefined },
      { label: "Fashion rings", view: { t: "category", cat: "fashion-jewelry", sub: "rings" }, match: (p) => p.category === "fashion-jewelry" && p.subcategory === "Rings" },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Gifts for women", view: { t: "category", cat: "gifts", sub: "for women" }, match: (p) => p.giftWomenPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const furnitureThemes: ThemeSlide[] = (() => {
    if (!isFurnPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; view: View; match: (p: Product) => boolean; imgMo?: string; imgDesktop?: string }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Rider", view: { t: "category", cat: "equestrian", sub: "Rider" }, match: (p) => p.riderPos !== undefined },
      { label: "Horizons Ateliers", view: { t: "about" }, match: () => false, imgMo: `${base}LV1HOME-HERMES_HORIZON_2_03_CMJN-P3`, imgDesktop: `${base}LV1HOME-HERMES_HORIZON_1_03_CMJN-P3` },
      { label: "Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.imgMo ? undefined : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = d.imgMo ?? (rep ? productImageFor(rep) : "");
      return { label: d.label, imgMo: d.imgMo ?? img, imgDesktop: d.imgDesktop ?? img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Gifts for children / Gifts for dogs theme carousels (sweep
  // 2026-11-19) — the original's 5 cross-universe cards per page, in
  // order, verified from the live reads. The shared giftsThemes def does
  // NOT match either page (only its first label coincides), so each page
  // has its own def; the render chain branches to these BEFORE giftsThemes.
  const giftChildThemes: ThemeSlide[] = (() => {
    if (!isGiftChildPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Children and baby", view: { t: "category", cat: "home", sub: "Children and baby" }, match: (p) => p.childPos !== undefined },
      { label: "Cases and bath linens", view: { t: "category", cat: "home", sub: "Cases and bath linens" }, match: (p) => p.casesPos !== undefined },
      { label: "Silk scarves and accessories", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Hair accessories", view: { t: "category", cat: "women", sub: "Hair accessories" }, match: (p) => p.hairPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const giftDogsThemes: ThemeSlide[] = (() => {
    if (!isGiftDogsPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; view: View; match: (p: Product) => boolean; imgMo?: string; imgDesktop?: string }[] = [
      { label: "Office and writing", view: { t: "category", cat: "home", sub: "Office and writing" }, match: (p) => p.officePos !== undefined },
      { label: "Blankets and pillows", view: { t: "category", cat: "home", sub: "Blankets and pillows" }, match: (p) => p.textilesPos !== undefined },
      { label: "Equestrian", view: { t: "category", cat: "equestrian" }, match: (p) => p.eqPos !== undefined },
      { label: "Sports and Outdoor", view: { t: "category", cat: "home", sub: "Sports and outdoor" }, match: (p) => p.sportsPos !== undefined },
      { label: "Horizons Ateliers", view: { t: "about" }, match: () => false, imgMo: `${base}LV1HOME-HERMES_HORIZON_2_03_CMJN-P3`, imgDesktop: `${base}LV1HOME-HERMES_HORIZON_1_03_CMJN-P3` },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.imgMo ? undefined : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = d.imgMo ?? (rep ? productImageFor(rep) : "");
      return { label: d.label, imgMo: d.imgMo ?? img, imgDesktop: d.imgDesktop ?? img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const horseThemes: ThemeSlide[] = (() => {
    if (!isHorsePage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Blankets and pillows", view: { t: "category", cat: "home", sub: "Blankets and pillows" }, match: (p) => p.textilesPos !== undefined },
      { label: "Sports and Outdoor", view: { t: "category", cat: "home", sub: "Sports and outdoor" }, match: (p) => p.sportsPos !== undefined },
      { label: "Tableware", view: { t: "category", cat: "home", sub: "Tableware" }, match: (p) => p.tabPos !== undefined },
      { label: "Women's bags and clutches", view: { t: "category", cat: "leather", sub: "Women's bags and clutches" }, match: (p) => p.wBagPos !== undefined },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const luggageThemes: ThemeSlide[] = (() => {
    if (!isLuggagePage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Watches", view: { t: "category", cat: "watches" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined },
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const menFwThemes: ThemeSlide[] = (() => {
    if (!isMensFwPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Shirts", view: { t: "category", cat: "men", sub: "Shirts" }, match: (p) => p.fineSub === "Shirts" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
      { label: "Shoes", view: { t: "category", cat: "men", sub: "Shoes" }, match: (p) => p.menShoePos !== undefined },
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      // No standalone Apple Watch page exists in the clone; the slide
      // links to the Watches parent and its rep photo is an Apple Watch
      // Hermès case-and-band row.
      { label: "Apple Watch Hermès", view: { t: "category", cat: "watches" }, match: (p) => /apple watch/i.test(p.name) },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const menRtwThemes: ThemeSlide[] = (() => {
    if (!isMensRtwPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Shirts", view: { t: "category", cat: "men", sub: "Shirts" }, match: (p) => p.fineSub === "Shirts" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
      { label: "Shoes", view: { t: "category", cat: "men", sub: "Shoes" }, match: (p) => p.menShoePos !== undefined },
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      // No standalone Apple Watch page exists in the clone; the slide
      // links to the Watches parent and its rep photo is an Apple Watch
      // Hermès case-and-band row.
      { label: "Apple Watch Hermès", view: { t: "category", cat: "watches" }, match: (p) => /apple watch/i.test(p.name) },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const menScarvesThemes: ThemeSlide[] = (() => {
    if (!isMensScarvesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Boots and ankle boots", view: { t: "category", cat: "men", sub: "Shoes" }, match: (p) => p.menShoePos !== undefined && /boot/i.test(p.name) },
      { label: "Fashion jewelry", view: { t: "category", cat: "fashion-jewelry" }, match: (p) => p.category === "fashion-jewelry" },
      { label: "Hats and gloves", view: { t: "category", cat: "women", sub: "Hats and gloves" }, match: (p) => p.wAccPos !== undefined },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const officeThemes: ThemeSlide[] = (() => {
    if (!isOfficePage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; view: View; match: (p: Product) => boolean; imgMo?: string; imgDesktop?: string }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Gifts for children and babies", view: { t: "category", cat: "gifts", sub: "for children" }, match: (p) => p.giftChildPos !== undefined },
      { label: "Tech universe", view: { t: "category", cat: "home", sub: "Tech universe" }, match: (p) => p.techPos !== undefined },
      { label: "Horizons Ateliers", view: { t: "about" }, match: () => false, imgMo: `${base}LV1HOME-HERMES_HORIZON_2_03_CMJN-P3`, imgDesktop: `${base}LV1HOME-HERMES_HORIZON_1_03_CMJN-P3` },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.imgMo ? undefined : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = d.imgMo ?? (rep ? productImageFor(rep) : "");
      return { label: d.label, imgMo: d.imgMo ?? img, imgDesktop: d.imgDesktop ?? img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const readingThemes: ThemeSlide[] = (() => {
    if (!isReadingPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean; pick?: () => Product | undefined }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Decorative objects and games", view: { t: "category", cat: "home" }, match: (p) => p.category === "home" && p.subcategory === "Decor", pick: () => products.find((p) => p.category === "home" && /poker|chess|backgammon|game|change tray/i.test(p.name) && productImageFor(p).startsWith("https://assets.hermes.com")) ?? products.find((p) => p.category === "home" && p.subcategory === "Decor" && productImageFor(p).startsWith("https://assets.hermes.com")) },
      { label: "Office and writing", view: { t: "category", cat: "home", sub: "Office and writing" }, match: (p) => p.officePos !== undefined },
      { label: "Univers Tech", view: { t: "category", cat: "home", sub: "Tech universe" }, match: (p) => p.techPos !== undefined },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.pick ? d.pick() : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const suitcasesThemes: ThemeSlide[] = (() => {
    if (!isSuitcasesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Charms", view: { t: "category", cat: "leather", sub: "Charms" }, match: (p) => p.charmPos !== undefined },
      { label: "Tech universe", view: { t: "category", cat: "home", sub: "Tech universe" }, match: (p) => p.techPos !== undefined },
      // No standalone Men landing page exists in the clone; the slide
      // links to Men's ready-to-wear, the closest men's page.
      { label: "Men", view: { t: "category", cat: "men", sub: "Ready-to-wear" }, match: (p) => p.mRtwPos !== undefined },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const tablewareThemes: ThemeSlide[] = (() => {
    if (!isTablewarePage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; view: View; match: (p: Product) => boolean; imgMo?: string; imgDesktop?: string }[] = [
      { label: "Rider", view: { t: "category", cat: "equestrian", sub: "Rider" }, match: (p) => p.riderPos !== undefined },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Horizons Ateliers", view: { t: "about" }, match: () => false, imgMo: `${base}LV1HOME-HERMES_HORIZON_2_03_CMJN-P3`, imgDesktop: `${base}LV1HOME-HERMES_HORIZON_1_03_CMJN-P3` },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = d.imgMo ? undefined : products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = d.imgMo ?? (rep ? productImageFor(rep) : "");
      return { label: d.label, imgMo: d.imgMo ?? img, imgDesktop: d.imgDesktop ?? img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const textilesThemes: ThemeSlide[] = (() => {
    if (!isTextilesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Children and baby", view: { t: "category", cat: "home", sub: "Children and baby" }, match: (p) => p.childPos !== undefined },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined },
      { label: "Belts", view: { t: "category", cat: "women", sub: "Belts" }, match: (p) => p.beltPos !== undefined },
      { label: "Rider", view: { t: "category", cat: "equestrian", sub: "Rider" }, match: (p) => p.riderPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const timepiecesThemes: ThemeSlide[] = (() => {
    if (!isTimepiecesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      // The original lists "Scarves" twice: first the women's scarves
      // page, then the men's scarves page — kept as two distinct slides.
      { label: "Scarves", view: { t: "category", cat: "men", sub: "Scarves" }, match: (p) => p.menScarfPos !== undefined },
      // No standalone Men landing page exists in the clone; the slide
      // links to Men's ready-to-wear, the closest men's page.
      { label: "Men", view: { t: "category", cat: "men", sub: "Ready-to-wear" }, match: (p) => p.mRtwPos !== undefined },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const travelAccThemes: ThemeSlide[] = (() => {
    if (!isTravAccPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Charms", view: { t: "category", cat: "leather", sub: "Charms" }, match: (p) => p.charmPos !== undefined },
      { label: "Tech universe", view: { t: "category", cat: "home", sub: "Tech universe" }, match: (p) => p.techPos !== undefined },
      // No standalone Men landing page exists in the clone; the slide
      // links to Men's ready-to-wear, the closest men's page.
      { label: "Men", view: { t: "category", cat: "men", sub: "Ready-to-wear" }, match: (p) => p.mRtwPos !== undefined },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  // Ballet + Twilly theme carousel slides (Group 12, 2026-11-18) —
  // the original's 5 cross-universe cards per page, verified from the
  // saved SSR category HTML (women-ballet.html / women-twilly.html,
  // captured 2026-11-17; the live text fetches show only empty insert
  // slots, no carousel links). All 20 hermesedito image URLs
  // HEAD-verified 200 on 2026-11-18: mobile (_MO, the <1024px srcset)
  // and desktop (_DESKTOP, the 1024px+ srcset). Destinations are the
  // original's own hrefs, mapped to the closest clone page where the
  // exact filtered view does not exist: Ballet "Silk scarves and
  // accessories" → the Scarves page; Ballet "Ready-to-wear" → the
  // Fall-Winter 2026 collection page; Twilly "Fashion jewelry" → the
  // fashion-jewelry parent (the original's href is the earrings
  // filtered view). Before this fix both pages fell through to the
  // generic THEME_CARDS fallback (wrong content).
  const balletThemes: ThemeSlide[] = (() => {
    if (!isBalletPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; imgMo: string; imgDesktop: string; view: View }[] = [
      { label: "Leather goods", imgMo: `${base}PAP_F_BALLERINES_P1_MO`, imgDesktop: `${base}PAP_F_BALLERINES_P1_DESKTOP`, view: { t: "category", cat: "leather" } },
      { label: "Silk scarves and accessories", imgMo: `${base}PAP_F_BALLERINES_P2_MO`, imgDesktop: `${base}PAP_F_BALLERINES_P2_DESKTOP`, view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" } },
      { label: "Ready-to-wear", imgMo: `${base}PAP_F_BALLERINES_P3_MO`, imgDesktop: `${base}PAP_F_BALLERINES_P3_DESKTOP`, view: { t: "category", cat: "women", sub: "Fall-Winter 2026" } },
      { label: "Small leather goods", imgMo: `${base}PAP_F_BALLERINES_P4_MO`, imgDesktop: `${base}PAP_F_BALLERINES_P4_DESKTOP`, view: { t: "category", cat: "leather", sub: "Small leather goods" } },
      { label: "Jewelry", imgMo: `${base}PAP_F_BALLERINES_P5_MO`, imgDesktop: `${base}PAP_F_BALLERINES_P5_DESKTOP`, view: { t: "category", cat: "jewelry" } },
    ];
    return defs.map((d) => ({ label: d.label, imgMo: d.imgMo, imgDesktop: d.imgDesktop, view: d.view }));
  })();

  const twillyThemes: ThemeSlide[] = (() => {
    if (!isTwillyPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; imgMo: string; imgDesktop: string; view: View }[] = [
      { label: "Fashion jewelry", imgMo: `${base}SOIE_F_TWILLY_PETITSFORMATS_P1_MO`, imgDesktop: `${base}SOIE_F_TWILLY_PETITSFORMATS_P1_DESKTOP`, view: { t: "category", cat: "fashion-jewelry" } },
      { label: "Small leather goods", imgMo: `${base}SOIE_F_TWILLY_PETITSFORMATS_P2_MO`, imgDesktop: `${base}SOIE_F_TWILLY_PETITSFORMATS_P2_DESKTOP`, view: { t: "category", cat: "leather", sub: "Small leather goods" } },
      { label: "Hair accessories", imgMo: `${base}SOIE_F_TWILLY_PETITSFORMATS_P3_MO`, imgDesktop: `${base}SOIE_F_TWILLY_PETITSFORMATS_P3_DESKTOP`, view: { t: "category", cat: "women", sub: "Hair accessories" } },
      { label: "Sandals", imgMo: `${base}SOIE_F_TWILLY_PETITSFORMATS_P4_MO`, imgDesktop: `${base}SOIE_F_TWILLY_PETITSFORMATS_P4_DESKTOP`, view: { t: "category", cat: "women", sub: "Sandals" } },
      { label: "Tops and shirts", imgMo: `${base}SOIE_F_TWILLY_PETITSFORMATS_P5_MO`, imgDesktop: `${base}SOIE_F_TWILLY_PETITSFORMATS_P5_DESKTOP`, view: { t: "category", cat: "women", sub: "Tops and shirts" } },
    ];
    return defs.map((d) => ({ label: d.label, imgMo: d.imgMo, imgDesktop: d.imgDesktop, view: d.view }));
  })();

  // Children and baby theme carousel slides — the original's 5
  // cross-universe cards in order: Blankets and pillows, Small leather
  // goods, Scarves, shawls and stoles, Timepieces, Jewelry, verified
  // from the Children page's SSR category blob (home-children.html,
  // 2026-11-17) + the live reads (2026-11-19). The original's links are
  // filtered views; the clone maps each to the closest working page
  // (Textiles [153], SLG [350], Scarves [448], Timepieces [230], the
  // jewelry landing [323]). All 10 hermesedito images HEAD-verified 200.
  const childThemes: ThemeSlide[] = (() => {
    if (!isChildPage) return [];
    const base = "https://assets.hermes.com/is/image/hermesedito/";
    const defs: { label: string; imgMo: string; imgDesktop: string; view: View }[] = [
      { label: "Blankets and pillows", imgMo: `${base}HOME-KIDS-104936M%2003_011-3x4_P1`, imgDesktop: `${base}HOME-KIDS-104936M%2003_worn_2_P1`, view: { t: "category", cat: "home", sub: "Blankets and pillows" } },
      { label: "Small leather goods", imgMo: `${base}HOME-KIDS-EDITO_PE26_STILL-LIFE_T1_3-4_043_1637-P2`, imgDesktop: `${base}HOME-KIDS-EDITO_PE26_STILL-LIFE_T1_16-9_043_1637-P2`, view: { t: "category", cat: "leather", sub: "Small leather goods" } },
      { label: "Scarves, shawls and stoles", imgMo: `${base}HOME-KIDS004368S%2010_worn_4%20-P3`, imgDesktop: `${base}HOME-KIDS004368S%2010_worn_4%20%281%29%20-P3`, view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" } },
      { label: "Timepieces", imgMo: `${base}HOME-KIDS-horlo-femme-3_4-P4`, imgDesktop: `${base}HOME-KIDS-horlo-femme-16_9%20-P4`, view: { t: "category", cat: "watches", sub: "Timepieces" } },
      { label: "Jewelry", imgMo: `${base}HOME-KIDS-bij-argent-3_4%20-P5`, imgDesktop: `${base}HOME-KIDS-bij-argent-16_9%20P5`, view: { t: "category", cat: "jewelry" } },
    ];
    return defs.map((d) => ({ label: d.label, imgMo: d.imgMo, imgDesktop: d.imgDesktop, view: d.view }));
  })();

  const bagsThemes: ThemeSlide[] = (() => {
    if (!isBagsViewPage && !isWomensBagsPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Timepieces", view: { t: "category", cat: "watches", sub: "Timepieces" }, match: (p) => p.timepiecePos !== undefined },
      { label: "Ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined },
      { label: "Gold Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const shoesThemes: ThemeSlide[] = (() => {
    if (!isWomensShoesPage) return [];
    const defs: { label: string; view: View; match: (p: Product) => boolean }[] = [
      { label: "Bags and clutches", view: { t: "category", cat: "leather", sub: "Bags and clutches" }, match: (p) => p.subcategory === "Bags and clutches" },
      { label: "Scarves, shawls and stoles", view: { t: "category", cat: "women", sub: "Scarves, shawls and stoles" }, match: (p) => p.subcategory === "Scarves, shawls and stoles" },
      { label: "Ready-to-wear", view: { t: "category", cat: "women", sub: "Ready-to-wear" }, match: (p) => p.wRtwPos !== undefined },
      { label: "Small leather goods", view: { t: "category", cat: "leather", sub: "Small leather goods" }, match: (p) => p.subcategory === "Small leather goods" },
      { label: "Jewelry", view: { t: "category", cat: "jewelry" }, match: (p) => p.category === "jewelry" },
    ];
    const used = new Set<number>();
    return defs.map((d) => {
      const rep = products.find((p) => !used.has(p.id) && d.match(p) && productImageFor(p).startsWith("https://assets.hermes.com"));
      if (rep) used.add(rep.id);
      const img = rep ? productImageFor(rep) : "";
      return { label: d.label, imgMo: img, imgDesktop: img, view: d.view };
    }).filter((s) => s.imgMo);
  })();

  const renderSection = (s: FSection) => {
    const isOpen = openSection === s.key;
    const group = s.group;
    const selCount = group ? dSel[group].length : 0;
    const span = priceHi - priceLo;
    const dpMin = dPriceMin ?? priceLo;
    const dpMax = dPriceMax ?? priceHi;
    return (
      <div key={s.key} className="border-t border-black/10">
        <button aria-label={`${s.title} filter section`} aria-expanded={isOpen} className="flex w-full items-center justify-between py-4 text-left" onClick={() => setOpenKey(isOpen ? "" : s.key)}>
          <span className="text-[12px] font-semibold uppercase tracking-[0.22em]">{s.title}{selCount > 0 ? ` (${selCount})` : ""}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className={`transition-transform ${isOpen ? "rotate-180" : ""}`}><path d="m5 9 7 7 7-7" /></svg>
        </button>
        {isOpen && (
          <div className="pb-5">
            {s.kind === "checks" && group && s.options.map((o) => (
              <label key={o.value} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
                <input type="checkbox" aria-label={`${s.title} ${o.value}`} checked={dSel[group].includes(o.value)} onChange={() => toggle(group, o.value)} className="h-4 w-4 shrink-0 accent-black" />
                <span>{frFacetLabel(o.value)} <span className="text-neutral-500">({o.count})</span></span>
              </label>
            ))}
            {s.kind === "color" && group && (
              <div className="grid grid-cols-6 gap-x-1 gap-y-3">
                {s.options.map((o) => {
                  const on = dSel[group].includes(o.value);
                  return (
                    <button key={o.value} aria-label={`Color ${o.value} (${o.count})`} aria-pressed={on} className="flex flex-col items-center gap-1" onClick={() => toggle(group, o.value)}>
                      <span className="h-8 w-8 rounded-full ring-1 ring-black/20" style={{ background: o.hex ?? "#cccccc", boxShadow: on ? "0 0 0 2px #fffcf7, 0 0 0 4px #000" : undefined }} />
                      <span className="text-center text-[10px] leading-tight">{o.value}</span>
                      <span className="text-[10px] leading-tight text-neutral-500">({o.count})</span>
                    </button>
                  );
                })}
              </div>
            )}
            {s.kind === "size" && group && (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {s.options.map((o) => {
                  const on = dSel[group].includes(o.value);
                  return (
                    <button key={o.value} aria-label={`Taille ${o.value}, ${o.count} produits`} aria-pressed={on} className={`border px-1 py-2 text-center ${on ? "border-black bg-black text-white" : "border-black/25 hover:border-black"}`} onClick={() => toggle(group, o.value)}>
                      <span className="block text-sm font-medium">{o.value}</span>
                      <span className={`block text-[10px] ${on ? "text-white/70" : "text-neutral-500"}`}>{o.count} produit{o.count === 1 ? "" : "s"}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {s.kind === "price" && (
              <div className="px-1 pt-2">
                <div className="relative h-6">
                  <div className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-black/15" />
                  <div className="absolute top-1/2 h-[2px] -translate-y-1/2 bg-black" style={{ left: `${span > 0 ? ((dpMin - priceLo) / span) * 100 : 0}%`, width: `${span > 0 ? ((dpMax - dpMin) / span) * 100 : 100}%` }} />
                  <input type="range" aria-label="Minimum price" min={priceLo} max={priceHi} step={50} value={dpMin} onChange={(e) => { setDPriceMin(Math.min(Number(e.target.value), dpMax)); }} className="pointer-events-none absolute inset-x-0 top-1/2 h-6 w-full -translate-y-1/2 appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:bg-black [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-black" />
                  <input type="range" aria-label="Maximum price" min={priceLo} max={priceHi} step={50} value={dpMax} onChange={(e) => { setDPriceMax(Math.max(Number(e.target.value), dpMin)); }} className="pointer-events-none absolute inset-x-0 top-1/2 h-6 w-full -translate-y-1/2 appearance-none bg-transparent [&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-none [&::-moz-range-thumb]:bg-black [&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-black" />
                </div>
                <div className="mt-1 flex justify-between text-xs text-neutral-600"><span>{fmt(dpMin)}</span><span>{fmt(dpMax)}</span></div>
              </div>
            )}
            {s.kind === "sort" && [["relevance", "Pertinence"], ["low", "Prix le plus bas"], ["high", "Prix le plus élevé"]].map(([v = "relevance", l = ""]) => (
              <label key={v} className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm">
                <input type="radio" name="catsort" aria-label={`Sort by ${l}`} checked={dSort === v} onChange={() => { setDSort(v); }} className="h-4 w-4 accent-black" />{l}
              </label>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 pb-8 pt-0 sm:px-6">
      {/* Plain-text breadcrumb (not links), then the title with its count
          attached directly — no description text at the top. Both are
          LEFT-aligned, as on hermes.com ("Fall-Winter 2026 Collection
          [330]"); the header-to-title gap is ~30px via the main top
          padding (category views) plus this block's zero top padding. */}
      {crumbTop !== "" && <p className="font-mono-d text-left text-[10px] font-medium uppercase tracking-normal text-neutral-500">{crumbTop}</p>}
      <h1 className="mt-1 text-left text-[24px] leading-[34px]">{titleText}<span className="ml-2 text-[16px] font-normal text-neutral-500">[{totalForCounter}]</span></h1>

      {/* SLG parent filter cards — the original's 5 subcategory image
          cards under the title (2026-11-15). */}
      {isSlgParent && (
        <div className="no-scrollbar mt-6 flex gap-2 overflow-x-auto pb-1" aria-label="Small leather goods subcategories">
          {SLG_CARDS.map((c) => (
            <button key={c.label} aria-label={`${c.label}, ${c.count} products`} className="w-[42%] shrink-0 text-left sm:w-[23%] lg:w-[18.6%]" onClick={() => go(c.view)}>
              <span className="block aspect-[3/4] overflow-hidden bg-[#ece7dd]">{c.first && <img src={productImageFor(c.first)} alt={c.label} loading="lazy" className="h-full w-full object-cover" />}</span>
              <span className="mt-2 block text-sm">{c.label} ({c.count})</span>
            </button>
          ))}
        </div>
      )}

      {/* Sub-nav row: siblings (current underlined) + FILTER button +
          Product/Mosaic view toggle. STICKY, pinned under the header like
          hermes.com: the user (2026-11-12 20:46) chose "Original jaisa pin
          karo". Its top offset (stickyTop) is the header height actually
          pinned right now — just the nav row in slim mode (scrolled down),
          the full header otherwise — so header + sub-nav stay one
          continuous pinned block with no gap. (Round 11 had made it scroll
          away; the live category audit showed hermes.com pins it on
          category pages.) ONE line at every width: on mobile the sibling
          row SCROLLS SIDEWAYS (it must never wrap to two lines or cut
          items off), the view toggle stays at the right end of the same
          line, and FILTER lives in the floating FILTER & SORT pill
          instead; on desktop the row shows fully with its FILTER button.
          The row is set at 11px with 12px gaps so all 9 Fall-Winter
          items + FILTER fit the 1280px content width at 1920px with no
          clipping and no scroll (measured against the real Manrope
          advances: ~1095px of ~1232px). */}
      <div className="sticky z-30 -mx-4 mt-4 bg-[#fcf7f1] px-4 py-3 sm:-mx-6 sm:px-6" style={{ top: stickyTop }}>
        <div className="flex items-center gap-x-3">
          {/* Group 3 (2026-11-17): the original has NO sub-nav row on
              Children / Tech universe / Beach / Sports / Collections
              parent pages — render the nav only when there are siblings,
              so those pages show no empty row. */}
          {siblings.length > 0 && (<nav ref={subNavRef} className="no-scrollbar flex min-w-0 flex-1 gap-3 overflow-x-auto whitespace-nowrap" aria-label="Subcategories">
            {siblings.map((s) => (
              <button key={s.label} data-current={s.current || undefined} aria-label={`Subcategory ${s.label}`} aria-current={s.current || undefined} className={`shrink-0 border-b pb-[2px] pt-1 text-[11px] tracking-wide ${s.current ? "border-black font-medium text-black" : "border-transparent text-neutral-600 hover:text-black"}`} onClick={() => go(s.view)}>{s.label}</button>
            ))}
          </nav>)}
          <div className="ml-auto flex shrink-0 items-center gap-3">
            <button aria-label={totalSel ? `Ouvrir les filtres, ${totalSel} sélectionné(s)` : "Ouvrir les filtres"} className={`font-mono-d hidden items-center gap-2 py-1 text-xs font-medium uppercase tracking-normal lg:flex ${totalSel > 0 ? "bg-black px-3 text-white" : ""}`} onClick={openDrawer}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M3 6h12M19 6h2M3 12h4M11 12h10M3 18h9M16 18h5" /><circle cx="17" cy="6" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="14" cy="18" r="2" /></svg>
              FILTRER{totalSel > 0 ? ` (${totalSel})` : ""}
            </button>
            <div className="flex items-center gap-1.5" role="radiogroup" aria-label="View toggle">
              <button aria-label="Product view" role="radio" aria-checked={!mosaic} className={`flex h-8 w-8 items-center justify-center ${!mosaic ? "text-black" : "text-neutral-400 hover:text-neutral-600"}`} onClick={() => setMosaic(false)}>
                {/* hermes.com's Product-view icon is ONE square divided by a
                    thick black cross (a windowpane), not four separate small
                    squares. The previous 4-square grid read as a grid; the
                    original is a single outer outline with a solid cross
                    through its middle. Strokes are pure #000 when active,
                    inactive stays currentColor (grey). */}
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={!mosaic ? "#000" : "currentColor"} aria-hidden="true"><rect x="4" y="4" width="16" height="16" strokeWidth="1.5" /><line x1="12" y1="4" x2="12" y2="20" strokeWidth="2" /><line x1="4" y1="12" x2="20" y2="12" strokeWidth="2" /></svg>
              </button>
              <button aria-label="Mosaic view" role="radio" aria-checked={mosaic} className={`flex h-8 w-8 items-center justify-center ${mosaic ? "text-black" : "text-neutral-400 hover:text-neutral-600"}`} onClick={() => setMosaic(true)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="3" width="11" height="7" /><rect x="16" y="3" width="5" height="11" /><rect x="3" y="12" width="6" height="9" /><rect x="11" y="12" width="5" height="5" /><rect x="11" y="19" width="10" height="2" /></svg>
              </button>
            </div>
          </div>
        </div>
        {filtersActive && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-black/10 pt-3">
            <span className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">Filtres sélectionnés :</span>
            {pills.map((pl) => (
              <button key={`${pl.group}-${pl.value}`} aria-label={`Retirer ce filtre ${pl.label}`} className="flex items-center gap-1.5 bg-black px-2.5 py-1 text-xs uppercase text-white" onClick={() => removePill(pl)}>
                {pl.label}<span aria-hidden="true">×</span>
              </button>
            ))}
            <button aria-label="Effacer les filtres" className="ml-auto text-xs underline underline-offset-4" onClick={clearFilters}>Effacer</button>
          </div>
        )}
      </div>

      {/* An unfiltered category page with no products is a dead
          collection URL on the original (Equestrian Saddles, men's
          Spring-Summer 2026) — it shows the original's own message,
          not an empty grid. Filtered-empty keeps the old text. */}
      {gridList.length === 0 && !filtersActive && sub ? (
        <div className="py-16 text-center">
          <p className="text-sm text-neutral-600">Nous sommes désolés, ces articles ne sont plus disponibles.</p>
          <p className="mt-2 text-sm text-neutral-600">Nous vous invitons à découvrir nos autres produits.</p>
        </div>
      ) : gridList.length === 0 && (<div className="py-16 text-center"><p className="text-sm text-neutral-600">Nous sommes désolés, ces articles ne sont plus disponibles.</p><p className="mt-2 text-sm text-neutral-600">Nous vous invitons à découvrir nos autres produits.</p></div>)}

      {!mosaic ? (
        <div className={`carousel-full-bleed mt-8 grid grid-cols-2 gap-[2px] lg:grid-cols-4${isChildPage ? " grid-flow-dense" : ""}`}>
          {gridItems.map((it, gi) => it.kind === "product" ? (
            <ProductCard key={it.tileKey ?? it.p.id} p={it.p} colourInName tileColour={tileColourFor(tileColourPage, it.p.id)} onOpen={(id) => go({ t: "product", id })} onQuickBuy={quickBuyOn && isSneakerProduct(it.p) ? (prod) => addToCart(prod) : undefined} />
          ) : it.kind === "video" ? (
            <VideoTile key={it.tileKey ?? it.p.id} p={it.p} onOpen={(id) => go({ t: "product", id })} />
          ) : it.imgDesktop ? (
            // Editorial tile WITH a photo (Children page only, 2026-11-19):
            // the original's tile is 2 columns wide and spans 2 product
            // rows on desktop (photo on top, heading + caption on cream
            // below), full-width on mobile. Dense flow (Children page
            // only) backfills the products beside it, exactly as on the
            // original: Building blocks right-hand (col 3), Fauna of
            // fun left-hand. Inserts without a photo keep the old
            // square text tile below — every other page is untouched.
            <div key={`ed-text-${gi}`} className={`col-span-2 flex flex-col bg-[#efe9df]${it.col === 3 ? " lg:col-start-3" : ""} lg:row-span-2`}>
              <picture>
                <source media="(min-width: 1024px)" srcSet={it.imgDesktop} />
                <img src={it.imgMo} alt="" loading="lazy" className="w-full object-cover" />
              </picture>
              <div className="flex flex-1 flex-col justify-center p-6">
                <p className="font-serif-d text-xl italic">{it.title}</p>
                <p className="mt-3 text-sm leading-6 text-neutral-700">{it.body}</p>
              </div>
            </div>
          ) : (
            <div key={`ed-text-${gi}`} className="flex aspect-square flex-col justify-center bg-[#efe9df] p-6">
              <p className="font-serif-d text-xl italic">{it.title}</p>
              <p className="mt-3 text-sm leading-6 text-neutral-700">{it.body}</p>
            </div>
          ))}
        </div>
      ) : (
        <div>
          <div className="mt-8 columns-2 gap-2 sm:columns-4 lg:columns-7">
            {gridList.map((p, i) => (
              <button key={p.id} aria-label={p.name} className="mb-2 block w-full break-inside-avoid overflow-hidden" style={{ background: p.tone }} onClick={() => go({ t: "product", id: p.id })}>
                <img src={productImageFor(p)} alt={p.name} loading="lazy" className={`w-full object-cover ${MOSAIC_ASPECTS[i % MOSAIC_ASPECTS.length] ?? "aspect-square"}`} />
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-xs text-neutral-500">{`${gridList.length} produits consultés sur ${totalForCounter}`}</p>
        </div>
      )}

      {!mosaic && visible < gridList.length && (
        <div className="mt-12 text-center">
          <p className="text-xs text-neutral-500">{`${Math.min(visible, gridList.length)} produits consultés sur ${totalForCounter}`}</p>
          <p className="text-xs text-neutral-500">{`${Math.min(visible, gridList.length)} produits chargés`}</p>
          <div className="mx-auto mt-4 h-px w-[120px] bg-black/15"><div className="h-full bg-black transition-all" style={{ width: `${totalForCounter ? (Math.min(visible, gridList.length) / totalForCounter) * 100 : 0}%` }} /></div>
          <button aria-label="VOIR PLUS DE PRODUITS" className="font-mono-d mt-4 inline-flex h-12 items-center justify-center border border-black px-8 text-xs font-medium uppercase tracking-normal" onClick={() => { const next = Math.min(visible + 40, gridList.length); const added = next - visible; setVisible(next); setLoadedMsg(`${added} produits supplémentaires chargés`); }}>VOIR PLUS DE PRODUITS</button>
          {loadedMsg && <p className="sr-only" role="status">{loadedMsg}</p>}
        </div>
      )}
      {!mosaic && visible >= gridList.length && gridList.length > 0 && (
        <div className="mt-12 text-center">
          <p className="text-xs text-neutral-500">{`${gridList.length} produits consultés sur ${totalForCounter}`}</p>
          <div className="mx-auto mt-4 h-px w-[120px] bg-black" />
        </div>
      )}

      {/* Below the grid: linked breadcrumb → Product theme carousel →
          (women's bags only) category description → service strip/footer. */}
      {/* Bottom breadcrumb — measured on hermes.com's Fall-Winter page
          (2026-11-16, screenshot): "WOMEN | READY-TO-WEAR | FALL-WINTER
          2026 COLLECTION" — " | " separators, ALL segments in capitals,
          first two underlined links, last plain text. The clone previously
          used " / " separators with a title-case last segment — fixed here
          site-wide (the nav's uppercase class renders the last segment in
          caps once normal-case is dropped). */}
      {/* Group 8 (2026-11-18): the original's /home-art-living/ page shows
          NO bottom breadcrumb below the grid (Part 4 live read: search for
          "breadcrumb" returns nothing; order is counter → theme carousel →
          footer) — the whole nav is suppressed on isHomeArtPage. Petit h
          keeps its 2-level breadcrumb (separate branch below). */}
      {!isHomeArtPage && !isGiftsPage && !isWatchesPage && !isFragrancesPage && (<nav aria-label="Breadcrumb" className="font-mono-d mt-12 border-t border-black/10 pt-5 text-center text-[10px] font-medium uppercase tracking-normal text-neutral-500 lg:mt-16">
        {isBeachPage ? (<span className="tracking-normal text-black">{titleText}</span>) : isFashionJewelryParentPage ? (<button aria-label="Breadcrumb Women" className="underline underline-offset-4" onClick={() => go({ t: "category", cat: "women" })}>Women</button>) : isWomensBagsPage ? (<button aria-label="Breadcrumb Leather goods" className="underline underline-offset-4" onClick={() => go({ t: "category", cat: "leather" })}>Leather goods</button>) : (<button aria-label={`Breadcrumb ${label}`} className="underline underline-offset-4" onClick={() => go({ t: "category", cat })}>{label}</button>)}
        {sub && !isBeltsPage && !isBeltsPageLive && !isSlgParent && !(isWomensRtwPage || isMensRtwPage) && !isMensShoesPage && !isWomensScarvesPage && !isCharmsPage && !isTravAccPage && !isSuitcasesPage && !isTechPage && !isFurnPage && !isTwillyPage && !isChildPage && !isBalletPage && !isWondersPage && !isPreciousPage && !isCollectionsPage && !isChainedAncrePage && !isCasesPage && !isOfficePage && !isReadingPage && !isObjectsPage && !isTextilesPage && !isTextilesPageLive && !isSportsPage && !isBeachPage && !isLeatherAccPage && !isLuggagePage && !isWomensAccPage && !isStrapsPage && !isTiesPage && !isMensScarvesPage && !isMenTiesParentPage && !isTimepiecesPage && !isPetitHPage && !isHomeArtPage && !isGiftWomenPage && !isGiftMenPage && !isGiftChildPage && !isGiftDogsPage && !isWatchWomenPage && !isWatchMenPage && !isJewelryMenPage && !isHorsePage && !isFragViewPage && !isSlgSub && !isTablewarePage && (
          <>
            {" | "}
            <button aria-label={`Breadcrumb ${isBagsPage ? "Bags and clutches" : isRTWPage ? "Ready-to-Wear" : (base[0]?.subcategory ?? sub)}`} className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: isBagsPage ? "Bags and clutches" : isRTWPage ? "Ready-to-Wear" : sub })}>{frFacetLabel(isBagsPage ? "Bags and clutches" : isRTWPage ? "Ready-to-Wear" : (base[0]?.subcategory ?? sub)).toUpperCase()}</button>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {/* Sweep Wave 2 (2026-11-19): the Beach page's bottom breadcrumb
            names the leaf first ("Beach — Home and Art of living"); the
            first segment is the title span above, so this branch adds
            only the em-dash + parent segment. */}
        {sub && isBeachPage && (
          <>
            {" — "}
            <span className="tracking-normal text-black">Home and Art of living</span>
          </>
        )}
        {/* The original's breadcrumb for the leather Accessories / Luggage
            sub-pages AND the two parent pages ends at the SECTION
            (LEATHER GOODS | ACCESSORIES / LEATHER GOODS | LUGGAGE), and
            Tech universe shows only HOME AND ART OF LIVING — verified
            from the SSR HTML rendered breadcrumb + JSON-LD trail,
            2026-11-17. The leaf name is the title, not a
            breadcrumb level (the rows' subcategory would leak the wrong
            section here: Small leather goods / Bags and clutches / Decor). */}
        {sub && (isCharmsPage || isTravAccPage || isSuitcasesPage || isReadingPage || isLeatherAccPage || isLuggagePage || isStrapsPage) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">{(isCharmsPage || isReadingPage || isLeatherAccPage || isStrapsPage) ? "ACCESSORIES" : "LUGGAGE"}</span>
            {(isCharmsPage || isTravAccPage || isSuitcasesPage || isReadingPage) && (<>{" | "}<span className="tracking-normal text-black">{titleText}</span></>)}
          </>
        )}
        {/* The original's breadcrumb for the women's Hats and gloves
            page is 2 levels (WOMEN | HATS AND GLOVES, JSON-LD trail,
            2026-11-17) — the middle level would leak the first row's
            subcategory, so it is omitted here, like the SLG / RTW
            parents. */}
        {sub && isWomensAccPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {/* Group 5 (2026-11-17): the original's bottom breadcrumb for
            all three Ties and scarves pages is 2 levels (MEN | TIES
            AND SCARVES, SSR HTML breadcrumb trail) — the middle level
            would leak the first row's subcategory (Ties / Scarves,
            shawls and stoles), so it is omitted here. */}
        {sub && (isTiesPage || isMensScarvesPage || isMenTiesParentPage) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">TIES AND SCARVES</span>
            {(isTiesPage || isMensScarvesPage) && (<>{" | "}<span className="tracking-normal text-black">{titleText}</span></>)}
          </>
        )}
        {/* Group 6 (2026-11-17): the original's Timepieces page
            bottom breadcrumb ends at the page (WATCHES |
            TIMEPIECES) — the middle level would leak the first
            row's subcategory. */}
        {sub && isTimepiecesPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">TIMEPIECES</span>
          </>
        )}
        {/* Sweep Wave 2 (2026-11-19): the fragrances view-all page's
            bottom breadcrumb is 2 levels (FRAGRANCES AND MAKE-UP |
            FRAGRANCES) — the generic middle branch would leak the first
            row's subcategory (PERFUMES). The Horse page's is 2 levels
            (EQUESTRIAN | HORSE) — the generic middle would leak the
            first row's subcategory (TACK). */}
        {sub && isFragViewPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">FRAGRANCES</span>
          </>
        )}
        {sub && isHorsePage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">HORSE</span>
          </>
        )}
        {/* Group 9 (2026-11-18): the original's bottom breadcrumbs for
            the Gifts sub-pages are 2 levels (GIFTS | GIFTS FOR WOMEN /
            GIFTS FOR MEN / GIFTS FOR CHILDREN AND BABIES / GIFTS FOR
            DOGS) and for the Watches gender pages 3 levels (WATCHES |
            TIMEPIECES | WOMEN / MEN) — live category page reads. */}
        {sub && (isGiftWomenPage || isGiftMenPage || isGiftChildPage || isGiftDogsPage) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">{isGiftWomenPage ? "GIFTS FOR WOMEN" : isGiftMenPage ? "GIFTS FOR MEN" : isGiftChildPage ? "GIFTS FOR CHILDREN AND BABIES" : "GIFTS FOR DOGS"}</span>
          </>
        )}
        {sub && (isWatchWomenPage || isWatchMenPage) && (
          <>
            {" | "}
            <button aria-label="Breadcrumb Timepieces" className="underline underline-offset-4" onClick={() => go({ t: "category", cat: "watches", sub: "timepieces" })}>TIMEPIECES</button>
            {" | "}
            <span className="tracking-normal text-black">{isWatchWomenPage ? "WOMEN" : "MEN"}</span>
          </>
        )}
        {/* Group 10 (2026-11-18): the original's Jewelry Men bottom
            breadcrumb is 2 levels (JEWELRY | MEN) — the middle level
            would leak the first row's subcategory (Bracelets). */}
        {sub && isJewelryMenPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">MEN</span>
          </>
        )}
        {/* Group 7 (2026-11-18): the original's Petit h page bottom
            breadcrumb is 2 levels (HOME AND ART OF LIVING | PETIT H,
            JSON-LD trail) — the middle level would leak the first
            row's subcategory (Decor). */}
        {sub && isPetitHPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">PETIT H</span>
          </>
        )}
        {/* Children and baby (2026-11-19): the original's bottom
            breadcrumb is 2 levels (HOME AND ART OF LIVING | CHILDREN AND
            BABY) — live reads 2026-11-19 + SSR JSON-LD trail. This
            CORRECTS the Group 1 comment below, which read the 2026-11-17
            SSR as 1 level; the rendered bottom breadcrumb in that same
            SSR is 2 levels (link + span). The TOP breadcrumb stays 1
            level ("Home and Art of living" only, SSR h-breadcrumb #0). */}
        {sub && isChildPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">CHILDREN AND BABY</span>
          </>
        )}
        {/* Group 1 (2026-11-17): the original's rendered bottom
            breadcrumb ends at the SECTION for these pages (SSR HTML
            rendered breadcrumb + JSON-LD trail): Home subs → HOME AND
            ART OF LIVING | HOME, Ballet → WOMEN | SHOES, Twilly →
            WOMEN | SCARVES, SHAWLS AND STOLES, Wonders / Precious →
            JEWELRY | COLLECTIONS. (Children was listed here as 1 level;
            corrected 2026-11-19 to 2 levels — see the branch above.) */}
        {sub && (isFurnPage || isCasesPage || isOfficePage || isObjectsPage || isTextilesPage || isTextilesPageLive) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">MAISON</span>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {sub && isBalletPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">SHOES</span>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {sub && isTwillyPage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">SCARVES, SHAWLS AND STOLES</span>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {sub && (isWondersPage || isPreciousPage || isCollectionsPage || isChainedAncrePage) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">COLLECTIONS</span>
            {isChainedAncrePage && (<>{" | "}<span className="tracking-normal text-black">{titleText}</span></>)}
          </>
        )}
        {/* The SLG parent's bottom breadcrumb is 2 levels on the original
            (LEATHER GOODS | SMALL LEATHER GOODS) — the middle level would
            duplicate the title, so it is omitted here (2026-11-15; pipe +
            all-caps form per the 2026-11-16 Fall-Winter measurement). */}
        {sub && isSlgParent && (
          <>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {/* Sweep Wave 2 (2026-11-19): the SLG sub-pages' bottom breadcrumb
            is the filter view's 2-level parent trail (LEATHER GOODS |
            SMALL LEATHER GOODS) — the original has no dedicated SLG
            sub-pages, so the leaf level the generic branch would add is
            extra. The Tableware page's middle crumb is HOME, not the
            first row's subcategory (TABLEWARE) the generic branch leaks. */}
        {sub && isSlgSub && (
          <>
            {" | "}
            <span className="tracking-normal text-black">SMALL LEATHER GOODS</span>
          </>
        )}
        {sub && isTablewarePage && (
          <>
            {" | "}
            <span className="tracking-normal text-black">MAISON</span>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {/* The RTW parent pages show 2 levels on the original (WOMEN |
            READY-TO-WEAR) — the middle level would duplicate the title
            (men: "Ready-to-Wear" then "ready-to-wear") or leak the first
            row's subcategory (women: "Dresses and skirts"), so it is
            omitted here, like the SLG parent (2026-11-16). */}
        {sub && (isWomensRtwPage || isMensRtwPage) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {/* Ceintures (2026-11-24): the original's bottom breadcrumb is 2
            levels (FEMME | CEINTURES) — the generic middle level would leak
            the internal subcategory key ("Belts"). */}
        {sub && (isBeltsPage || isBeltsPageLive) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {/* Sweep Wave 1 (2026-11-19): Men Shoes and Women's Scarves show 2
            levels on the original (MEN | SHOES / WOMEN | SCARVES, SHAWLS AND
            STOLES, live reads 2026-11-19) — the middle level would duplicate
            the title, so it is omitted here, like the RTW parent. */}
        {sub && (isMensShoesPage || isWomensScarvesPage) && (
          <>
            {" | "}
            <span className="tracking-normal text-black">{titleText}</span>
          </>
        )}
        {/* Sweep Wave 2 (2026-11-19): the Women's Bags page's bottom
            breadcrumb is 3 levels (LEATHER GOODS | BAGS AND CLUTCHES |
            Women's bags and clutches) but the route resolves with no sub,
            so the generic middle branch never fires — this branch adds
            the missing middle level. The first segment is the "Leather
            goods" button above. */}
        {!sub && isWomensBagsPage && (
          <>
            {" | "}
            <button aria-label="Breadcrumb Bags and clutches" className="underline underline-offset-4" onClick={() => go({ t: "category", cat: "leather", sub: "Bags and clutches" })}>Bags and clutches</button>
          </>
        )}
        {!sub && (<>{" | "}<span className="tracking-normal text-black">{titleText}</span></>)}
      </nav>)}

      {/* France conversion (Stage B): the US category-page theme carousel
          is dropped — the France themes/order are unverified
          (STAGE-B-REMAINDER.md G2). No carousel renders here. */}
      {/* /jewelry/ descriptive paragraph — Group 11 (2026-11-18): the
          original's Gold Jewelry paragraph, verbatim from the live
          category page text fetch (2026-11-18 07:57 UTC). It REPLACES
          the old generic jewelry text ("Hermès jewelry cultivates a
          singular art…", fetched 2026-11-15) — the original's
          fine-jewelry listing IS the Gold Jewelry category. Parent
          page only. The original's inline links go to the matching
          sub-pages; the Kelly link has no clone page, so it stays
          plain text. Collapsed = first two sentences + "…", See More /
          See less (Bath pattern, same as the Jewelry Men paragraph). */}
      {cat === "jewelry" && !sub && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {fineJewelryParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Incarnation of a solar femininity, the Hermès gold jewelry collection morphs precious matter into sculptures of light. Let yourself be seduced by the contemporary softness of our{" "}
              <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Rings" })}>rose gold rings</button>
              , or opt for the pure and architectural radiance of our{" "}
              <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Bracelets" })}>white gold bracelets</button>
              . This quest for harmony continues to the face with our{" "}
              <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Earrings" })}>earrings</button>
              {" "}with bold volumes, designed to capture every ray. Explore the fluidity of our{" "}
              <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Necklaces and pendants" })}>necklaces and long necklaces</button>
              , true chains of savoir-faire. Finally, find the House&apos;s emblematic codes, where the functional clasp becomes an aesthetic jewel, at the heart of the timeless Kelly collection.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Incarnation of a solar femininity, the Hermès gold jewelry collection morphs precious matter into sculptures of light. Let yourself be seduced by the contemporary softness of our{" "}
              <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Rings" })}>rose gold rings</button>
              , or opt for the pure and architectural radiance of our{" "}
              <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Bracelets" })}>white gold bracelets</button>
              .…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setFineJewelryParaOpen(!fineJewelryParaOpen)}>{fineJewelryParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* SLG descriptive paragraphs — verbatim from hermes.com
          (2026-11-15; sub-page texts from slg-subcats-results.json,
          Pouches from a fresh fetch of the original's Pouches page).
          Parent page: collapsed to the first two sentences with See
          More, as on the original; sub-pages: full text. */}
      {isSlgParent && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            {slgParaOpen
              ? "Explore the universe of Hermès small leather goods, where the art of detail meets functionality. Our collection reveals a range of elegant wallets, sometimes revisiting the emblematic codes of the Kelly line. Whether chosen in classic black or vivid hues, these daily companions suit your needs. Appreciate the finesse of our card holders in exceptional leather, also available in deep black, all enhanced with palladium or gold-plated finishes."
              : "Explore the universe of Hermès small leather goods, where the art of detail meets functionality. Our collection reveals a range of elegant wallets, sometimes revisiting the emblematic codes of the Kelly line…"}
          </p>
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setSlgParaOpen(!slgParaOpen)}>{slgParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* France conversion (Stage B): the US SLG sub-page paragraphs are disabled —
          the France paragraph text is unverified (STAGE-B-REMAINDER.md G2). */}
      {false && cat === "leather" && subLow === "to go wallets" && (
        <p className="mx-auto mt-12 max-w-3xl text-center text-sm leading-7 text-neutral-700">
          Combine lightness and style with Hermès To Go wallets, true hybrids between small leather goods and bags. Designed for absolute freedom of movement thanks to their strap, they come in timeless shades like black or the iconic orange. These compact cases, crafted in resistant leather or enhanced with silk details, hold your essentials with elegance. Palladium or gold finishes perfect these modern companions.
        </p>
      )}
      {false && cat === "leather" && subLow === "wallets" && (
        <p className="mx-auto mt-12 max-w-3xl text-center text-sm leading-7 text-neutral-700">
          Discover the excellence of Hermès wallets, an essential collection designed for women and men. Fashioned from exceptional leathers, our models combine aesthetics and practicality. From the classic long format to compact wallets, each piece is designed for daily use, just like our clever coin purses. Find the emblematic signature of the Kelly line and an elegant color palette, from timeless black to natural brown. Gold or silver finishes enhance these durable creations.
        </p>
      )}
      {false && cat === "leather" && subLow === "card holders" && (
        <p className="mx-auto mt-12 max-w-3xl text-center text-sm leading-7 text-neutral-700">
          Discover the refined minimalism of Hermès card holders, discreet companions for him and her. From the ingenious Citizen Twill lined with silk to clean lines, each model celebrates leather in all its forms, from grained to smooth calfskin. These small leather goods accessories combine compact functionality and hand finishes. Available in a timeless palette including deep black or soft beige, our selection slips elegance into every pocket.
        </p>
      )}
      {false && cat === "leather" && subLow === "pouches and cases" && (
        <p className="mx-auto mt-12 max-w-3xl text-center text-sm leading-7 text-neutral-700">
          Bring a touch of order to your daily life with Hermès cases and pouches. These nomadic accessories, designed to protect your essentials, marry functionality and refinement. Whether cut from heritage leather or light technical silk, they slip easily into a bag or suitcase. Available in a palette ranging from deep black to the emblematic orange, our creations offer neat finishes to accompany all your travels.
        </p>
      )}
      {/* /home/ descriptive paragraphs — verbatim from hermes.com
          (home-page-findings.json, 2026-11-15). Parent page only.
          Collapsed by default to the first two sentences with See
          More, as on the original; expands to all 3 paragraphs. */}
      {isHomePage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {homeParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Living with Hermès means inviting a certain sense of poise and purity into the heart of one&apos;s intimacy. The home is not a mere backdrop, but a territory of expression where every object contributes to harmony. This vision of the interior draws from the Hermès heritage, where function dictates form and where premium materials including leather, silk, wood, or porcelain, become vessels for lasting emotion. It is a quest for balance between the structure of space and the warmth of the home, creating a sensory refuge where time seems to stand still.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Comfort takes shape through textures that invite the touch and warm the atmosphere. Within this inventory of softness, pillows provide colorful and graphic punctuation to seating, while cashmere or wool throws wrap moments of rest in incomparable warmth. This requirement for well-being extends to the most personal moments with our collection of pouches and bath linens, transforming a visit to the bathroom into a true self-care ritual. Each fiber is selected for its hold and suppleness, guaranteeing both aesthetic and sensory longevity.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The life of the home comes alive through sharing, particularly during meals where aesthetics meet conviviality. Hand-painted porcelain plates dialogue with the crystalline brilliance of glassware, creating tables that are narrative landscapes in their own right. This desire to structure beauty continues in the furniture, where creations combine technicality and elegance. The selection of furniture and lighting defines the contours of a room, notably offering sofas and daybeds with clean lines for a soulful seat. The freedom of imagination flourishes within Petit h, a workshop of metamorphosis where the House&apos;s materials invent a new destiny for themselves in the form of unexpected curiosities.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Living with Hermès means inviting a certain sense of poise and purity into the heart of one&apos;s intimacy. The home is not a mere backdrop, but a territory of expression where every object contributes to harmony…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setHomeParaOpen(!homeParaOpen)}>{homeParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Women's Shoes descriptive paragraphs — verbatim from
          hermes.com (category text fetch, 2026-11-15). Parent page
          only; shown in full, as on the original. */}
      {isWomensShoesPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            From women&apos;s moccasins with the legendary Roulis buckle to sandals with slender and bold lines, Hermès&apos; shoe collections have a spring in their step. In these timeless models, impeccable craftsmanship is combined with comfort and noble materials.
          </p>
          <p className="mt-4 text-sm leading-7 text-neutral-700">
            Elegant and feminine, our selection is passionate about Hermès&apos; legendary Oran sandals. In this exhilarating mix of casual city sneakers and leather ankle boots with iconic clasps, you are guaranteed to find your signature pair!
          </p>
        </div>
      )}

      {/* Men's Shoes descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-15). Parent page
          only; shown in full, as on the original. */}
      {isMensShoesParentPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Hermes shoes never misstep and add playful elegance to any men&apos;s silhouette. From city sneakers to cross-country boots, meet your new sole mate. Whether it&apos;s the gallivanting leather of the iconic Izmir sandals or the House&apos;s signature moccasins, step into the world of our men&apos;s shoe collections to find the perfect fit.
          </p>
        </div>
      )}

      {/* Women's Bags descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-15). Parent page
          only; shown in full, as on the original. */}
      {isWomensBagsPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Dive into the elegance of the Hermès bag and clutch collection for women, a testament to saddlery savoir-faire. From spacious totes in durable canvas to versatile crossbody bags in heritage leathers, every piece exudes sophistication. Adorned with precious palladium or gold-plated hardware, our designs range from large formats to delicate small handbags. Discover our latest architectural silhouettes, including the magnetic Hermès Geta and the timeless Neo Garden.
          </p>
        </div>
      )}

      {/* Men's Bags descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-15). Parent page
          only; shown in full, as on the original. */}
      {isMensBagsPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Step into the functional refinement of the men&apos;s bags collection. Crafted from premium materials, our men&apos;s bags combine timeless style with everyday practicality. Whether you need a sophisticated men&apos;s tote bag for work, a durable men&apos;s backpack for travel, or a sleek men&apos;s messenger bag for daily essentials, Hermès offers a variety of styles to suit your needs. Explore our collection of men&apos;s bags, from classic leather designs to modern interpretations, and find the perfect companion for your lifestyle. Our men&apos;s bags collection features a variety of designs, each crafted with meticulous attention to detail and exceptional quality. From the iconic Kelly Messenger to the versatile Herbag, each bag is a testament to Hermès&apos; commitment to craftsmanship and style. Discover a range of sizes, colors, and materials, ensuring you find the ideal bag for any occasion, whether it&apos;s a casual outing or a formal event. Elevate your style with a men&apos;s bag that reflects your personality and meets your practical needs, while embodying the timeless elegance of Hermès.
          </p>
        </div>
      )}

      {/* Bags and clutches parent ("View all", Group 11, 2026-11-18)
          descriptive paragraph — verbatim from hermes.com (category
          text fetch, 2026-11-18 07:58 UTC). Parent page only; shown
          in full, as on the original. The "bags for women" / "bags for
          men" links go to the two sub-pages; "small models" and
          "leather" stay plain text (their original destinations are
          filter links with no clone page). */}
      {isBagsViewPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Explore the iconic savoir-faire of Hermès through our complete bag and clutch collection. From versatile small models to larger tote bags, each piece showcases expert craftsmanship in heritage leather, silk, or canvas. Adorned with distinct gold or silver hardware, our selection transcends trends with the timeless silhouettes of our dedicated lines of{" "}
            <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Women's bags and clutches" })}>bags for women</button>
            {" "}and{" "}
            <button className="underline underline-offset-4" onClick={() => go({ t: "category", cat, sub: "Men's bags and clutches" })}>bags for men</button>
            .
          </p>
        </div>
      )}

      {/* Watches descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-15). Parent page
          only; shown in full, as on the original. */}
      {isWatchesPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Discover Hermès Time, a singular vision of time combining whimsy and rigor. Explore our collections of women&apos;s watches, where elegance is adorned with precious materials and deep black dials. Watchmaking ingenuity is also expressed in our men&apos;s watches, animated by the precision of quartz or poetic complications like the moon phase. From the sporty lines of the Hermès Cut to padlocked icons like the Kelly, each timepiece reflects our savoir-faire. Finally, personalize your style thanks to our interchangeable straps.
          </p>
        </div>
      )}

      {/* Equestrian descriptive paragraphs — verbatim from
          hermes.com (category text fetch, 2026-11-16). Parent page
          only; shown in full, as on the original. */}
      {isEquestrianPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Equestrianism has been the beating heart of Hermès since 1837. Our equipment combines the heritage of the saddler-harnesser with the high technicality of top-level sport. Each piece is the result of a quest for precision, embodied notably in our bespoke equestrian service, designed to meet the specific needs of every horse-and-rider pair.
          </p>
          <p className="mt-4 text-sm leading-7 text-neutral-700">
            Discover a technical and durable wardrobe. Crafted with the saddle stitch, our saddles, bridles, and tack accessories combine durability and ergonomics in our dedicated horse section. To accompany the effort, Hermès also offers a technical wardrobe for the rider, ranging from show jackets to riding breeches. On the track as in training, Hermès standards ensure an impeccable silhouette and performance in service of equestrian harmony.
          </p>
        </div>
      )}

      {/* Equestrian Horse descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-17). Horse page
          only; shown in full, as the parent Equestrian paragraph is.
          (Whether the original collapses it behind See More is
          unverified — the fetch gave no collapse signal.) */}
      {isHorsePage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Discover the excellence of tack in service of well-being. Equipment for the horse at Hermès is an alliance of technicality and respect for the animal. Our saddles, bridles, and tack accessories are designed to follow equine anatomy, guaranteeing optimal freedom of movement and absolute comfort. Thanks to our historical expertise as a saddler, each piece is fashioned to last, using exceptional leathers that acquire a patina over time. For perfect harmony between mount and rider, we offer a bespoke equestrian service to adapt each saddle to the unique morphological needs of the horse.
          </p>
        </div>
      )}

      {/* Equestrian Rider descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-17). Rider page
          only; shown in full, as the parent Equestrian paragraph is. */}
      {isRiderPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Explore a technical silhouette for performance. The Hermès rider&apos;s wardrobe is designed like a second skin, combining timeless elegance with textile innovation. Our show jackets, riding breeches, and technical polos are studied to offer total freedom of movement. Each ergonomic cut and breathable fabric aims to accompany the effort with discretion, allowing the rider to focus on the accuracy of their aids and the precision of their course.
          </p>
        </div>
      )}

      {/* Bath descriptive paragraphs — verbatim from hermes.com
          (category text fetch, 2026-11-17). Bath page only; below the
          grid with See More, as on the original. NOTE: "Scented bath and
          body care ritual" is only the page's document title — it is NOT
          body text on the original (verified live 2026-11-17), so it must
          not be rendered as a paragraph. */}
      {isBathPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {bathParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                For Hermès, the art of living is not a mere aesthetic; it is a daily philosophy that consists of cultivating beauty in the simplest rituals. Every object, every scent, and every texture is designed to provide a breath of fresh air, an enchanted pause in the tumult of the world. This holistic vision transforms the living space into a sensory refuge, where harmony is born from the precision of an olfactory accord or the softness of a material against the skin. It is a celebration of presence, here and now.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                This quest for well-being unfolds through universes that speak to everyone, whether for women or men. Fragrance escapes the bottle to inhabit the home, creating an atmosphere that reflects its inhabitant. The gesture of beauty is precise and soothing, extending to the hand care ritual, where color becomes an extension of personal expression, and care is a tribute to the artisan&apos;s primary instrument: the hand that creates, transforms, and caresses.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Choosing an element of this art of living means making a fragment of the House&apos;s history your own. Whether it be home fragrances, skincare, or grooming objects, each piece is designed to last and to grow more beautiful with time. This selection is an inexhaustible source of inspiration for fragrance and beauty gifts that reflect unique thoughtfulness. To give Hermès is to offer a suspended moment, an object that carries the mark of the right gesture and the brilliance of a creation made for the pleasure of the senses.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              For Hermès, the art of living is not a mere aesthetic; it is a daily philosophy that consists of cultivating beauty in the simplest rituals. Every object, every scent, and every texture is designed to provide a breath of fresh air, an enchanted pause in the tumult of the world.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setBathParaOpen(!bathParaOpen)}>{bathParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Charms descriptive paragraph — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Charms page only; below the grid with
          See More, as on the original (the paragraph sits behind an
          expander there). NOTE: "[bag accessories]" is literal in the
          original's own text — it is not a link and not an extraction
          artifact, so it is rendered verbatim. */}
      {isCharmsPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {charmParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Infuse a touch of whimsy into your leather goods with the Hermès bag charm collection. Handcrafted in Milo lambskin or Epsom calfskin like the Oran Nano charm, these playful companions often celebrate the House&apos;s equestrian universe. Explore our complete selection of [bag accessories] to personalize your allure with boldness. Available in a palette of vibrant colors and varied shapes, these objects of curiosity bring a unique and colorful signature to every handle.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Infuse a touch of whimsy into your leather goods with the Hermès bag charm collection. Handcrafted in Milo lambskin or Epsom calfskin like the Oran Nano charm, these playful companions often celebrate the House&apos;s equestrian universe.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setCharmParaOpen(!charmParaOpen)}>{charmParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Travel accessories descriptive paragraph — verbatim from
          hermes.com (SSR HTML, 2026-11-17). Travel accessories page
          only; below the grid with See More, as on the original. NOTE:
          the original's paragraph links "black" and "orange" to
          pre-filtered colour views; the clone renders them as plain
          text (no facet-link support in paragraph blocks). */}
      {isTravAccPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {travAccParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Perfect the art of the getaway with Hermès travel accessories. Thought out for organization and serenity, our collection protects your essentials. From passport covers to functional pouches, these nomadic companions, fashioned in leather or technical textiles, marry durability and elegance. Whether dressed in deep black or the iconic orange, they bring a distinctive signature to your luggage for a journey without a false note.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Perfect the art of the getaway with Hermès travel accessories. Thought out for organization and serenity, our collection protects your essentials.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setTravAccParaOpen(!travAccParaOpen)}>{travAccParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Suitcases descriptive paragraph — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Suitcases page only; below the grid
          with See More, as on the original. NOTE: the original's
          paragraph links "4-wheeled suitcases" and "beige" to
          pre-filtered views; the clone renders them as plain text. */}
      {isSuitcasesPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {suitParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Celebrate the art of movement with Hermès suitcases, ideal companions for great departures. Combining lightness and robustness, our 4-wheeled suitcases in technical canvas and leather facilitate every stopover. Their silent wheels and ergonomic handles promise absolute fluidity. From cabin to hold, opt for a clean aesthetic available in timeless nuances, such as natural beige. An invitation to travel the world with functional elegance.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Celebrate the art of movement with Hermès suitcases, ideal companions for great departures. Combining lightness and robustness, our 4-wheeled suitcases in technical canvas and leather facilitate every stopover.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setSuitParaOpen(!suitParaOpen)}>{suitParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Leather Accessories descriptive paragraph — verbatim from
          hermes.com (SSR HTML, 2026-11-17). Accessories parent page
          only; below the grid with See More, as on the original. */}
      {isLeatherAccPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {leatherAccParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Elevate your daily life and favorite objects with Hermès leather accessories. Bring a unique touch of whimsy to your bag thanks to our bag charms in leather, playful nods to the equestrian universe. Reinvent the carry and allure of your iconic pieces with our removable straps with graphic motifs. Elegance finally invites itself onto your desk: notebooks, pencil cases, and leather covers await you in our selection dedicated to reading and writing.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Elevate your daily life and favorite objects with Hermès leather accessories. Bring a unique touch of whimsy to your bag thanks to our bag charms in leather, playful nods to the equestrian universe.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setLeatherAccParaOpen(!leatherAccParaOpen)}>{leatherAccParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Luggage descriptive paragraph — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Luggage parent page only; below the
          grid with See More, as on the original. */}
      {isLuggagePage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {luggageParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Accompany every escapade with creations combining lightness and technicality. From great departures with our rolling suitcases or 48h travel bags, to details that simplify the stopover thanks to travel accessories, everything is thought out for movement. Robust leathers and signature canvases dress these road companions, promising borderless elegance and absolute functionality for nomadic spirits.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Accompany every escapade with creations combining lightness and technicality. From great departures with our rolling suitcases or 48h travel bags, to details that simplify the stopover thanks to travel accessories, everything is thought out for movement.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setLuggageParaOpen(!luggageParaOpen)}>{luggageParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Women's Hats and gloves descriptive paragraph — verbatim from
          hermes.com (SSR HTML, 2026-11-17). Hats and gloves page only;
          below the grid with See More, as on the original. NOTE: a
          single sentence on the original, so the collapsed form is the
          same sentence + "…" (the Charms pattern's sentence-boundary
          cut). */}
      {isWomensAccPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {womensAccParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Hermès accessories for women are bold and sophisticated, from colorful straw hats and soft wool beanies to whimsical handkerchiefs and warm leather gloves.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Hermès accessories for women are bold and sophisticated, from colorful straw hats and soft wool beanies to whimsical handkerchiefs and warm leather gloves.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setWomensAccParaOpen(!womensAccParaOpen)}>{womensAccParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Men's Ties, bow ties and pocket squares descriptive paragraph
          — verbatim from hermes.com (SSR HTML, 2026-11-17). Ties page
          only; below the grid with See More, as on the original. The
          parent page carries the SAME paragraph on the original, so it
          gets its own block + state below. The Men's Scarves page has
          NO paragraph on the original (no seo-text in its SSR HTML) —
          same as Children / Ballet / Twilly. */}
      {isTiesPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {tiesParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              From silk ties with cheerful motifs to silk pocket squares and multicolored silk bow ties, Hermès' collection of silk accessories for men offers chic ways to accentuate any silhouette. Whether you prefer bright colors or muted tones, playful, equestrian or graphic motifs, small or large sizes... our collections are designed to suit your mood and personality.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              From silk ties with cheerful motifs to silk pocket squares and multicolored silk bow ties, Hermès' collection of silk accessories for men offers chic ways to accentuate any silhouette.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setTiesParaOpen(!tiesParaOpen)}>{tiesParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Men's Ties and scarves parent descriptive paragraph — the
          SAME verbatim text as the Ties page on the original (SSR HTML,
          2026-11-17). Parent page only. */}
      {isMenTiesParentPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {menTiesParentParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              From silk ties with cheerful motifs to silk pocket squares and multicolored silk bow ties, Hermès' collection of silk accessories for men offers chic ways to accentuate any silhouette. Whether you prefer bright colors or muted tones, playful, equestrian or graphic motifs, small or large sizes... our collections are designed to suit your mood and personality.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              From silk ties with cheerful motifs to silk pocket squares and multicolored silk bow ties, Hermès' collection of silk accessories for men offers chic ways to accentuate any silhouette.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setMenTiesParentParaOpen(!menTiesParentParaOpen)}>{menTiesParentParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Watches Timepieces descriptive paragraph — verbatim from
          hermes.com (live category page text fetch, 2026-11-17).
          Timepieces page only; below the grid with See More, as on
          the original. The original carries inline links inside
          the paragraph (black / brown / orange / exceptional
          pieces) — rendered as plain text on the clone. */}
      {isTimepiecesPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {timepiecesParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Dive into the universe of Hermès horology, where technical expertise meets creative whimsy. A signature of the House, leather is showcased on interchangeable straps in deep shades: classic black, natural brown, or vibrant orange. Finally, discover the pinnacle of our savoir-faire through our exceptional pieces.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Dive into the universe of Hermès horology, where technical expertise meets creative whimsy.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setTimepiecesParaOpen(!timepiecesParaOpen)}>{timepiecesParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Petit h descriptive paragraphs — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Petit h page only; below the grid
          with See More, as on the original. NOTE: paragraphs 2 and 3
          each open with a lead phrase followed by a line break in the
          original's own markup ("A heritage carried by the artisanal
          gesture" / "The spirit of surprise and nomadic encounters"),
          rendered here with the same break. */}
      {isPetitHPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {petitHParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                The Petit h workshop is based on a philosophy of &quot;reverse creation&quot;: here, we do not start from a predetermined sketch, but from the material itself. This laboratory of ideas gives a second life to the House&apos;s dormant materials—such as leather scraps, silk remnants, crystal, or porcelain—to transform them into unexpected curiosities. Each piece is the result of a meeting between designers, artists, and artisans who unite their talents to repurpose resources with humor and poetry. This creative &quot;upcycling&quot; process gives birth to singular, often unique creations, where the ingenuity of the gesture transfigures the material&apos;s original purpose.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                A heritage carried by the artisanal gesture
                <br />
                This visionary approach could not exist without the exceptional technical mastery that has defined the House since its origins. The freedom of tone at Petit h is supported by savoir-faire passed down through six generations of artisans, ensuring that every object, no matter how whimsical, meets the highest standards of quality and durability. From wrapping a stirrup to weaving silk, the hand of the artisan remains the pivot of this adventure, transforming fragments of precious materials into fashion accessories, small furniture, or decorative objects inhabited by a true soul.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The spirit of surprise and nomadic encounters
                <br />
                Petit h is a world in motion that loves to meet its audience around the globe. Every Petit h event is designed as an ephemeral, staged stopover, offering total immersion in this spirit of a &quot;sidestep&quot; unique to the workshop. These privileged moments allow for the discovery of capsule collections and exclusive pieces that do more than decorate daily life—they re-enchant it. By choosing a Petit h creation, you opt for an object that celebrates the unpredictable, the beauty of rediscovered material, and the boldness of a craftsmanship that never stops inventing new horizons.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              The Petit h workshop is based on a philosophy of &quot;reverse creation&quot;: here, we do not start from a predetermined sketch, but from the material itself. This laboratory of ideas gives a second life to the House&apos;s dormant materials—such as leather scraps, silk remnants, crystal, or porcelain—to transform them into unexpected curiosities. Each piece is the result of a meeting between designers, artists, and artisans who unite their talents to repurpose resources with humor and poetry. This creative &quot;upcycling&quot; process gives birth to singular, often unique creations, where the ingenuity of the gesture transfigures the material&apos;s original purpose.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setPetitHParaOpen(!petitHParaOpen)}>{petitHParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Tech universe descriptive paragraphs — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Tech universe page only; below the
          grid with See More, as on the original. */}
      {isTechPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {techParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Hermès tech accessories combine the precision of digital innovation with the excellence of leather craftsmanship. Designed to protect and enhance your communication tools, our iPhone cases, Paddock chargers, and AirTag accessories are fashioned from calfskins—such as Barenia or Epsom leather—selected for their durability and unique feel. Each piece is studied to guarantee perfect ergonomics and optimal protection against daily use, while preserving the finesse of the connected object.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                This selection meets the needs of contemporary mobility with an absolute commitment to quality. Our tech accessories integrate essential features, such as wireless charging compatibility, without ever compromising the clean aesthetic unique to Hermès. Whether it is wrapped cases or carrying straps, the use of the saddle stitch and refined finishes transforms a technological tool into an object of character. Choosing a Hermès tech accessory means opting for durability that traverses innovation cycles with constant elegance.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Hermès tech accessories combine the precision of digital innovation with the excellence of leather craftsmanship. Designed to protect and enhance your communication tools, our iPhone cases, Paddock chargers, and AirTag accessories are fashioned from calfskins—such as Barenia or Epsom leather—selected for their durability and unique feel.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setTechParaOpen(!techParaOpen)}>{techParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Furniture descriptive paragraphs — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Furniture page only; below the grid
          with See More, as on the original. */}
      {isFurnPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {furnParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Hermès furniture is defined by a constant search for balance, where structure dialogues with comfort in absolute purity. Each piece of furniture is designed to integrate into the architecture of a space while asserting its own personality. This approach prioritizes premium materials, such as saddle leather or solid oak, to create pieces that endure over time. At the heart of the living room, sofas and daybeds offer generous volumes and exemplary poise, providing seating that is both supple and structured, perfect for conversation or daydreaming.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The table is the gathering point of domestic life, a place for meeting and creation. Our tables are designed as platforms for exchange, combining solid construction with the fineness of finishes. To complete these living spaces, armchairs and ottomans provide elegant modularity, allowing the space to be reorganized according to the needs of the moment. Each piece is a tribute to the hand of the cabinetmaker and the upholsterer, where every joint and every stitch bears witness to uncompromising excellence. Around the table, chairs ensure perfect support, combining visual lightness with robustness. Finally, rugs, through their patterns and weaves, provide an acoustic and sensory dimension essential to the harmony of an interior.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The atmosphere of a room is perfected by the reflections and textures within it. Hermès mirrors do more than reflect reality; they capture light with frames crafted as works of art. Together, these elements compose a score where beauty and utility meet in total serenity.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Hermès furniture is defined by a constant search for balance, where structure dialogues with comfort in absolute purity. Each piece of furniture is designed to integrate into the architecture of a space while asserting its own personality.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setFurnParaOpen(!furnParaOpen)}>{furnParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Cases and bath linens descriptive paragraphs — verbatim from
          hermes.com (SSR HTML, 2026-11-17). Cases page only; below the
          grid with See More, as on the original. */}
      {isCasesPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {casesParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Bath time is a quiet interlude, a return to oneself that demands the most delicate materials. Hermès designs its linens with particular attention to fiber length and loop density, guaranteeing perfect absorption and an incomparable plush sensation. The contact of the fiber against the skin is a promise of comfort.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Our towel collection explores a palette of subtle, elegant colors, often punctuated by discreet graphic signatures. From guest towels to generous bath sheets, each piece is designed to last and maintain its suppleness wash after wash. This textile harmony brings a visual structure to the bathroom, creating a private spa atmosphere where elegance resides in the simplicity of the gesture.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                To extend this well-being beyond the home or to organize beauty essentials, our pouches are indispensable companions. Whether in durable technical canvas or supple leather, they combine practicality with aesthetics. Their compartments and closures are studied for fluid use, protecting your bottles and accessories with silent efficiency. Choosing these objects means adopting an art of travel and organization where every detail is designed to simplify life while embellishing it.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Bath time is a quiet interlude, a return to oneself that demands the most delicate materials. Hermès designs its linens with particular attention to fiber length and loop density, guaranteeing perfect absorption and an incomparable plush sensation.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setCasesParaOpen(!casesParaOpen)}>{casesParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Office and writing descriptive paragraphs — verbatim from
          hermes.com (SSR HTML, 2026-11-17). Office page only; below the
          grid with See More, as on the original. */}
      {isOfficePage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {officeParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                The office is a territory apart, a place where the mind focuses and thoughts take shape. At Hermès, office accessories are designed to transform organization into a daily pleasure, favoring leather for its soft touch and reassuring patina.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                In a digital world, the House provides a tactile and enduring response to contemporary needs. Even computer use gains elegance thanks to our grained leather mouse pads, offering a perfect glide and lasting comfort for the wrist. To never lose sight of what moves us, leather-wrapped photo frames protect memories with minimalist elegance. These objects create a link between the past and the present, anchoring work in a personal and sensitive dimension.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The House&apos;s high standards also apply to the most technical objects, granting them an unexpected aesthetic dimension. Our charging objects, combining technology with premium leather, hide artifice behind the beauty of the material. By choosing these office accessories, you opt for a work environment where every gesture is supported by artisanal excellence, making precision a supreme form of intellectual freedom.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              The office is a territory apart, a place where the mind focuses and thoughts take shape. At Hermès, office accessories are designed to transform organization into a daily pleasure, favoring leather for its soft touch and reassuring patina.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setOfficeParaOpen(!officeParaOpen)}>{officeParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}


      {/* Decorative objects and games descriptive paragraphs — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Decorative page only; below the
          grid with See More, as on the original. */}
      {isObjectsPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {objectsParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                At Hermès, an object is never an accessory; it is a necessary punctuation. These creations, often small in scale, are designed with the same exacting standards as the most imposing pieces. Whether in leather, wood, or metal, these objects inhabit a space with their singular presence, transforming mundane gestures into moments of aesthetic pleasure.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Certain objects are tasked with collecting the superfluous to keep only the essential. Porcelain or leather change trays and ashtrays welcome the small trifles of the day with sovereign distinction, becoming visual landmarks in an entryway or on a desk. To protect what is most precious, our boxes and cases combine the rigor of structure with the softness of an interior leather lining. These vessels are refuges for memories—objects of legacy that protect as much as they decorate, illustrating the House&apos;s mastery of the art of order and secrets.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The spirit of the House also expresses itself beyond the walls, accompanying movement toward the outdoors. Even in the rain, one&apos;s allure remains impeccable thanks to objects designed for protection. Our umbrellas, featuring turned wood handles and canopies in subtle colors, are feats of artisanal craftsmanship. They offer an elegant response to the whims of the sky. Every detail, from the wrist strap to the mechanism, is studied to provide a fluid experience, making every outing a serene stroll, regardless of the horizon.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              At Hermès, an object is never an accessory; it is a necessary punctuation. These creations, often small in scale, are designed with the same exacting standards as the most imposing pieces.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setObjectsParaOpen(!objectsParaOpen)}>{objectsParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* Blankets and pillows descriptive paragraphs — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Blankets page only; below the
          grid with See More, as on the original. */}
      {(isTextilesPage || isTextilesPageLive) && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {textilesParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Les textiles chez Hermès sont les architectes invisibles du bien-être domestique. Ils ne se contentent pas d’habiller une pièce, ils en définissent la température émotionnelle et tactile. Puisant dans une maîtrise exceptionnelle des fibres naturelles, la maison propose des créations où le tissage, l’impression et la broderie se répondent pour créer un paysage intérieur vibrant. Qu’il s’agisse de lin, de laine ou de cachemire, chaque textile est une promesse de douceur et de protection.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Dans le salon ou la chambre, le textile Hermès se fait l’allié des instants de décompression. Les coussins deviennent des objets de design à part entière, apportant une note graphique ou un contraste de couleurs qui réveille une assise. Pour les soirées plus fraîches ou les moments de lecture, les plaids offrent leur légèreté et leur chaleur enveloppante, témoins d’un savoir-faire artisanal qui privilégie la finesse de la fibre. Ces pièces, souvent ornées de motifs emblématiques, sont des compagnons de route qui s’embellissent avec le temps, acquérant une souplesse unique au fil des usages.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                La chambre à coucher, sanctuaire de la maison, exige une attention particulière portée à la qualité du sommeil et du repos. Les couvertures Hermès s’inscrivent dans cette quête de l’essentiel, proposant une structure thermique idéale et un tomber impeccable. Leur présence sur le lit apporte une sérénité immédiate, fruit d’une fabrication rigoureuse où chaque point est contrôlé. Choisir ces textiles, c’est investir dans des objets qui respectent la peau et l’environnement, des pièces conçues pour durer et être transmises, portant en elles l’esprit de famille et la chaleur d’un foyer habité par le beau.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Les textiles chez Hermès sont les architectes invisibles du bien-être domestique. Ils ne se contentent pas d’habiller une pièce, ils en définissent la température émotionnelle et tactile.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setTextilesParaOpen(!textilesParaOpen)}>{textilesParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* Maroquinerie descriptive paragraph — verbatim from hermes.com
          (live read, 2026-11-23). Parent page only; below the grid with
          Afficher plus / Afficher moins, as on the original. The paragraph's
          five inline links (sacs pour femme, sacs pour homme, petite
          maroquinerie, portefeuilles, valises) are plain text for now. */}
      {isMaroquinerieParentLive && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {maroParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Pénétrez dans l’univers de la maroquinerie Hermès, un monde façonné par l’excellence. Explorez les silhouettes iconiques des sacs pour femme et l’élégance structurée des sacs pour homme. Notre expertise artisanale s’étend à la petite maroquinerie, proposant des pochettes polyvalentes et des portefeuilles intemporels aux couleurs vibrantes. Pour le quotidien ou les lointains horizons avec nos valises, découvrez des créations en cuir fin ou en toile. Des petits aux grands formats, chaque pièce est sublimée par des finitions signature dorées ou argentées.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Pénétrez dans l’univers de la maroquinerie Hermès, un monde façonné par l’excellence. Explorez les silhouettes iconiques des sacs pour femme et l’élégance structurée des sacs pour homme.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setMaroParaOpen(!maroParaOpen)}>{maroParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* Sports and outdoor descriptive paragraphs — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Sports page only; below the
          grid with See More, as on the original. */}
      {isSportsPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {sportsParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                At Hermès, games and sports are not mere distractions; they are expressions of discipline, freedom, and joy. The House approaches this universe with the same artisanal mastery as its historical métiers, transforming a sporting tool into a design object. Whether for a game among friends or solitary training, the equipment used influences the quality of the moment. We create objects that invite effort with elegance, prioritizing materials that live with movement and grow more beautiful through action.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The quest for physical and mental well-being finds a precise response in our collections dedicated to gentle disciplines. The practice of yoga demands total concentration and harmony with one&apos;s environment. Our yoga accessories, from the mat to the strap, are designed to support the body with remarkable anatomical precision and tactile softness. Each piece is an invitation to mindfulness, where the simplicity of the design encourages a quiet mind.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Sport at Hermès is also a matter of legacy and shared pleasure. Our board games and sporting accessories are life companions that cross generations. They carry within them the spirit of conquest and the rigor of the gesture, whether it be the precision of a throw or the strategy of a game of chess. By choosing these objects, you embrace a philosophy where leisure becomes an art—a way to cultivate energy and curiosity.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              At Hermès, games and sports are not mere distractions; they are expressions of discipline, freedom, and joy. The House approaches this universe with the same artisanal mastery as its historical métiers, transforming a sporting tool into a design object.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setSportsParaOpen(!sportsParaOpen)}>{sportsParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* Beach descriptive paragraphs — verbatim from hermes.com
          (SSR HTML, 2026-11-17). Beach page only; below the
          grid with See More, as on the original. */}
      {isBeachPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {beachParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Hermès accompanies these solar escapes with a collection designed for clarity and movement. The beach becomes a stage for vibrant graphic expression, where the House&apos;s motifs unfold on lightweight and generous materials. It is an invitation to experience summer with quiet confidence, prioritizing fabrics that breathe and capture the light.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Resting by the ocean demands a seat worthy of the name. Our beach towels and mats, with their exceptional plushness, offer unrivaled protection against the heat of the sand, inviting hours of reading or contemplation. To wrap oneself in a breath of silk or fine cotton between swims, pareos display dreamlike prints that dance with the wind. They are a touch of light sophistication, capable of being tied in a thousand ways to suit every silhouette with natural grace and disarming simplicity.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                To carry everything that makes the day perfect, organization is key. Our beach bags are designed to brave salt and wind while maintaining impeccable poise. Their spacious volumes welcome towels, books, and skincare with effortless ease, while their sturdy handles ensure a comfortable carry. These objects combine the performance of canvas with premium leather finishes, perfectly illustrating the House&apos;s spirit of travel.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Hermès accompanies these solar escapes with a collection designed for clarity and movement. The beach becomes a stage for vibrant graphic expression, where the House&apos;s motifs unfold on lightweight and generous materials.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setBeachParaOpen(!beachParaOpen)}>{beachParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* The Wonders descriptive paragraph — verbatim from hermes.com
          (SSR HTML, 2026-11-17). The Wonders page only; below the grid
          with See More, as on the original. NOTE: "[gold jewelry]" and
          "[silver jewelry]" are literal in the original's own text (facet
          links there) — rendered verbatim as plain text. */}
      {isWondersPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {wondersParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Hermès icons become talismans in this collection dedicated to the House&apos;s emblems. Padlocks, keys, miniature bags, and Ex-Libris signatures become precious amulets to keep close to you. Collect these symbols of luck and style through our delicate [gold jewelry], or opt for the modernity of our [silver jewelry]. A play of lively and protective miniatures that tells the story of Hermès in a confidential format.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Hermès icons become talismans in this collection dedicated to the House&apos;s emblems. Padlocks, keys, miniature bags, and Ex-Libris signatures become precious amulets to keep close to you.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setWondersParaOpen(!wondersParaOpen)}>{wondersParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Precious moments descriptive paragraph — verbatim from
          hermes.com (SSR HTML, 2026-11-17). Precious moments page only;
          below the grid with See More, as on the original. NOTE: "[gold
          jewelry]" and "[silver jewelry]" are literal in the original's
          own text — rendered verbatim as plain text. */}
      {isPreciousPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {preciousParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Celebrate emotion and unbreakable bonds with the Precious Moments collection. Each creation is a promise, designed to mark unforgettable moments, from engagement to anniversaries. Let your heart speak with the eternal radiance and setting of our [gold jewelry], or choose the symbolic purity of our [silver jewelry]. Exceptional adornments that combine jewelry finesse with the strength of feelings to accompany throughout your life.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Celebrate emotion and unbreakable bonds with the Precious Moments collection. Each creation is a promise, designed to mark unforgettable moments, from engagement to anniversaries.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setPreciousParaOpen(!preciousParaOpen)}>{preciousParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Chaînes d'ancre descriptive paragraph — verbatim from
          hermes.com (live text fetch, 2026-11-17; the original's US page
          carries this paragraph IN FRENCH — do NOT translate it).
          Chaînes d'ancre page only; below the grid with See More, as on
          the original. NOTE: "[bijoux en or]" and "[bijoux en argent]"
          are literal in the original's own text (facet links there) —
          rendered verbatim as plain text. */}
      {isChainedAncrePage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {chainParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Née du regard de Robert Dumas sur une chaîne de bateau en 1938, la collection Chaîne d&apos;ancre incarne l&apos;esprit marin d&apos;Hermès. Le maillon s&apos;affranchit de sa fonction pour devenir une sculpture fluide et graphique, symbole d&apos;une robustesse sophistiquée. Laissez-vous séduire par ses volumes généreux à travers nos [bijoux en or] aux reflets solaires, ou préférez l&apos;éclat lunaire et la force de caractère de nos [bijoux en argent]. Une véritable ode au mouvement et à la matière.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Née du regard de Robert Dumas sur une chaîne de bateau en 1938, la collection Chaîne d&apos;ancre incarne l&apos;esprit marin d&apos;Hermès.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setChainParaOpen(!chainParaOpen)}>{chainParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Reading and writing descriptive paragraph — verbatim from
          hermes.com (live text fetch, 2026-11-17; the SSR HTML for this
          page is the 770-byte shell, so no paragraph was extractable
          from it). Reading page only; below the grid with See More, as
          on the original. NOTE: "[leather reading accessories]" is
          literal in the original's own text (a facet link there) —
          rendered verbatim as plain text. */}
      {isReadingPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {readingParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Cultivate the art of the word with Hermès reading and writing accessories. From notebooks with neat binding to rechargeable leather covers, each object invites you to put your thoughts on paper. Discover our [leather reading accessories] which combine functionality and aesthetics: paperweights, pencil cases, or colorful bookmarks.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Cultivate the art of the word with Hermès reading and writing accessories. From notebooks with neat binding to rechargeable leather covers, each object invites you to put your thoughts on paper.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setReadingParaOpen(!readingParaOpen)}>{readingParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Women's Scarves descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-16). Parent page
          only; shown in full, as on the original. */}
      {isWomensScarvesPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Delve into the colorful, ethereal and sensory world of Hermès scarves. Countless ways to style: The Maison&apos;s emblematic silk scarves are best accessorized using scarf rings, while larger Hermès shawls can be knotted to reflect your creativity. Whether draped around your neck or tied in your hair, glistening rectangle silk scarves and Hermès bandanas offer infinite possibilities to express your style with a touch of effortless elegance.
          </p>
        </div>
      )}

      {/* Men's RTW descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-16). Parent page
          only; shown in full, as on the original. */}
      {isMensRtwPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Creating suits with clean lines and sensual materials, with a focus on movement to ensure they stand the test of time. Put on a shirt with discreet signatures or daring prints and colors. Then jump into a plain or printed T-shirt for a more casual look. The Hermès men&apos;s ready-to-wear collection offers a wide range of styles to suit a variety of lifestyles and express one&apos;s personality through the seasons.
          </p>
        </div>
      )}

      {/* Women's RTW descriptive paragraph — verbatim from
          hermes.com (category text fetch, 2026-11-16). Parent page
          only; shown in full, as on the original. */}
      {isWomensRtwPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          <p className="text-sm leading-7 text-neutral-700">
            Explore the latest Hermès Women&apos;s Collection: A canvas for personal expression, rendered in the finest materials and versatile designs. Discover meticulously crafted garments and accessories, each designed to become integral to your unique style narrative. A legacy of subtle refinement.
          </p>
        </div>
      )}

      {/* Gifts descriptive paragraphs — verbatim from hermes.com
          (live category page, 2026-11-16). Parent page only; collapsed
          to the first two sentences of paragraph 1 with See More, as on
          the original. NOTE: an earlier gifts-paragraph.txt variant
          ("object of character" / "quiet vibration of the hand" /
          "piece of silverware" / "art of gifting") differs from the
          live page; it is preserved at gifts-paragraph-old-variant.txt
          and must NOT be used. The live text is in gifts-paragraph.txt. */}
      {isGiftsPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {giftParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Gifting at Hermès is an act of sharing: a story, a moment of poise, and the resonance of centuries-old craftsmanship. It is far more than a simple gesture; it is a meeting between a thoughtful intention and an object of exceptional beauty.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Finding the perfect gift is a sensory journey. From the narrative folds of a silk scarf to the shimmer of a fine jewel, every gift carries a touch of emotion and meaning.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                To ensure your surprise is as flawless as the object within, we invite you to explore our guidance dedicated to choosing the ideal gift—each idea chosen to celebrate and enchant.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Gifting at Hermès is an act of sharing: a story, a moment of poise, and the resonance of centuries-old craftsmanship. It is far more than a simple gesture; it is a meeting between a thoughtful intention and an object of exceptional beauty…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setGiftParaOpen(!giftParaOpen)}>{giftParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      {/* Group 9 (2026-11-18) — Gifts sub-pages + Watches Women / Men
          descriptive paragraphs, verbatim from hermes.com (live
          category page reads + category text fetches, 2026-11-18).
          Collapsed = paragraph 1 + "…", See More / See less (Bath
          pattern). PROVENANCE: Gifts women P1 matches the live read
          exactly; its P2/P3, and the children / dogs paragraphs, come
          from the pages' own category text (meta description) — the
          live reads did not record them, so the parent's live verify
          must confirm the expanded text. Gifts men P1 was the 2026-11-18
          LIVE READ text ("quiet elegance and exceptional craftsmanship");
          the 2026-11-19 live read gives a DIFFERENT P1 ("designed to
          last and accompany daily life with precision") — either the
          original changed the text or one read is wrong; the newer,
          fully-quoted read is used here, and the parent's live verify
          should confirm it. Its P2/P3 are the meta candidates.
          Watches paragraphs carry inline links on the original
          (black / brown / silver / H08 / Cut / Cape Cod) — rendered
          as plain text on the clone (Timepieces pattern). */}
      {isGiftWomenPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {giftWomenParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Finding the perfect gift for a woman is an exploration of Hermès, where each object tells a story of craftsmanship and high standards. Whether you are seeking a present for a specific occasion or to celebrate a suspended moment, our selection of gifts offers a variety of iconic pieces and new iterations. From fashion accessories to decorative objects, the House&apos;s universe offers gift ideas that combine utility with a timeless aesthetic. To give a piece of Hermès is to choose an object designed to last, that grows more beautiful with time, and accompanies every silhouette with natural distinction.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                At the heart of this quest for the perfect present, silk holds a privileged place. The silk scarf, with its narrative motifs and vibrant colors, remains an absolute gift of elegance, capable of transforming an allure with a simple gesture. For something more personal, small leather goods offer leather objects with impeccable finishes, combining the suppleness of skins with the precision of the saddle stitch. The House&apos;s jewelry also allows for punctuating one&apos;s style with a precious glow.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The art of gifting also extends to the senses with our fragrance and make-up collections. Choosing a scent is a delicate way to highlight a personality. The beauty line offers daily care gestures transformed into rituals of pleasure. Finally, for those who cherish their interior, Hermès home objects complete this inventory of curiosities. To accompany you in the preparation of this surprise, we invite you to discover our guidance dedicated to the art of gifting, ensuring that every gesture of your order is imbued with the greatest delicacy.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Finding the perfect gift for a woman is an exploration of Hermès, where each object tells a story of craftsmanship and high standards. Whether you are seeking a present for a specific occasion or to celebrate a suspended moment, our selection of gifts offers a variety of iconic pieces and new iterations. From fashion accessories to decorative objects, the House&apos;s universe offers gift ideas that combine utility with a timeless aesthetic. To give a piece of Hermès is to choose an object designed to last, that grows more beautiful with time, and accompanies every silhouette with natural distinction.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setGiftWomenParaOpen(!giftWomenParaOpen)}>{giftWomenParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {isGiftMenPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {giftMenParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Finding the perfect gift for a man at Hermès is an exploration of the House&apos;s métiers, where each object is designed to last and accompany daily life with precision. Whether you are seeking a present for a birthday, a graduation, a wedding, or simply to show your appreciation, our gift ideas for men will lead you to timeless pieces: leather goods, watches, jewelry, silk, ready-to-wear, and home objects. Each gift tells a story of excellence, craftsmanship, and art de vivre.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                At the heart of this quest for the perfect Hermès present for men, precision leather goods and silk hold a central place and constitute essential gift choices. Wallets, card holders, and ties are crafted to endure, while masculine jewelry allows for adding a touch of character to any allure. Each piece reflects the house&apos;s creative vision, where the artisan&apos;s hand transforms the material into a functional work of art.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The art of gifting also extends to watchmaking and fragrance. Choosing a Hermès watch means giving a timepiece with sophisticated mechanics and singular style. For a sensory experience, our fragrances for men create a memorable and personal gift. Giving Hermès is a ritual that begins with the choice of the object and continues through to its presentation. To ensure your gesture is worthy of the occasion, we see that every order benefits from meticulous preparation. To accompany you in the preparation of this surprise, we invite you to discover our guidance dedicated to the art of gifting, ensuring that every gesture of your order is imbued with the greatest delicacy.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Finding the perfect gift for a man at Hermès is an exploration of the House&apos;s métiers, where each object is designed to last and accompany daily life with precision. Whether you are seeking a present for a birthday, a graduation, a wedding, or simply to show your appreciation, our gift ideas for men will lead you to timeless pieces: leather goods, watches, jewelry, silk, ready-to-wear, and home objects. Each gift tells a story of excellence, craftsmanship, and art de vivre.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setGiftMenParaOpen(!giftMenParaOpen)}>{giftMenParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {isGiftChildPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {giftChildParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Finding a baby gift at Hermès is a celebration of life&apos;s first moments. Our selection offers objects designed to accompany a newborn&apos;s awakening and the parents&apos; enchantment through durable creations. Whether you are looking for a present for a birth, a christening, or a first birthday, the world of childhood unfolds in an inventory of iconic pieces. To give a Hermès gift for a newborn is to choose a first treasure, a piece of craftsmanship destined to become a precious family heirloom.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                The wardrobe for little ones highlights natural and soothing materials, selected with the highest standards. Cashmere baby blankets, booties, and beanies wrap the child in warmth, while terry cloth bath linens bring a soft touch after bathing rituals. For the awakening of the senses, poetic stuffed animals and plush toys stimulate the imagination with refined elegance. These baby gift ideas are promises of well-being, designed to last and move through the early years with faithfulness. The art of gifting at Hermès also extends to traditional objects that mark life&apos;s milestones. Decorative objects for the nursery, such as precious wood photo frames and music boxes, are also featured.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                From the choice of the object to its delivery, we accompany you to ensure the surprise is complete. If you wish to learn more about the presentation of your gift, shipping times, or return policies for your newborn items, we invite you to consult our guidance dedicated to gifts.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Finding a baby gift at Hermès is a celebration of life&apos;s first moments. Our selection offers objects designed to accompany a newborn&apos;s awakening and the parents&apos; enchantment through durable creations. Whether you are looking for a present for a birth, a christening, or a first birthday, the world of childhood unfolds in an inventory of iconic pieces. To give a Hermès gift for a newborn is to choose a first treasure, a piece of craftsmanship destined to become a precious family heirloom.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setGiftChildParaOpen(!giftChildParaOpen)}>{giftChildParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {isGiftDogsPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {giftDogsParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Celebrating the loyalty of one&apos;s four-legged companion is a gesture imbued with tenderness and distinction. To give a Hermès gift for a dog is to choose an object of design where the House&apos;s saddlery heritage meets the absolute comfort of the animal. Protected by the emblematic orange box, each present becomes the symbol of a shared affection, transforming a simple walk or a moment of rest into a true ritual of elegance. Whether to mark an event or simply for the pleasure of giving, our selection of canine accessories honors the nobility of this unbreakable bond.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Our inventory of gift ideas offers artisanal pieces designed to last and grow more beautiful over time. Leather savoir-faire is expressed through dog collars and leashes with impeccable finishes, while the art of living invites itself into the home with oak wood bowls and cozy baskets. Each accessory is crafted with the same exigence as our equestrian collections, guaranteeing a robustness and richness of raw materials without equal. To give one of these creations is to ensure an exceptional piece of equipment for one&apos;s companion that combines functionality and aesthetics.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Gifting at Hermès is a ritual that demands precision from selection to delivery. To accompany you serenely in the choice of a size or to perfect the presentation of your gift, we invite you to discover our support for special gifts.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Celebrating the loyalty of one&apos;s four-legged companion is a gesture imbued with tenderness and distinction. To give a Hermès gift for a dog is to choose an object of design where the House&apos;s saddlery heritage meets the absolute comfort of the animal. Protected by the emblematic orange box, each present becomes the symbol of a shared affection, transforming a simple walk or a moment of rest into a true ritual of elegance. Whether to mark an event or simply for the pleasure of giving, our selection of canine accessories honors the nobility of this unbreakable bond.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setGiftDogsParaOpen(!giftDogsParaOpen)}>{giftDogsParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {isWatchWomenPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {watchWomenParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                The Hermès vision of time embraces femininity, blending timepieces&apos; precision with the poetry of design. True objects of style, our women&apos;s watches enhance the wrist while celebrating our saddlery heritage. Elegance resides in the details of the interchangeable straps: opt for the absolute sleekness of black, the authentic warmth of brown leather, or the subtlety of a contemporary silver watches.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Each timepiece asserts a unique allure. Embrace the bold geometry and sporty spirit of the Hermès H08, or let yourself be drawn to the round, beveled lines of the daring Hermès Cut. Finally, rediscover a timeless icon with the Cape Cod, whose famous &quot;square in a rectangle&quot; case pays a vibrant tribute to the Chaîne d&apos;Ancre link.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              The Hermès vision of time embraces femininity, blending timepieces&apos; precision with the poetry of design. True objects of style, our women&apos;s watches enhance the wrist while celebrating our saddlery heritage. Elegance resides in the details of the interchangeable straps: opt for the absolute sleekness of black, the authentic warmth of brown leather, or the subtlety of a contemporary silver watches.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setWatchWomenParaOpen(!watchWomenParaOpen)}>{watchWomenParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {isWatchMenPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {watchMenParaOpen ? (
            <>
              <p className="text-sm leading-7 text-neutral-700">
                Masculine time according to Hermès is a matter of form, movement, and allure. Our men&apos;s watches combine the rigor of fine mechanics with a bold aesthetic, designed to seamlessly fit into everyday life.
              </p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">
                Discover the sporty allure and contemporary geometry of the Hermès H08, a true balance between tension and fluidity. Let yourself be captivated by the clean lines and versatility of the new Hermès Cut, or assert an architectural elegance with the iconic Cape Cod and its famous &quot;square in a rectangle&quot; case. Finally, elevate your timepiece with our saddlery savoir-faire: opt for the deep and timeless character of a black leather strap, the absolute signature of uncompromising chic.
              </p>
            </>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Masculine time according to Hermès is a matter of form, movement, and allure. Our men&apos;s watches combine the rigor of fine mechanics with a bold aesthetic, designed to seamlessly fit into everyday life.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setWatchMenParaOpen(!watchMenParaOpen)}>{watchMenParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}
      {/* Group 10 (2026-11-18) — Jewelry Men descriptive paragraph,
          verbatim from hermes.com (live category page text fetch,
          2026-11-18). One paragraph; the original's inline links
          (white gold wedding rings / cufflinks / bracelets /
          necklaces / white gold necklaces) are rendered as plain text
          (Timepieces pattern). Collapsed = P1 + "…", See More /
          See less (Bath pattern). */}
      {isJewelryMenPage && (
        <div className="mx-auto mt-12 max-w-3xl text-center">
          {jewelryMenParaOpen ? (
            <p className="text-sm leading-7 text-neutral-700">
              Affirmation of style, Hermès men&apos;s jewelry explores the tension between raw materials and architectural design. Silver, leather, and gold unite to create pieces with assumed masculinity, where function inspires form. Discover the modern purity and radical graphics of our white gold wedding rings, discreet symbols of an eternal attachment. Elegance is also played out in functional details: our cufflinks revisit saddle studs or motifs from the Ex-Libris collection to sublime the shirt with wit. The iconic Chaîne d&apos;ancre link, inspired by the marine universe, structures many of our bracelets, whether braided with Tournis leather or sculpted in solid metal. This graphic strength is also worn as a long necklace: explore our necklaces with assertive volumes, and let yourself be captivated by the mineral and sophisticated radiance of our white gold necklaces, touches of cold light on the silhouette.
            </p>
          ) : (
            <p className="text-sm leading-7 text-neutral-700">
              Affirmation of style, Hermès men&apos;s jewelry explores the tension between raw materials and architectural design. Silver, leather, and gold unite to create pieces with assumed masculinity, where function inspires form. Discover the modern purity and radical graphics of our white gold wedding rings, discreet symbols of an eternal attachment. Elegance is also played out in functional details: our cufflinks revisit saddle studs or motifs from the Ex-Libris collection to sublime the shirt with wit. The iconic Chaîne d&apos;ancre link, inspired by the marine universe, structures many of our bracelets, whether braided with Tournis leather or sculpted in solid metal. This graphic strength is also worn as a long necklace: explore our necklaces with assertive volumes, and let yourself be captivated by the mineral and sophisticated radiance of our white gold necklaces, touches of cold light on the silhouette.…
            </p>
          )}
          <button className="mt-3 text-xs font-medium uppercase tracking-[0.2em] underline underline-offset-4" onClick={() => setJewelryMenParaOpen(!jewelryMenParaOpen)}>{jewelryMenParaOpen ? "Afficher moins" : "Afficher plus"}</button>
        </div>
      )}

      <button aria-label="Filtrer les produits" className={`font-mono-d fixed bottom-4 left-1/2 z-40 flex h-12 -translate-x-1/2 items-center gap-2 px-8 text-xs font-medium uppercase tracking-normal shadow-lg ring-1 ring-black/10 lg:hidden ${totalSel > 0 ? "bg-black text-white" : "bg-white"}`} onClick={openDrawer}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2.2" /><circle cx="10" cy="17" r="2.2" /></svg>
        Filtrer{totalSel > 0 ? ` (${totalSel})` : ""}
      </button>

      {fOpen && (
        <div className="fixed inset-0 z-50 bg-black/40" onClick={closeDrawer}>
          <div className="drawer-in absolute flex flex-col bg-[#fffcf7] max-lg:inset-x-0 max-lg:bottom-0 max-lg:max-h-[88vh] lg:right-0 lg:top-0 lg:h-full lg:w-[33vw] lg:min-w-[380px] lg:max-w-[520px]" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Filter">
            <div className="flex items-center justify-between px-6 pt-5">
              <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">FILTRER</h2>
              <button aria-label="Fermer les filtres" className="flex items-center gap-1.5 py-1 text-sm" onClick={closeDrawer}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
                Fermer
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4">
              <p className="pt-2 text-xs text-neutral-500">Mise à jour {draftCount} produits</p>
              <p className="mt-3 text-xs leading-5 text-neutral-500">Sélectionner un filtre appliquera la mise à jour des produits affichés sur la page</p>
              <div className="mt-4 flex items-start justify-between gap-4 border-t border-black/10 pt-4">
                <div>
                  <p className="text-sm font-medium">Disponible en ligne</p>
                </div>
                <button type="button" role="switch" aria-checked={dOnline} aria-label="Disponible en ligne" onClick={() => { setDOnline(!dOnline); }} className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${dOnline ? "bg-black" : "bg-black/25"}`}>
                  <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${dOnline ? "left-[22px]" : "left-0.5"}`} />
                </button>
              </div>
              {sections.map(renderSection)}
            </div>
            <div className="border-t border-black/10 px-6 py-4">
              {totalSel > 0 && <button aria-label="Effacer les filtres appliqués" className="mb-3 w-full border border-black bg-white py-3 text-[12px] font-semibold uppercase tracking-[0.25em] text-black" onClick={clearFilters}>EFFACER</button>}
              <button aria-label="Appliquer les filtres" className="w-full bg-black py-3.5 text-[12px] font-semibold uppercase tracking-[0.25em] text-white" onClick={closeDrawer}>APPLIQUER</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function RelatedRow({ title, items, go, mt, onQuickBuy, hidePrice, feature }: { title: string; items: Product[]; go: (v: View, opts?: { restore?: boolean }) => void; mt?: string; onQuickBuy?: (p: Product) => void; hidePrice?: boolean; feature?: Product }) {
  if (items.length === 0) return null;
  const tile = (x: Product) => (
    <div key={x.id} className="cursor-pointer lg:w-[220px] lg:shrink-0" role="link" aria-label={`${x.name}, ${priceText(x)}`} tabIndex={0} onClick={() => go({ t: "product", id: x.id })} onKeyDown={(e) => { if (e.key === "Enter") go({ t: "product", id: x.id }); }}>
      {/* Recommendation tiles (Perfect Partner / Keep exploring) have NO
          Quick buy button and NO status — hermes.com never shows either on
          its recommendation tiles. The photo is the tile's own image only. */}
      <div className="relative aspect-[3/4] overflow-hidden"><ProductVisual p={x} hideStatus /><OfferBadge p={x} /></div>
      <p className="mt-2 px-2 text-xs leading-5">{x.name}</p>
      {x.colors[0] && <p className="sr-only">Color: {x.colors[0].name}</p>}
      {!hidePrice && <PriceLine p={x} className="mt-0.5 px-2 text-xs leading-5" />}
    </div>
  );
  return (
    <section className={`mx-auto ${mt ?? "mt-12 lg:mt-20"} max-w-5xl px-4 sm:px-6`}>
      {/* Heading as in the user's video: large italic serif, centred
          ("The Perfect Partner"). Tiles are LARGE on mobile — a 2-column
          grid of big photos, nearly full-width halves — and a 4-across
          horizontal row on desktop. With `feature` (the current product,
          hermes.com's "The Perfect Partner" mosaic) the first tile is
          LARGE — the product itself, spanning both rows of a 2×2 grid of
          the partner tiles beside it, image only, no name or price. */}
      <h2 className="font-serif-d text-center text-[30px] italic leading-snug">{title}</h2>
      {feature ? (
        <div className="mt-8 grid grid-cols-2 gap-[2px] lg:flex lg:gap-[2px]">
          <div className="col-span-2 cursor-pointer lg:w-[480px] lg:shrink-0" role="link" aria-label={`${feature.name}, ${priceText(feature)}`} tabIndex={0} onClick={() => go({ t: "product", id: feature.id })} onKeyDown={(e) => { if (e.key === "Enter") go({ t: "product", id: feature.id }); }}>
            <div className="relative aspect-[3/4] overflow-hidden lg:aspect-auto lg:h-full"><ProductVisual p={feature} /></div>
          </div>
          <div className="col-span-2 grid grid-cols-2 gap-[2px] lg:flex lg:flex-col lg:gap-[2px]">
            <div className="contents lg:flex lg:gap-[2px]">{items.slice(0, 2).map(tile)}</div>
            <div className="contents lg:flex lg:gap-[2px]">{items.slice(2, 4).map(tile)}</div>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-[2px] lg:flex lg:overflow-x-auto lg:pb-1">
          {items.map(tile)}
        </div>
      )}
    </section>
  );
}

// Real Hermes product video — the original hermes.com video for a
// product, downloaded and hosted on the store itself (user instruction
// 2026-11-09/10: use the original video wherever the original site has
// one). The HLS (.m3u8) hotlink was replaced 2026-11-10 because the stream
// never advanced in the browser (frozen poster, 0 pixel change over 7s of
// "playing"): the MP4 here is the same original Hermes clip, converted
// from the HLS stream and served from the store's own origin, so a plain
// <video> plays it natively in every browser — no hls.js, no cross-origin
// fetch. Muted, no autoplay, no seek bar: it only plays while `playing`
// is true, exactly like the original product-page video.
function ProductVideo({ src, poster, playing, muted = true, className }: { src: string; poster: string; playing: boolean; muted?: boolean; className?: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = muted;
    if (playing) video.play().catch(() => {});
    else video.pause();
  }, [playing, muted]);
  return <video ref={videoRef} src={src} muted={muted} loop playsInline preload="metadata" poster={poster} className={className} aria-label="Product video" />;
}

function ProductView({ products, id, go, addToCart, settings, user, from, lastViewedIds, onViewed, onBuyBarChange }: { products: Product[]; id: number; go: (v: View, opts?: { restore?: boolean }) => void; addToCart: (p: Product, c?: string, s?: string, q?: number) => void; settings: Settings; user: { name: string; email: string } | null; from: View | null; lastViewedIds: number[]; onViewed: (id: number) => void; onBuyBarChange: (visible: boolean) => void }) {
  const p = products.find((x) => x.id === id) ?? products[0];
  // The category this product was opened from (tracked in App when
  // navigating to a product). Back controls return to it; a deep link has
  // no origin, so it falls back to the product's own subcategory page.
  const backCat: { t: "category"; cat: string; sub?: string } = from && from.t === "category" ? from : { t: "category", cat: US_TO_FR_CAT[p.category] ?? p.category };
  const backView: View = from ?? backCat;
  const goBack = () => go(backView, { restore: true });
  // PDP title: the France original shows the plain product name — the
  // colour lives only in the COULEUR row, never appended to the title
  // (verified live 2026-12-13: "Manteau long", "Sac Plume mini",
  // "Barénia Eau de parfum"). Row names carry a ", <colour>" suffix for
  // tiles/search; strip it here when it matches the row's own colour.
  const pdpTitle = (() => {
    const c0 = p.colors[0];
    if (!c0) return p.name;
    for (const cn of [c0.pdpName, c0.name]) {
      if (cn && p.name.endsWith(`, ${cn}`)) return p.name.slice(0, -(cn.length + 2));
      if (cn && p.name.endsWith(` \u2014 ${cn}`)) return p.name.slice(0, -(cn.length + 3));
    }
    return p.name;
  })();
  // Breadcrumb middle crumb: the product's season collection when it has
  // one (the original's product breadcrumb is WOMEN / FALL-WINTER 2026
  // COLLECTION / <name>), otherwise its subcategory.
  const collName = p.line === "Fall-Winter 2026" ? "Collection Automne-Hiver 2026" : p.line === "Spring-Summer 2026" ? "Collection Printemps-Été 2026" : p.line === "Spring-Summer 2027" ? "Collection Printemps-Été 2027" : null;
  const crumbMid = collName ?? frFacetLabel(p.subcategory);
  // Finish options (e.g. the Kelly Pocket belt's Gold / Argenté buckle group)
  // ride in a detail line so no schema change is needed; the selected finish
  // is the product's metallicFinish.
  const [colorIdx, setColorIdx] = useState(0);
  const [thumb, setThumb] = useState(0);
  const [vidPlaying, setVidPlaying] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  // IMAGE GALLERY dialog zoom — the original's vertical slider. The zoom is
  // a continuous scale over the "fit-height" base (photo height = viewport
  // height): 1 = whole photo (height fills the viewport), 10 = extreme
  // close-up, default = the "cover" scale that fills the viewport width.
  // null = default (cover, recomputed from the photo's aspect). +/− move one
  // ×1.516 step; dragging the thumb sets it from the dot (log scale).
  const [zoom, setZoom] = useState<number | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dialogIdx, setDialogIdx] = useState(0);
  const [imgAspect, setImgAspect] = useState(0.75);
  const [vp, setVp] = useState({ w: typeof window !== "undefined" ? window.innerWidth : 1920, h: typeof window !== "undefined" ? window.innerHeight : 998 });
  const dragRef = useRef<{ x: number; y: number; pan: { x: number; y: number } } | null>(null);
  const sliderDragRef = useRef(false);
  const sliderHitRef = useRef<HTMLDivElement>(null);
  const [sizeDrawer, setSizeDrawer] = useState(false);
  // "SIZE GUIDE" drawer (hermes.com): a right-side drawer with the
  // measurement table — RTW (7-col), knitwear (5-col) and shoes (3-col:
  // Hermès Size | US/UK | Foot length, measured live 2026-11-12).
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [guideTab, setGuideTab] = useState<"chart" | "measure">("chart");
  const [guideUnit, setGuideUnit] = useState<"cm" | "in">("in");
  const isShoeSize = p.subcategory === "Shoes";
  // Ready-to-wear size chart (Hermes Size | US | Chest | Waist | Hip |
  // Back width | Sleeves length), transcribed LIVE from the original's
  // Size Guide drawer on the Blanc coat PDP (2026-11-11 23:21). Inches are
  // decimal values with a " suffix; cm reproduces the site's own separators
  // verbatim (commas in most rows, a period in one) — never derived.
  const RTW_CHART_IN: [string, string, string, string, string, string, string][] = [
    ["32", "0", "28.86\"", "22.23\"", "31.6\"", "13\"", "26\""],
    ["34", "2", "30.42\"", "23.79\"", "33.15\"", "13.65\"", "26.38\""],
    ["36", "4", "31.98\"", "25.35\"", "34.71\"", "13.84\"", "26.77\""],
    ["38", "6", "33.54\"", "26.91\"", "36.27\"", "14.04\"", "27\""],
    ["40", "8", "35.1\"", "28.47\"", "37.83\"", "14.43\"", "27.36\""],
    ["42", "10", "36.66\"", "30.03\"", "39.39\"", "14.82\"", "27.76\""],
    ["44", "12", "38.22\"", "31.59\"", "40.95\"", "15.21\"", "28.15\""],
    ["46", "14", "39.78\"", "33.15\"", "42.51\"", "15.6\"", "28.54\""],
    ["48", "16", "41.34\"", "34.71\"", "44.07\"", "15.99\"", "28.94\""],
    ["50", "18", "42.9\"", "36.27\"", "45.63\"", "16.38\"", "29.33\""],
    ["52", "20", "44.46\"", "37.83\"", "47.19\"", "16.77\"", "29.72\""],
  ];
  const RTW_CHART_CM: [string, string, string, string, string, string, string][] = [
    ["32", "0", "74 cm", "57 cm", "81 cm", "33 cm", "66,5 cm"],
    ["34", "2", "78 cm", "61 cm", "85 cm", "35 cm", "67,5 cm"],
    ["36", "4", "82 cm", "65 cm", "89 cm", "35.5 cm", "68,5 cm"],
    ["38", "6", "86 cm", "69 cm", "93 cm", "36 cm", "69 cm"],
    ["40", "8", "90 cm", "73 cm", "97 cm", "37 cm", "69,5 cm"],
    ["42", "10", "94 cm", "77 cm", "101 cm", "38 cm", "70,5 cm"],
    ["44", "12", "98 cm", "81 cm", "105 cm", "39 cm", "71,5 cm"],
    ["46", "14", "102 cm", "85 cm", "109 cm", "40 cm", "72,5 cm"],
    ["48", "16", "106 cm", "89 cm", "113 cm", "41 cm", "73,5 cm"],
    ["50", "18", "110 cm", "93 cm", "117 cm", "42 cm", "74,5 cm"],
    ["52", "20", "114 cm", "97 cm", "121 cm", "43 cm", "75,5 cm"],
  ];
  // Measurement-guide steps, verbatim from the original's Size Guide
  // drawer (including the site's "strech" spelling — do not correct it).
  const MEASURE_STEPS: [string, string][] = [
    ["Tour de poitrine", "Prenez la mesure au niveau de la pointe de la poitrine"],
    ["Tour de taille", "Prenez la mesure au niveau de la taille, à l'endroit le plus creux"],
    ["Tour de hanche", "Prenez la mesure au niveau des hanches, à l'endroit le plus large"],
    ["Largeur du dos", "Mesurez la largeur du dos d'épaule à épaule."],
    ["Longueur des manches", "Mesurez la longueur du bras de l'épaule au poignet, en suivant la courbe du coude."],
  ];
  // Knitwear (sweaters/cardigans) Size Guide — the original's chart for a
  // knit has only 5 columns (no Hip, no Back width) and 3 measurement
  // steps (no Hip, no Back width). The figures are the RTW chart's own
  // chest/waist/sleeve values (verified identical on the sweater's PDP,
  // 2026-11-12) — derived from the chart above, never retyped.
  const KNIT_CHART_IN = RTW_CHART_IN.map((r) => [r[0], r[1], r[2], r[3], r[6]] as [string, string, string, string, string]);
  const KNIT_CHART_CM = RTW_CHART_CM.map((r) => [r[0], r[1], r[2], r[3], r[6]] as [string, string, string, string, string]);
  const KNIT_MEASURE_STEPS = [MEASURE_STEPS[0], MEASURE_STEPS[1], MEASURE_STEPS[4]];
  const isKnit = p.subcategory === "Knitwear and twillaines";
  // SHOES Size Guide — transcribed LIVE from the original's Bouncing
  // sneaker PDP Size Guide drawer (2026-11-12): 3 columns (Hermès Size |
  // US or UK | Foot length), Hermès sizes 34–42 in half sizes. Foot length
  // uses a comma decimal in cm ("21,80 cm") and a period in inches; the
  // US view shows inches with TWO decimals ("8.58\"") while the UK view
  // rounds to ONE decimal ("8.6\"") — the same physical length, the
  // original's own display difference, preserved exactly. The location
  // selector offers US + UK here (the two measured conversions); the
  // original offers 17 locations, the other 15 are not yet measured.
  // Row: [Hermès, US, UK, foot cm, foot inches (US view, 2 dec), foot inches (UK view, 1 dec)]
  const SHOE_CHART: [string, string, string, string, string, string][] = [
    ["34", "4", "2", "21,80 cm", "8.58\"", "8.6\""],
    ["34,5", "4,5", "2,5", "22,14 cm", "8.66\"", "8.7\""],
    ["35", "5", "3", "22,47 cm", "8.78\"", "8.8\""],
    ["35,5", "5,5", "3,5", "22,80 cm", "8.9\"", "9\""],
    ["36", "6", "4", "23,13 cm", "9.02\"", "9.1\""],
    ["36,5", "6,5", "4,5", "23,47 cm", "9.15\"", "9.2\""],
    ["37", "7", "5", "23,8 cm", "9.27\"", "9.4\""],
    ["37,5", "7,5", "5,5", "24,13 cm", "9.39\"", "9.5\""],
    ["38", "8", "6", "24,47 cm", "9.51\"", "9.6\""],
    ["38,5", "8,5", "6,5", "24,80 cm", "9.64\"", "9.8\""],
    ["39", "9", "7", "25,13 cm", "9.76\"", "9.9\""],
    ["39,5", "9,5", "7,5", "25,47 cm", "9.88\"", "10\""],
    ["40", "10", "8", "25,80 cm", "10\"", "10.2\""],
    ["40,5", "10,5", "8,5", "26,13 cm", "10.13\"", "10.3\""],
    ["41", "11", "9", "26,46 cm", "10.25\"", "10.4\""],
    ["41,5", "11,5", "9,5", "26,80 cm", "10.37\"", "10.6\""],
    ["42", "12", "10", "27,13 cm", "10.49\"", "10.7\""],
  ];
  const SHOE_CHART_INTRO = "Pour trouver votre taille parfaite, saisissez votre taille habituelle et nous la convertirons pour vous.";
  const SHOE_MEASURE_HEADING = "À vos mètres rubans !";
  const SHOE_MEASURE_INTRO = "Utilisez un mètre-ruban et prenez vos mesures en suivant les instructions ci-dessous. Nous vous recommandons de garder le mètre-ruban souple et de choisir la taille supérieure si vous hésitez entre deux tailles.";
  const SHOE_MEASURE_STEPS: [string, string][] = [
    ["Placez la pointe de votre pied nu contre le mur.", ""],
    ["Placez votre pied sur une feuille de papier posée sur une surface plane et solide et tracez une ligne à la pointe de votre plus gros orteil à l'aide d'un crayon.", ""],
    ["Mesurez la longueur entre les deux lignes.", ""],
    ["Reportez-vous au tableau ci-dessous pour trouver la pointure correspondante.", ""],
  ];
  const SHOE_MEASURE_TIP = "Notre conseil : suivez les instructions, mesurez vos deux pieds et tenez compte de la longueur maximale pour choisir votre pointure.";
  // Shoe Size Guide location (US default, UK measured too). The RTW/knit
  // drawer keeps its US-only location select (unchanged).
  const [guideLoc, setGuideLoc] = useState<"US" | "UK">("US");
  // No pre-selected size: hermes.com never pre-selects one (the buy-box
  // button always reads "Select a size" on landing, on every colourway).
  // The old `p?.defaultSize` init made the Noir coat's button read
  // "Select a size 32" — the ref still shows the first size (…DA0232)
  // via displaySize below, so nothing is lost by starting empty.
  const [selSize, setSelSize] = useState("");
  const [sizeGone, setSizeGone] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState(user?.email ?? "");
  const [notifyOpen, setNotifyOpen] = useState(false);
  const [storeOpen, setStoreOpen] = useState(false);
  const [storeQuery, setStoreQuery] = useState("");
  const [storeFound, setStoreFound] = useState<number | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [notified, setNotified] = useState("");
  // Apple Pay is only offered on devices that support it. ApplePaySession
  // exists on iOS/macOS Safari; on Android Chrome it does not, and the
  // original hides the PAY button there — the user's phone screenshot
  // 2026-11-13 shows only ADD TO CART on the original (Android).
  const applePayAvailable = typeof window !== "undefined" && typeof (window as unknown as { ApplePaySession?: unknown }).ApplePaySession !== "undefined";
  const [accOpen, setAccOpen] = useState(-1);
  const stripRef = useRef<HTMLDivElement>(null);
  // Sticky desktop buy bar: shown once the buy panel has scrolled out of
  // view (IntersectionObserver on the buy box itself).
  const buyBoxRef = useRef<HTMLDivElement>(null);
  const [buyBoxInView, setBuyBoxInView] = useState(true);
  useEffect(() => {
    const el = buyBoxRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const ob = new IntersectionObserver((es) => setBuyBoxInView(!!es[0]?.isIntersecting), { threshold: 0 });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);
  // Report the desktop sticky bar's visibility up to the App so the chat
  // bubble can sit above it (hermes.com: the bubble clears the bar with
  // a gap; ours overlapped ADD TO CART, hiding the final "T"). Only the
  // desktop bar counts — it is lg-only; the mobile bubble already sits
  // 76px up on product pages. Cleanup resets it on unmount/product change.
  // hermes.com also hides the bar at the very bottom of the page (the
  // footer lockup) — it stays visible through the service strip and the
  // footer columns, then disappears once the lockup is in view.
  const [nearBottom, setNearBottom] = useState(false);
  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      setNearBottom(doc.scrollHeight - window.scrollY - window.innerHeight < 150);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);
  useEffect(() => {
    onBuyBarChange(!!p && isBuyableStatus(p.status) && !buyBoxInView && !nearBottom);
    return () => onBuyBarChange(false);
  }, [buyBoxInView, nearBottom, p?.status, onBuyBarChange]);
  // Mobile sticky bar: on the original's mobile PDP the sticky ADD TO CART
  // appears only once BOTH the buy box AND the in-content mobile buttons
  // (after the description) have scrolled out of view. Gating on the buy
  // box alone shows it while the in-content button is still on screen —
  // the "double cart" the user caught on his phone (2026-11-13).
  const mobileBuyRef = useRef<HTMLDivElement>(null);
  const [mobileBuyInView, setMobileBuyInView] = useState(true);
  useEffect(() => {
    const el = mobileBuyRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const ob = new IntersectionObserver((es) => setMobileBuyInView(!!es[0]?.isIntersecting), { threshold: 0 });
    ob.observe(el);
    return () => ob.disconnect();
  }, []);
  const notifyMut = useMutation({ mutationFn: () => api.requestNotify({ productId: p?.id ?? 0, productName: p?.name ?? "", email: notifyEmail }), onSuccess: () => setNotified("Merci — nous vous informerons lorsque ce produit sera disponible.") });
  // Last viewed: session-only, derived from the App-level id list (never
  // seeded from storage) — the section renders only once at least one
  // product was actually opened in this session (RelatedRow returns null
  // for an empty list). The current product is excluded.
  const lastViewed = lastViewedIds.filter((x) => x !== p.id).slice(0, 4).map((i) => products.find((x) => x.id === i)).filter((x): x is Product => !!x);
  useEffect(() => {
    if (!p) return;
    api.recordProductView({ productId: p.id }).catch(() => {});
    onViewed(p.id);
  }, [p?.id]);
  useEffect(() => {
    // A video view AUTOPLAYS (muted, loop) the moment it is selected;
    // leaving it stops it. The strip slides sideways so the selected view
    // lands in the FIRST position (snap-start panels + inline "start").
    const isVideoView = galleryForProduct(p, colorIdx)[thumb]?.video;
    setVidPlaying(!!isVideoView);
    stripRef.current?.querySelectorAll<HTMLElement>("[data-panel]")[thumb]?.scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
  }, [thumb]);
  useEffect(() => { if (!zoomOpen) return; const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setZoomOpen(false); }; document.addEventListener("keydown", onKey); return () => document.removeEventListener("keydown", onKey); }, [zoomOpen]);
  // Track the viewport while the gallery dialog is open (the dialog's zoom
  // math is viewport-relative).
  useEffect(() => { if (!zoomOpen) return; const onRs = () => setVp({ w: window.innerWidth, h: window.innerHeight }); onRs(); window.addEventListener("resize", onRs); return () => window.removeEventListener("resize", onRs); }, [zoomOpen]);
  useEffect(() => { if (!p) go({ t: "home" }); }, [p]);
  if (!p) return null;
  const color = p.colors[colorIdx] ?? p.colors[0];
  // Sibling colourways (Cashmere coat): hermes.com shows both colour
  // thumbs on each colour's page and tapping one navigates to that
  // colour's own product page. Siblings render first (Noir before Blanc
  // Naturel on the Blanc page, as on hermes.com); the own colour stays
  // selected.
  const colorwaySiblings = (p.colorwayRefs ?? []).map((ref) => products.find((x) => x.refCode === ref)).filter((x): x is Product => !!x && x.id !== p.id);
  // Colour photo thumbnails (hermes.com, measured 2026-11-11): one 53x70
  // photo per colourway — the colourway's own tile photo — selected
  // underlined, in refCode order (the original's Blanc page lists Noir
  // first, Blanc second). Only when a distinct photo exists per colourway
  // (colourway siblings + own tile, or a single colour); several colours
  // on one row keep the solid hex squares (no per-colour photo exists).
  const colorThumbs: { key: string; src: string; name: string; selected: boolean; onClick: () => void }[] | null = (() => {
    if (!color) return null;
    if (colorwaySiblings.length > 0) {
      const rows = [...colorwaySiblings, p].sort((a, b) => (a.refCode ?? "").localeCompare(b.refCode ?? ""));
      return rows.map((row) => {
        const isOwn = row.id === p.id;
        const cn = row.colors[0];
        return { key: `ct-${row.id}`, src: productImageFor(row), name: isOwn ? (color.pdpName ?? color.name) : (cn?.pdpName ?? cn?.name ?? ""), selected: isOwn, onClick: () => { if (!isOwn) go({ t: "product", id: row.id }); } };
      });
    }
    if (p.colors.length === 1) {
      return [{ key: "ct-own", src: productImageFor(p), name: color.pdpName ?? color.name, selected: true, onClick: () => {} }];
    }
    return null;
  })();
  const isShoe = p.subcategory === "Shoes" || /sneaker|boot|loafer/i.test(p.name);
  const isRTW = ["Coats and jackets", "Dresses and skirts", "Knitwear and twillaines", "Pants and shorts", "Ready-to-Wear", "T-shirts and sweatshirts", "Tops and shirts"].includes(p.subcategory) || (p.category === "equestrian" && /jacket/i.test(p.name));
  const hasCustomSizes = (p.sizeOptions?.length ?? 0) > 0;
  const needsSize = isShoe || isRTW || hasCustomSizes;
  const sizeList: { label: string; available: boolean }[] = hasCustomSizes ? p.sizeOptions : isShoe ? ["40", "41", "42", "43", "44", "45"].map((label) => ({ label, available: true })) : ["XS", "S", "M", "L", "XL"].map((label) => ({ label, available: true }));
  const canAdd = isBuyableStatus(p.status) && !sizeGone && (!needsSize || selSize !== "");
  // Shown reference (hermes.com): the base ref + the selected size,
  // defaulting to the FIRST size when none is chosen yet (Blanc coat:
  // H6H0113DAA3 + 36 = H6H0113DAA336). Products with no size row keep
  // the bare ref. NOTE for the data pass: the coat's first size in
  // sizeOptions must be the one the original shows on landing (34) —
  // with sizes stored [32,34,36,38,40,42] this computes ...DAA332.
  const displaySize = selSize || sizeList[0]?.label || "";
  // Shoe refs on hermes.com use a SPACE where the refCode has "v" and the
  // size as tenths (38.5 -> 385): "H261015Zv90" + size 38.5 displays as
  // "H261015Z 90385" (verified live 2026-11-13). Only for refs containing
  // "v"; other shoes keep the plain refCode + size form. The space-for-"v"
  // rule is general, not shoes-only: the original's PDPs show "H061144S 05"
  // (Turf Twilly) and "H123405B 00XS" (Contour bracelet) — the "v" in a
  // refCode is the URL form of a space in the reference (verified live
  // 2026-11-15), so both display branches below space it out.
  const displayRef = p.refCode && needsSize && displaySize
    ? (isShoe && p.refCode.includes("v") && !Number.isNaN(parseFloat(displaySize))
        ? `${p.refCode.replace("v", " ")}${Math.round(parseFloat(displaySize) * 10)}`
        : `${p.refCode.replace("v", " ")}${displaySize}`)
    : p.refCode.replace("v", " ");
  // Belt kits show two references on the original ("Références des
  // produits : H012320UD26 | H065538CABB065"); every other product shows
  // one ("Référence du produit : …").
  const compRefs = (p.refCode ?? "").match(/^U_BELT_\d+(?:_HOMME)?p(H[0-9A-Za-z]+)p(H[0-9A-Za-z]+)$/) ?? (p.refCode ?? "").match(/^SANGLEp(H[0-9A-Za-z]+)p(H[0-9A-Za-z]+)$/);
  // Gallery views — EVERY view is a DISTINCT photo whose content matches
  // its label (Detail = extreme close-up, Worn = model wearing it, Above =
  // top-down, Back = rear, Side = profile), shot for that view in
  // galleryImages.ts. The old build reused the product's single tile photo
  // for every view with CSS rotate/scale transforms — that was the user's
  // exact complaint ("2nd and 3rd photos are in the wrong style or just
  // repeat the first"). Colour switch reloads the WHOLE gallery with the
  // selected colourway's own photos and backgrounds, thumbnails included.
  type GalView = { label: string; src: string; video?: boolean; videoSrc?: string };
  // Hi-res PDP photos: the strip, thumbnails, dialog and video poster all
  // use the original's 1536x2048 dialog form (hiResHermes) — the 300x400
  // strip file upscaled 2x+ is exactly the blur the user reported.
  const views: GalView[] = galleryForProduct(p, colorIdx).map((v) => ({ ...v, src: hiResHermes(v.src) }));
  const curView = views[thumb] ?? views[0];
  // IMAGE GALLERY dialog — the original's dialog holds the STILL views only
  // (the video view is excluded: 7 stills for the coat, not 8).
  const dialogViews = views.filter((v) => !v.video);
  const dialogView = dialogViews[dialogIdx] ?? dialogViews[0];
  // Cover scale for the dialog photo (fills the viewport width), relative to
  // the fit-height base; clamped to the zoom range [1, 10].
  const coverScale = Math.min(10, Math.max(1, vp.w / (imgAspect * vp.h)));
  const zoomScale = zoom ?? coverScale;
  const renderedH = vp.h * zoomScale;
  const renderedW = imgAspect * renderedH;
  const maxPanX = Math.max(0, (renderedW - vp.w) / 2);
  const maxPanY = Math.max(0, (renderedH - vp.h) / 2);
  const clampPan = (x: number, y: number) => ({ x: Math.max(-maxPanX, Math.min(maxPanX, x)), y: Math.max(-maxPanY, Math.min(maxPanY, y)) });
  // Re-clamp the pan whenever the rendered size changes (e.g. zooming out
  // shrinks how far the photo can be panned).
  useEffect(() => { setPan((prev) => { const c = clampPan(prev.x, prev.y); return c.x === prev.x && c.y === prev.y ? prev : c; }); }, [renderedW, renderedH]);
  // Zoom slider dot: the panel's thumb travels 40–290px from the panel top
  // (250px); the dot is log-linear in the scale (min 1 at the bottom,
  // max 10 at the top) — this reproduces the original's measured dot
  // positions (default 522, min 624, max 374 at 1919x998).
  const zoomFrac = Math.log(10 / zoomScale) / Math.log(10);
  const dotTop = 40 + zoomFrac * 250;
  const zoomStepFactor = 1.516;
  const zoomInStep = () => { setZoom((z) => Math.max(1, Math.min(10, (z ?? coverScale) * zoomStepFactor))); };
  const zoomOutStep = () => { setZoom((z) => Math.max(1, Math.min(10, (z ?? coverScale) / zoomStepFactor))); };
  const setZoomFromClientY = (clientY: number) => {
    const el = sliderHitRef.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const f = Math.max(0, Math.min(1, (clientY - r.top) / r.height));
    setZoom(Math.max(1, Math.min(10, Math.pow(10, 1 - f))));
  };
  // Colour switch reloads the WHOLE gallery: the new colourway's own view
  // photos replace every panel and thumbnail, the gallery returns to its
  // first view and any playing video stops.
  const galleryKey = views.map((v) => v.src).join("|");
  useEffect(() => { setThumb(0); setVidPlaying(false); stripRef.current?.scrollTo({ left: 0 }); }, [galleryKey]);
  const descLines = p.detailLines.filter((l) => !l.startsWith("Finish options:") && !/\+\d+ more/.test(l) && !l.startsWith("Also available as") && !l.includes("ceintures à composer"));
  const editorial = p.story && !p.story.startsWith("The story behind") ? p.story.replace(/^Les secrets d’un objet — /, "") : "";
  const partnerPool = products.filter((x) => x.id !== p.id);
  // Per-product overrides (Cashmere coat): the exact "The Perfect Partner"
  // / "Keep exploring" rows from hermes.com; every other product keeps the
  // derived lists below.
  const partners = p.partnerIds ? p.partnerIds.map((id) => products.find((x) => x.id === id)).filter((x): x is Product => !!x) : [...partnerPool.filter((x) => x.name === p.name), ...partnerPool.filter((x) => x.name !== p.name && x.theme !== "" && x.theme === p.theme), ...partnerPool.filter((x) => x.name !== p.name && x.category === p.category && x.subcategory === p.subcategory)].filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i).slice(0, 4);
  const partnerIds = new Set(partners.map((x) => x.id));
  const explore = p.exploreIds ? p.exploreIds.map((id) => products.find((x) => x.id === id)).filter((x): x is Product => !!x) : partnerPool.filter((x) => x.category === p.category && !partnerIds.has(x.id)).filter((x, i, a) => a.findIndex((y) => y.name.toLowerCase() === x.name.toLowerCase()) === i).slice(0, 4);
  const thumbBtn = (v: GalView, i: number) => (
    <button key={v.label + i} aria-label={`Gallery thumbnail ${v.label}${v.video ? " (video)" : ""}`} aria-current={thumb === i} className="relative h-12 w-10 shrink-0 bg-white ring-1 ring-black/15" onClick={() => setThumb(i)}>
      <span className="absolute inset-0 overflow-hidden">
        <img src={v.src} alt="" aria-hidden="true" className="h-full w-full object-cover" />
        {v.video && <span className="absolute inset-0 flex items-center justify-center bg-black/25 text-[10px] text-white" aria-hidden="true">▶</span>}
      </span>
      {thumb === i && <span className="absolute inset-x-0 -bottom-[5px] h-[2px] bg-black" aria-hidden="true" />}
    </button>
  );
  // Rich lines: a per-product override body is an array of lines —
  // "## " = subheading, "• " = bullet, anything else a paragraph. Used
  // by the Cashmere coat's verbatim accordion bodies and by the
  // description bullets ("• " lines in detailLines).
  const renderRichLines = (lines: string[]) => {
    const out: React.ReactNode[] = [];
    let bullets: string[] = [];
    const flush = () => {
      if (bullets.length === 0) return;
      out.push(<ul key={`ul-${out.length}`} className="list-disc space-y-1 pl-5">{bullets.map((b) => <li key={b}>{b}</li>)}</ul>);
      bullets = [];
    };
    lines.forEach((l, i) => {
      if (l.startsWith("## ")) { flush(); out.push(<p key={`${i}-${l}`} className="pt-1.5 font-semibold text-black first:pt-0">{l.slice(3)}</p>); }
      else if (l.startsWith("• ")) { bullets.push(l.slice(2)); }
      else { flush(); out.push(<p key={`${i}-${l}`}>{l}</p>); }
    });
    flush();
    return <>{out}</>;
  };
  const accBodies: Record<string, string[]> = p.accordionBodies ?? {};
  // Belt kits (ceintures à composer) and parfums get their own accordion
  // sets on hermes.com (live reads, 2026-11-23): a belt kit shows PLUS
  // D'INFORMATIONS, a parfum with a verbatim body shows INGRÉDIENTS /
  // GESTUELLE instead of ENTRETIEN.
  const isBeltKitRow = /^(U_BELT|SANGLE)/.test(p.refCode ?? "");
  const isParfumRow = p.category === "fragrances";
  const BELT_KIT_NOTE = "Cet article fait partie de nos ceintures à composer. Nos boucles ne peuvent être vendues seules. Les bandes de cuir peuvent être achetées séparément afin d’être assorties à votre boucle selon vos envies.";
  const plusBody: string[] | null = isBeltKitRow ? [BELT_KIT_NOTE] : (accBodies["PLUS D'INFORMATIONS"] ?? null);
  const GIFT_PARAS = ["Toutes les commandes sont livrées dans une boîte orange enveloppée d’un ruban Bolduc, à l’exception des produits de parfumerie, maquillage et beauté, des produits calendaires, des livres, des objets Hermès Editeur, des objets volumineux et de certains articles d’équitation. Les objets Hermès Editeur sont livrés dans un coffret incluant un livre et un certificat d’authenticité.", "Au moment du paiement, vous pouvez inclure, si vous le désirez, une carte accompagnée d’un message personnel et masquer le prix de l’objet.", "Un client peut échanger un cadeau. Pour plus de détails, veuillez contacter le Service Clients."];
  const accItems: { title: string; content: React.ReactNode }[] = [
    // PLUS D'INFORMATIONS — belt kits only (the kit sentence lives in the
    // data as a detailLine bullet on those rows; it moves here), or a row
    // with a verbatim override body. Every other product shows no such
    // accordion (the Mallette PDP has none).
    ...(plusBody ? [{ title: "PLUS D'INFORMATIONS", content: (<div className="space-y-1.5">{renderRichLines(plusBody)}</div>) }] : []),
    // INGRÉDIENTS / GESTUELLE D'APPLICATION — parfums with a verbatim
    // override body only (row 34 Musc Pallida tonight); other parfums keep
    // the generic set below.
    ...(isParfumRow && accBodies["INGRÉDIENTS"] ? [{ title: "INGRÉDIENTS", content: (<div className="space-y-1.5">{renderRichLines(accBodies["INGRÉDIENTS"])}</div>) }] : []),
    ...(isParfumRow && accBodies["GESTUELLE D'APPLICATION"] ? [{ title: "GESTUELLE D'APPLICATION", content: (<div className="space-y-1.5">{renderRichLines(accBodies["GESTUELLE D'APPLICATION"])}</div>) }] : []),
    // ENTRETIEN — every product except a parfum that already shows its
    // ingredient / application accordions. The body is the original's
    // leather-care sentence (link to the maintenance page); rows with a
    // verbatim override body use it via the .map below.
    ...(!(isParfumRow && (accBodies["INGRÉDIENTS"] || accBodies["GESTUELLE D'APPLICATION"])) ? [{ title: "ENTRETIEN", content: (<>Veuillez lire avec attention les <button className="underline underline-offset-4" onClick={() => go({ t: "page", page: "maintenance" })}>conseils d’entretien suivants</button>. Ils vous aideront à préserver votre cuir Hermès durablement.</>) }] : []),
    { title: "LIVRAISON ET RETOURS", content: (
      <>
        <p className="font-semibold text-black">Livraison</p>
        {(settings.deliveryText ? settings.deliveryText.split("\n\n") : ["Livraison en France du lundi au samedi offerte pour toutes les commandes (exception faite de CHRONOPOST - Precise)", "À l'exception de certains objets, les achats sont livrés dans une boîte orange enveloppée d'un ruban Bolduc", "Consultez les questions fréquentes sur les livraisons pour plus d'informations sur les méthodes d'expédition, frais connexes et heures de livraison", "Votre facture sera envoyée par e-mail"]).map((t, i) => <p key={i} className="mt-1">{t}</p>)}
        <p className="mt-4 font-semibold text-black">Moyens de paiement</p>
        {(settings.paymentMethods ? settings.paymentMethods.split("\n\n") : ["Par carte: Visa®, MasterCard®, Maestro®, American Express® et JCB®.", "Paiement carte authentifié et sécurisé avec 3D Secure: Verified by Visa®, MasterCard® SecureCode, American Express SafeKey®", "Par PayPal® et Apple Pay®"]).map((t, i) => <p key={i} className="mt-1">{t}</p>)}
        <p className="mt-4 font-semibold text-black">Retours et échanges</p>
        {(settings.returnsText ? settings.returnsText.split("\n\n") : ["Faciles et sans frais, dans un délai de 30 jours", "Consultez les questions fréquentes pour connaître les instructions et conditions de retour", ...GIFT_PARAS]).map((t, i) => <p key={i} className="mt-1">{t}</p>)}
      </>
    ) },
    { title: "OFFRIR UN CADEAU", content: (<>{GIFT_PARAS.map((t, i) => <p key={i} className={i ? "mt-1" : undefined}>{t}</p>)}</>) },
    // USER GUIDE (Arceau id 53) is NOT rendered yet: the full user guide
    // (a long manual with ~40 sections) has not been extracted from
    // hermes.com, and it only appears on this one product.
  ].map((it) => {
    const body = accBodies[it.title];
    return body ? { title: it.title, content: <div className="space-y-1.5">{renderRichLines(body)}</div> } : it;
  });
  // Buy actions (Personalize / Apple Pay + Add to cart / in-store /
  // Notify me) — shared by the desktop buy box and the mobile row
  // after the description, so each device matches the original's
  // own order (mobile: description first, then the buttons).
  const buyActions = (<>
    {isConfigProduct(p) ? (
            <div className="mt-4">
              <button aria-label="Personnaliser" className="font-mono-d flex h-12 w-full items-center justify-center gap-2 bg-black text-xs font-medium uppercase tracking-normal text-white" onClick={() => setConfigOpen((v) => !v)}>Personnaliser</button>
              {configOpen && <p className="mt-4 border border-black/20 p-3 text-sm">La personnalisation de cet article n’est pas encore disponible dans cette boutique.{settings.phone ? (<> Veuillez appeler le <a className="underline" href={`tel:${settings.phone}`}>{settings.phone}</a> pour obtenir de l’aide.</>) : null}</p>}
            </div>
          ) : isBuyableStatus(p.status) ? (
            <div className="mt-4">
              <div className="flex">
                {p.applePay && <button aria-label="Payer avec Apple Pay" className={`font-mono-d flex h-12 flex-1 items-center justify-center gap-1.5 border border-black text-xs font-medium uppercase text-black${applePayAvailable ? "" : " max-lg:hidden"}`} onClick={() => { if (!canAdd) { setSizeDrawer(true); return; } addToCart(p, color?.pdpName ?? color?.name, needsSize ? selSize : p.modelSize); }}><svg width="15" height="15" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" /></svg><span className="text-[15px] font-medium normal-case tracking-normal">Pay</span></button>}
                <button aria-label="Ajouter au panier" className="font-mono-d flex h-12 flex-1 items-center justify-center gap-2 bg-black text-xs font-medium uppercase tracking-normal text-white" onClick={() => { if (!canAdd) { setSizeDrawer(true); return; } addToCart(p, color?.pdpName ?? color?.name, needsSize ? selSize : p.modelSize); }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>Ajouter au panier</button>
              </div>
            </div>
          ) : p.status === "in_store_only" ? (
            <p className="mt-4 border border-black/20 p-3 text-sm">Cet article est disponible uniquement en boutique. Veuillez vous rendre dans une boutique{settings.phone ? (<> ou appeler le <a className="underline" href={`tel:${settings.phone}`}>{settings.phone}</a></>) : null}.</p>
          ) : (
            <div className="mt-4">
              <p className="text-sm">Nous vous informerons lorsque ce produit sera disponible</p>
              {notified ? <p className="mt-3 text-sm font-medium" role="status">{notified}</p> : notifyOpen ? (
                <div className="mt-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.2em]">Me notifier</p>
                  <p className="mt-1 text-sm">{p.name}</p>
                  {isParfumRow && selSize && <p className="text-xs text-neutral-500">Contenance : {selSize}</p>}
                  <p className="text-xs text-neutral-500">Réf: {p.refCode}</p>
                  <p className="text-xs text-neutral-500">{fmt(p.price)}</p>
                  <p className="mt-2 text-xs text-neutral-500">* Informations requises</p>
                  <label htmlFor="notify-email" className="mt-3 block text-sm">E-mail *</label>
                  <input id="notify-email" aria-label="E-mail pour être notifié" type="email" maxLength={254} className="mt-1 w-full border border-black/30 px-3 py-3 text-sm" placeholder="Format attendu : nomprenom@domaine.com" value={notifyEmail} onChange={(e) => setNotifyEmail(e.target.value)} />
                  <p className="mt-2 text-xs leading-5 text-neutral-600">En cliquant sur « Continuer », j’accepte les Conditions générales d'utilisation et consens au traitement de mes données, en accord avec la Politique de confidentialité d’Hermès</p>
                  <div className="mt-3 flex gap-2">
                    <button aria-label="Continuer la notification" className="flex flex-1 items-center justify-center gap-2 border border-black bg-black px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-white" onClick={() => { if (isValidEmail(notifyEmail)) notifyMut.mutate(); }}>Continuer</button>
                    <button aria-label="Fermer" className="border border-black bg-white px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-black" onClick={() => setNotifyOpen(false)}>Fermer</button>
                  </div>
                </div>
              ) : (
                <button aria-label="Me notifier" className="mt-3 flex w-full items-center justify-center gap-2 border border-black bg-white py-3.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-black" onClick={() => setNotifyOpen(true)}>Me notifier</button>
              )}
            </div>
          )}
          {isParfumRow && (
            <button aria-label="Trouver en magasin" className="mt-3 flex w-full items-center justify-center gap-2 border border-black bg-white py-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-black" onClick={() => setStoreOpen(true)}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
              Trouver en magasin
            </button>
          )}
  </>);

  return (
    <div className="pb-24 lg:pb-24">
      {/* Gallery starts exactly at the header's bottom edge (main already
          pads by the measured full header height) — no extra top margin,
          as on hermes.com. */}
      <div className="relative">
        {/* Gallery — a wide horizontal strip of large panels, nearly
            full-bleed, with the thumbnail strip at its BOTTOM-LEFT corner
            (selected thumbnail underlined). Clicking a photo opens the
            full-screen IMAGE GALLERY dialog. A video view never autoplays:
            selecting it starts it, with only the small white square
            play/pause toggle. There is NO quantity selector on a product
            page — quantity is changed in the cart only. */}
        <div className="relative">
          {/* Back button: hermes.com shows it top-left of the gallery only
              when the PDP was reached by navigating from a listing — not
              on a direct load (verified live 2026-12-13 at 1920px: arrow
              from listing, none on direct load). */}
          {from && <button aria-label="Back" className="absolute left-3 top-3 z-20 flex h-9 w-9 items-center justify-center bg-white text-black shadow" onClick={goBack}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 12H4m0 0 6-6M4 12l6 6" /></svg>
          </button>}
          {views.length > 1 && (
            <span className="absolute right-3 top-3 z-20 bg-white/90 px-2 py-1 text-[11px] font-medium tracking-wide text-black shadow">{thumb + 1} sur {views.length}</span>
          )}
          <div ref={stripRef} className="no-scrollbar flex snap-x snap-mandatory gap-[1px] overflow-x-auto" role="group" aria-label="Product gallery">
            {views.map((v, i) => (
              <div key={v.label + i} data-panel data-viewsrc={v.src} className={`relative aspect-[3/4] w-full shrink-0 snap-start overflow-hidden bg-[#efe9df] sm:w-[48%] lg:w-[34.8%] ${thumb === i ? "ring-1 ring-black/50" : ""}`}>
                {v.video ? (
                  <button aria-label={`View ${v.label} video`} className="relative block h-full w-full" onClick={() => { if (thumb !== i) setThumb(i); }}>
                    {v.videoSrc ? (
                      <ProductVideo src={v.videoSrc} poster={v.src} playing={vidPlaying && thumb === i && !zoomOpen} className="h-full w-full object-cover" />
                    ) : (
                      <img src={v.src} alt={`${p.name} — video`} className={`h-full w-full object-cover ${vidPlaying && thumb === i ? "dress-walk" : ""}`} />
                    )}
                  </button>
                ) : (
                  <button aria-label={`View ${v.label} — open image gallery`} className="block h-full w-full cursor-zoom-in" onClick={() => { setThumb(i); setDialogIdx(Math.max(0, dialogViews.findIndex((d) => d.src === v.src))); setZoom(null); setPan({ x: 0, y: 0 }); setZoomOpen(true); }}>
                    <img src={v.src} alt={`${p.name} — ${v.label} view`} className="h-full w-full object-cover" />
                  </button>
                )}
              </div>
            ))}
          </div>
          {/* Video pause/play: a small white button at the BOTTOM EDGE of
              the gallery (two bars = pause), shown only while the selected
              view is the video view. The video autoplays when selected. */}
          {curView?.video && (
            <button aria-label={vidPlaying ? "Pause video" : "Play video"} aria-pressed={vidPlaying} className="absolute bottom-3 right-3 z-20 flex h-9 w-9 items-center justify-center bg-white text-black shadow" onClick={() => setVidPlaying((v) => !v)}>
              {vidPlaying ? (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" /><rect x="14" y="4" width="5" height="16" /></svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5-13-7.5Z" /></svg>
              )}
            </button>
          )}
          <div className="absolute bottom-3 left-3 z-20 hidden gap-1.5 lg:flex" role="group" aria-label="Gallery thumbnails">
            {views.map((v, i) => thumbBtn(v, i))}
          </div>
        </div>
        {/* Mobile gallery dots — hermes.com mobile PDP shows dots below
            the photo (no thumbnails); desktop keeps the bottom-left
            thumbnails above. Tapping a dot scrolls the strip (the [thumb]
            effect scrolls the selected panel into view). */}
        {views.length > 1 && (
          <div className="mt-3 flex justify-center gap-1.5 lg:hidden" role="tablist" aria-label="Product gallery pages">
            {views.map((v, i) => (
              <button key={`dot-${i}`} aria-label={`Aller à l'image ${i + 1} sur ${views.length}`} aria-current={thumb === i} onClick={() => setThumb(i)} className={`h-[5px] w-[5px] rounded-full ${thumb === i ? "bg-black" : "bg-black/25"}`} />
            ))}
          </div>
        )}
        {/* Buy box — a panel floating over the BOTTOM-RIGHT of the
            gallery on desktop; below the gallery on mobile, as in the
            user's phone videos of hermes.com. */}
        <div ref={buyBoxRef} className="relative z-10 border border-black/10 bg-[#fffcf7] px-[15px] pb-6 pt-4 lg:absolute lg:bottom-6 lg:right-6 lg:w-[380px] lg:p-[15px]">
          <h1 className="text-base leading-6">{pdpTitle}</h1>
          {/* Price under the name — MOBILE ONLY (lg:hidden). The original's
              mobile PDP shows the price directly under the title
              (user's phone screenshot 2026-11-13); its desktop PDP puts
              the price right-aligned just above the buttons instead
              (measured on hermes.com 2026-11-13). */}
          <PriceLine p={p} className="mt-2 text-sm leading-[22px] lg:hidden" /><div className="lg:hidden"><OfferNote p={p} /></div>
          {p.colors.length > 0 && color && (
            <>
              <div className="mt-4 flex items-baseline justify-between">
                <p className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">Couleur</p>
                <p className="text-sm">{color.pdpName ?? color.name}</p>
              </div>
              {isBuyableStatus(p.status) ? (
                colorThumbs ? (
                  <div className="mt-2 flex flex-wrap items-start gap-[3px]">
                    {colorThumbs.map((t) => (
                      <span key={t.key} className="relative mb-[3px]">
                        <button aria-label={`Colour ${t.name}`} onClick={t.onClick} className="block h-[70px] w-[53px] overflow-hidden bg-[#efe9df]">
                          <img src={t.src} alt="" className="h-full w-full object-cover" />
                        </button>
                        {t.selected && <span className="absolute inset-x-0 -bottom-[3px] h-[2px] bg-black" aria-hidden="true" />}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-center gap-x-[2px] gap-y-2">
                    {colorwaySiblings.map((sib) => {
                      const sc = sib.colors[0];
                      if (!sc) return null;
                      return (
                        <button key={`sib-${sib.id}`} aria-label={`Colour ${sc.pdpName ?? sc.name}`} onClick={() => go({ t: "product", id: sib.id })}
                          className="relative h-9 w-9 border-2 border-black/20 lg:h-[59px] lg:w-[59px]" style={{ background: sc.hex || "#cccccc" }} />
                      );
                    })}
                    {p.colors.map((c, i) => (
                      <button key={c.name} aria-label={`Colour ${c.pdpName ?? c.name}${c.available && isBuyableStatus(p.status) ? "" : " (unavailable)"}`} disabled={!c.available || !isBuyableStatus(p.status)} onClick={() => { setColorIdx(i); setThumb(0); setVidPlaying(false); }}
                        className={`relative h-9 w-9 border-2 lg:h-[59px] lg:w-[59px] ${i === colorIdx ? "border-black" : "border-black/20"} ${!c.available || !isBuyableStatus(p.status) ? "opacity-40" : ""}`} style={{ background: c.hex || "#cccccc" }}>
                        {(!c.available || !isBuyableStatus(p.status)) && <span className="absolute inset-0 flex items-center justify-center text-white">✕</span>}
                      </button>
                    ))}
                  </div>
                )
              ) : (
                <div className="mt-2 flex flex-wrap items-start gap-[3px]">
                  {colorThumbs ? (
                    <span className="relative mb-[3px]">
                      <button disabled aria-label={`Colour ${color.name} (unavailable)`} className="relative block h-[70px] w-[53px] overflow-hidden bg-[#efe9df] opacity-40">
                        <img src={colorThumbs.find((t) => t.selected)?.src ?? colorThumbs[0].src} alt="" className="h-full w-full object-cover" />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/30 text-lg text-white">✕</span>
                      </button>
                    </span>
                  ) : (
                    <button disabled aria-label={`Colour ${color.name} (unavailable)`} className="relative h-9 w-9 border-2 border-black/20 opacity-40 lg:h-[59px] lg:w-[59px]" style={{ background: color.hex || "#cccccc" }}><span className="absolute inset-0 flex items-center justify-center text-white">✕</span></button>
                  )}
                </div>
              )}
            </>
          )}
          {isBuyableStatus(p.status) && needsSize && (
            <div className="mt-4">
              <p className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">Taille</p>
              <button aria-label="Choisir une taille" className="mt-1 flex min-h-[46px] w-full items-center justify-between border-b border-black/20 py-3 text-sm" onClick={() => setSizeDrawer(true)}>
                {selSize ? <span>{selSize}</span> : <span className="text-neutral-500">Choisir une taille</span>}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
              </button>
              {p.category !== "jewelry" && p.category !== "fashion-jewelry" && (<div className="mt-2 flex justify-end">
                <button aria-label="Guide des tailles" className="flex items-center gap-1.5 text-xs underline underline-offset-2" onClick={() => setSizeGuideOpen(true)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2" y="9" width="20" height="7" rx="1" /><path d="M6.5 9v3.5M11 9v3.5M15.5 9v3.5M20 9v3.5" /></svg>
                  Guide des tailles
                </button>
              </div>)}
              {sizeGone && <p className="mt-1.5 text-xs font-medium text-red-700" role="status">La taille souhaitée n'est plus disponible</p>}
              {/* Shipping-delay line: the France original shows it ONLY
                  once a size is chosen, grey and right-aligned below
                  "Guide des tailles", above the price (verified live
                  2026-12-13 on manteau-long-H6H0146DA02; absent entirely
                  on bag/parfum PDPs, which have no size row). */}
              {isRTW && selSize && <p className="mt-3 text-right text-xs leading-[18px] text-[#696969]">Cet article aura un délai d'expédition de 3-5 jours ouvrés.</p>}
            </div>
          )}
          {/* Price — DESKTOP ONLY (hidden lg:block), right-aligned just
              above the buttons, as on the original's desktop PDP
              (measured on hermes.com 2026-11-13: $13,500 sits on its own
              line above [Apple Pay | ADD TO CART], NOT under the name). */}
          <PriceLine p={p} className="mt-4 hidden text-right text-sm leading-[22px] lg:block" /><div className="hidden text-right lg:block"><OfferNote p={p} /></div>
          <div className="hidden lg:block">{buyActions}</div>
        </div>
      </div>

      {/* Below the gallery — description LEFT (always open), accordions
          RIGHT: exactly PRODUCT DETAILS / CARE / DELIVERY & RETURNS /
          GIFTING (the user's 8 Nov 2026 phone video restored PRODUCT
          DETAILS), all closed by default, only one open at a time. */}
      <div className="mx-auto mt-0 grid max-w-5xl gap-6 px-4 sm:px-6 lg:mt-12 lg:grid-cols-2">
        <section className="bg-[#fffcf7] p-5">
          <h3 className="text-xs font-semibold uppercase tracking-[0.2em]">Description produit</h3>
          <p className="mt-2.5 text-xs leading-5 text-black">{p.description}</p>
          {descLines.length > 0 && (
            <div className="mt-2.5 space-y-2.5 text-xs leading-5 text-black">
              {descLines.map((l) => <p key={l}>{l.replace(/^• /, "")}</p>)}
            </div>
          )}
          {p.madeIn && <p className="mt-2.5 text-xs leading-5 text-black">Fabriqué en {p.madeIn}</p>}
          {compRefs ? <p className="mt-4 text-xs text-[#696969]">Références des produits : {compRefs[1]} | {compRefs[2]}</p> : displayRef ? <p className="mt-4 text-xs text-[#696969]">Référence du produit : {displayRef}</p> : null}
          <p className="mt-4 text-xs text-[#696969]">Une question ? <button aria-label="Contactez notre Service Clients" className="underline underline-offset-4" onClick={() => go({ t: "page", page: "contact" })}>Contactez notre Service Clients</button></p>
        </section>
        {/* Mobile buy actions — on the original's mobile PDP the
            buttons sit AFTER the description (desktop keeps them in the
            buy box above). */}
        <div ref={mobileBuyRef} className="lg:hidden">{buyActions}</div>
        <div className="mb-[15px] bg-[#fffcf7e6] px-4 py-2">
          {accItems.map((it, i) => (
            <div key={it.title} className="border-t border-[#f6f1eb] last:border-b">
              <button aria-label={`${it.title} section`} aria-expanded={accOpen === i} className="font-mono-d flex w-full items-center justify-between pb-[5px] pt-[23px] text-left text-xs uppercase tracking-normal" onClick={() => setAccOpen(accOpen === i ? -1 : i)}>
                {it.title}
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className={accOpen === i ? "rotate-180 transition-transform" : "transition-transform"}><path d="m5 9 7 7 7-7" /></svg>
              </button>
              {accOpen === i && <div className="pb-6 text-xs leading-5 text-black">{it.content}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* "The story behind" — on hermes.com the product story is its own
          headed editorial section BELOW the description/accordions and ABOVE
          "The Perfect Partner". Text renders ONLY for products whose story is
          real editorial copy (the templated "The story behind — …" rows render
          no text — the `editorial` const above implements that split), but a
          product with a `storyVideo` still shows its editorial film here
          (e.g. the Rouge H lipstick film, square 1:1, autoplay muted loop). */}
      {(editorial || p.storyVideo) && (
        <section className="mx-auto mt-12 max-w-5xl px-4 text-center sm:px-6 lg:mt-20">
          <h2 className="font-serif-d text-center text-[30px] italic leading-snug">Les secrets d’un objet</h2>
          {p.storyVideo && (
            <div className="mx-auto mt-8 w-full">
              <ProductVideo src={p.storyVideo} poster={views[0]?.src ?? ""} playing muted className="h-auto w-full object-cover" />
            </div>
          )}
          {editorial && (
            <p className="font-serif-d mx-auto mt-8 max-w-3xl whitespace-pre-line text-[20px] italic leading-[28px]">{editorial}</p>
          )}
        </section>
      )}
      <RelatedRow title="Le compagnon idéal" items={partners} go={go} onQuickBuy={(p) => addToCart(p)} feature={p} />
      <RelatedRow title="Explorez d'autres pistes" items={explore} go={go} onQuickBuy={(p) => addToCart(p)} />
      <RelatedRow title="Derniers produits vus" items={lastViewed} go={go} mt="mt-20 lg:mt-28" hidePrice onQuickBuy={(p) => addToCart(p)} />

      <nav aria-label="Breadcrumb" className="font-mono-d mx-auto mt-14 max-w-5xl border-t border-black/10 px-4 pt-5 text-center text-[10px] font-medium uppercase tracking-normal text-neutral-500 sm:px-6">
        <button aria-label={`Breadcrumb ${catLabel(p.category)}`} className="underline-offset-4 hover:underline" onClick={() => go({ t: "category", cat: US_TO_FR_CAT[p.category] ?? p.category })}>{catLabel(p.category)}</button>
        <span aria-hidden="true" className="mx-2 inline-block h-2 w-px bg-[#696969]" />
        <button aria-label={`Breadcrumb ${crumbMid}`} className="underline-offset-4 hover:underline" onClick={() => go({ t: "category", cat: US_TO_FR_CAT[p.category] ?? p.category, sub: crumbMid })}>{crumbMid}</button>
        <span aria-hidden="true" className="mx-2 inline-block h-2 w-px bg-[#696969]" />
        <span className="text-black">{p.name}</span>
      </nav>

      {/* IMAGE GALLERY dialog — matches hermes.com (measured 2026-11-12,
          1919x998): the photo fills the viewport at the default "cover"
          zoom (the white dialog background appears only when zoomed out);
          NO visible title and NO counter (both exist only as
          screen-reader text); the video view is NOT in the dialog (7 stills
          only); a vertical zoom slider on the LEFT (off-white 32x330px
          panel, + top, − bottom, 5px black dot, track light grey above the
          dot / dark grey below); Close X top-right in a 24x24 off-white
          square; thumbnails bottom-left, 36px pitch, the selected one with
          a 2px black border; the photo drags/pans 1:1 when zoomed (plain
          arrow cursor, clicking it does nothing); switching thumbnails
          keeps the zoom. */}
      {zoomOpen && dialogView && (
        <div className="fixed inset-0 z-[80] select-none bg-white" role="dialog" aria-label="Image gallery">
          <h2 className="sr-only">Galerie d'images</h2>
          {/* Photo — rendered at the zoom scale over the fit-height base,
              centred, panned by drag. */}
          <div
            className="absolute inset-0 overflow-hidden bg-white"
            style={{ touchAction: "none" }}
            onPointerDown={(e) => { if (e.button !== 0) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); dragRef.current = { x: e.clientX, y: e.clientY, pan: { ...pan } }; }}
            onPointerMove={(e) => { const d = dragRef.current; if (!d) return; setPan(clampPan(d.pan.x + (e.clientX - d.x), d.pan.y + (e.clientY - d.y))); }}
            onPointerUp={() => { dragRef.current = null; }}
            onPointerCancel={() => { dragRef.current = null; }}
          >
            <div className="flex h-full w-full items-center justify-center">
              <img
                src={dialogView.src}
                alt={`${p.name} — ${dialogView.label} view`}
                draggable={false}
                onLoad={(e) => { const im = e.currentTarget; if (im.naturalWidth && im.naturalHeight) setImgAspect(im.naturalWidth / im.naturalHeight); }}
                style={{ width: `${renderedW}px`, height: `${renderedH}px`, maxWidth: "none", transform: `translate(${pan.x}px, ${pan.y}px)` }}
              />
            </div>
          </div>
          {/* Close X — 24x24 off-white square, 24px from the top-right. */}
          <button aria-label="Close image gallery" className="absolute right-6 top-6 z-20 flex h-6 w-6 items-center justify-center" style={{ background: "#f8f5f1" }} onClick={() => setZoomOpen(false)}>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
          </button>
          {/* Vertical zoom slider — off-white panel, left, vertically centred. */}
          <div className="absolute left-6 top-1/2 z-20 h-[330px] w-8 -translate-y-1/2" style={{ background: "#f8f5f1" }} role="slider" aria-label="Zoom" aria-valuemin={1} aria-valuemax={10} aria-valuenow={Math.round(zoomScale * 100) / 100}>
            <button aria-label="Zoom in" className="absolute left-1/2 top-2 flex h-5 w-5 -translate-x-1/2 items-center justify-center text-black" onClick={zoomInStep}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            <div
              ref={sliderHitRef}
              className="absolute left-0 top-[40px] h-[250px] w-full"
              style={{ touchAction: "none" }}
              onPointerDown={(e) => { if (e.button !== 0) return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); sliderDragRef.current = true; setZoomFromClientY(e.clientY); }}
              onPointerMove={(e) => { if (sliderDragRef.current) setZoomFromClientY(e.clientY); }}
              onPointerUp={() => { sliderDragRef.current = false; }}
              onPointerCancel={() => { sliderDragRef.current = false; }}
            >
              <div className="absolute left-1/2 top-[2px] h-[246px] w-px -translate-x-1/2 bg-[#444444]">
                <div className="absolute left-0 top-0 w-px bg-[#919191]" style={{ height: `${Math.max(0, Math.min(246, dotTop - 42 + 2.5))}px` }} />
              </div>
              <div className="absolute left-1/2 h-[5px] w-[5px] -translate-x-1/2 rounded-full bg-black" style={{ top: `${dotTop - 40}px` }} />
            </div>
            <button aria-label="Zoom out" className="absolute bottom-[11px] left-1/2 flex h-5 w-5 -translate-x-1/2 items-center justify-center text-black" onClick={zoomOutStep}>
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 12h14" /></svg>
            </button>
          </div>
          {/* Thumbnails — bottom-left, 36px pitch, selected = 2px black border. */}
          <div className="absolute bottom-[25px] left-6 z-20 flex gap-[2px]" role="group" aria-label="Image gallery thumbnails">
            {dialogViews.map((v, i) => (
              <button
                key={v.label + i}
                aria-label={`Voir ${i + 1} sur ${dialogViews.length}: ${v.label}`}
                aria-current={dialogIdx === i}
                className={`relative h-[47px] w-9 shrink-0 overflow-hidden border-2 ${dialogIdx === i ? "border-black" : "border-transparent"}`}
                onClick={() => { setDialogIdx(i); const vi = views.findIndex((x) => x.src === v.src); if (vi >= 0) setThumb(vi); setPan({ x: 0, y: 0 }); }}
                onKeyDown={(e) => {
                  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                  e.preventDefault();
                  const n = e.key === "ArrowRight" ? Math.min(dialogViews.length - 1, i + 1) : Math.max(0, i - 1);
                  setDialogIdx(n); const vi = views.findIndex((x) => x.src === dialogViews[n].src); if (vi >= 0) setThumb(vi); setPan({ x: 0, y: 0 });
                  (e.currentTarget.parentElement?.children[n] as HTMLElement | undefined)?.focus();
                }}
              >
                <img src={v.src} alt="" aria-hidden="true" className="h-full w-full object-cover" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* "Select a size" — a slide-in drawer from the RIGHT on desktop and
          a bottom sheet on mobile, as on hermes.com. Title "Size" is
          underlined and centred, Close (×) top right; sizes list
          vertically one per row; unavailable sizes are grey, crossed out
          and marked "Unavailable" on the right; choosing an available size
          closes the drawer and fills the buy-box size button; "Size Guide"
          sits at the bottom right with a small ruler icon to its left. */}
      {sizeDrawer && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-label="Choisir une taille">
          <button aria-label="Close size selector" className="absolute inset-0 h-full w-full bg-black/30" onClick={() => setSizeDrawer(false)} />
          <div className="drawer-in absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col bg-[#fffcf7] shadow-2xl lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-0 lg:h-full lg:w-[340px] lg:max-w-[88vw]">
            <div className="relative border-b border-black/10 px-5 py-4">
              <span className="block text-center text-[12px] font-semibold uppercase tracking-[0.25em] underline underline-offset-4">Choisir une taille</span>
              <span className="mt-1.5 block text-center text-xs text-neutral-500">Veuillez choisir une taille pour ajouter cet article à votre panier</span>
              <button aria-label="Close size selector" className="absolute right-3 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center" onClick={() => setSizeDrawer(false)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-2">
              {sizeList.map((opt) => opt.available ? (
                <button key={opt.label} aria-label={`Size ${opt.label}`} aria-pressed={selSize === opt.label} className={`flex w-full items-center justify-between border-b border-black/10 py-3.5 text-left text-sm ${selSize === opt.label ? "font-semibold" : ""}`} onClick={() => { setSelSize(opt.label); setSizeGone(false); setSizeDrawer(false); }}>
                  <span className={selSize === opt.label ? "underline underline-offset-4" : ""}>{opt.label}</span>
                </button>
              ) : (
                <div key={opt.label} className="flex w-full items-center justify-between border-b border-black/10 py-3.5 text-sm text-[#696969]" aria-label={`Size ${opt.label} unavailable`}>
                  <span className="line-through">{opt.label}</span>
                  <span>Indisponible</span>
                </div>
              ))}
            </div>
            {p.category !== "jewelry" && p.category !== "fashion-jewelry" && (<div className="flex justify-end border-t border-[#f6f1eb] px-5 py-4">
              <button aria-label="Open size guide" className="flex items-center gap-2 text-xs uppercase tracking-[0.18em] underline" onClick={() => { setSizeDrawer(false); if (isShoeSize) { go({ t: "page", page: "guides" }); return; } setSizeGuideOpen(true); }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 17 17 3l4 4L7 21l-4-4Z" /><path d="M8 16l1.5 1.5M11 13l1.5 1.5M14 10l1.5 1.5" /></svg>
                Guide des tailles
              </button>
            </div>)}
          </div>
        </div>
      )}

      {/* "SIZE GUIDE" — a slide-in drawer from the RIGHT on desktop and a
          bottom sheet on mobile, as on hermes.com. Scale matches the
          original (user's 1366px screenshots, 2026-11-11): ~380px wide,
          11px title, icon + label tabs, "Sélectionnez un lieu *" select
          showing US, small cm/inches radio circles, compact 12px table
          with sentence-case headers. The coat's table has 7 columns
          (Hip + Back width included); a sweater's has 5 (no Hip/Back
          width) — the original varies the table by garment, and no
          sweater in our catalogue carries sizes yet, so the 7-column
          table is what this drawer shows. */}
      {storeOpen && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-label="Trouver en magasin">
          <button aria-label="Fermer la recherche de magasin" className="absolute inset-0 h-full w-full bg-black/30" onClick={() => setStoreOpen(false)} />
          <div className="drawer-in absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col bg-[#fffcf7] shadow-2xl lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-0 lg:h-full lg:w-[380px] lg:max-w-[92vw]">
            <div className="relative border-b border-black/10 px-4 py-3.5">
              <span className="block text-center text-[11px] font-medium uppercase tracking-[0.3em]">Trouver en magasin</span>
              <button aria-label="Fermer" className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center" onClick={() => setStoreOpen(false)}>✕</button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <p className="text-sm">{p.name}</p>
              <p className="mt-1 text-xs text-neutral-500">PRIX {priceText(p)}</p>
              <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.25em]">Trouver un magasin</p>
              <input aria-label="Saisir un lieu" className="mt-2 w-full border-b border-black/25 bg-transparent py-2 text-sm outline-none" placeholder="Saisir un lieu" value={storeQuery} onChange={(e) => { setStoreQuery(e.target.value); setStoreFound(null); }} />
              <button className="mt-3 text-xs underline underline-offset-4" onClick={() => { if (navigator.geolocation) navigator.geolocation.getCurrentPosition(() => setStoreFound(0), () => setStoreFound(0)); else setStoreFound(0); }}>Utiliser ma position actuelle</button>
              <button className="mt-4 w-full bg-black py-3 text-[12px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => setStoreFound(0)}>Trouver</button>
              {storeFound !== null && <p className="mt-4 text-sm font-medium">{storeFound} BOUTIQUE TROUVÉE</p>}
              <p className="mt-4 text-xs leading-5 text-neutral-600">Pour les magasins suivants, les informations de stock ne sont pas disponibles en ligne : Cannes, Courchevel, Dijon, Faubourg, George V, Nice, Montpellier, Tours, Megève, Monaco, Sèvres, St Barthélémy, St Tropez. Merci de contacter directement les magasins.</p>
            </div>
          </div>
        </div>
      )}
      {sizeGuideOpen && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-label="Guide des tailles">
          <button aria-label="Close size guide" className="absolute inset-0 h-full w-full bg-black/30" onClick={() => setSizeGuideOpen(false)} />
          <div className="drawer-in absolute inset-x-0 bottom-0 flex max-h-[88vh] flex-col bg-[#fffcf7] shadow-2xl lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-0 lg:h-full lg:w-[380px] lg:max-w-[92vw]">
            <div className="relative border-b border-black/10 px-4 py-3.5">
              <span className="block text-center text-[11px] font-medium uppercase tracking-[0.3em]">Guide des tailles</span>
              <button aria-label="Close size guide" className="absolute right-3 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center" onClick={() => setSizeGuideOpen(false)}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-4 py-4">
              <div className="flex items-start justify-between border-b border-black/10 pb-3">
                <button aria-label="Trouvez la bonne taille tab" className={`flex flex-col items-center gap-1.5 text-xs ${guideTab === "chart" ? "font-semibold" : "text-neutral-500"}`} onClick={() => setGuideTab("chart")}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><circle cx="12" cy="7.5" r="3.2" /><path d="M5.5 20c.8-3.4 3.4-5 6.5-5s5.7 1.6 6.5 5" /></svg>
                  Tableau des tailles
                </button>
                <button aria-label="Guide de mesures tab" className={`flex flex-col items-center gap-1.5 text-xs ${guideTab === "measure" ? "font-semibold" : "text-neutral-500"}`} onClick={() => setGuideTab("measure")}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1Z" /><path d="M14.5 6.5l3 3" /></svg>
                  Guide de mesures
                </button>
              </div>
              <label className="mt-4 block text-[11px] text-neutral-500" htmlFor="guide-location">Sélectionnez un lieu *</label>
              <div className="relative mt-1">
                {/* Shoes: US + UK (both measured live). RTW/knit: US only
                    (the chart is the US conversion). */}
                {isShoeSize ? (
                  <select id="guide-location" aria-label="Sélectionnez un lieu" className="w-full appearance-none border-b border-black/25 bg-transparent py-2 pr-8 text-sm outline-none" value={guideLoc} onChange={(e) => setGuideLoc(e.target.value as "US" | "UK")}>
                    <option value="US">US</option>
                    <option value="UK">UK</option>
                  </select>
                ) : (
                  <select id="guide-location" aria-label="Sélectionnez un lieu" className="w-full appearance-none border-b border-black/25 bg-transparent py-2 pr-8 text-sm outline-none" value={isBeltKitRow ? "FR" : "US"} onChange={() => {}}>
                    <option value="US">US</option>
                    {isBeltKitRow && <option value="FR">FR</option>}
                  </select>
                )}
                <svg className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
              </div>
              <div className="mt-4 flex items-center gap-6" role="radiogroup" aria-label="Choisissez l’unité de mesure">
                <button role="radio" aria-checked={guideUnit === "cm"} aria-label="Show measurements in centimetres" className="flex items-center gap-2 text-xs" onClick={() => setGuideUnit("cm")}>
                  <span className="flex h-[14px] w-[14px] items-center justify-center rounded-full border border-black">{guideUnit === "cm" ? <span className="h-[6px] w-[6px] rounded-full bg-black" /> : null}</span>
                  cm
                </button>
                <button role="radio" aria-checked={guideUnit === "in"} aria-label="Show measurements in inches" className="flex items-center gap-2 text-xs" onClick={() => setGuideUnit("in")}>
                  <span className="flex h-[14px] w-[14px] items-center justify-center rounded-full border border-black">{guideUnit === "in" ? <span className="h-[6px] w-[6px] rounded-full bg-black" /> : null}</span>
                  inches
                </button>
              </div>
              {guideTab === "chart" ? (
                isShoeSize ? (
                  <div className="mt-5 overflow-x-auto">
                  <p className="mb-3 text-xs leading-5 text-neutral-700">{SHOE_CHART_INTRO}</p>
                  <p className="mb-3 text-xs font-semibold text-black">Tableau comparatif des tailles en {guideUnit === "in" ? "inches" : "centimètres"}</p>
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-black/20 text-[11px] text-neutral-500">
                        <th className="py-2 pr-2 font-medium">Pointure Hermès</th>
                        <th className="py-2 pr-2 font-medium">{guideLoc}</th>
                        <th className="py-2 font-medium">Foot length</th>
                      </tr>
                    </thead>
                    <tbody>
                      {SHOE_CHART.map((r) => (
                        <tr key={r[0]} className="border-b border-black/10">
                          <td className="py-2 pr-2">{r[0]}</td>
                          <td className="py-2 pr-2">{guideLoc === "US" ? r[1] : r[2]}</td>
                          {/* Foot length: cm is the same for both locations;
                              inches use 2 decimals in the US view, 1 in UK. */}
                          <td className="py-2">{guideUnit === "in" ? (guideLoc === "US" ? r[4] : r[5]) : r[3]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                ) : (
                <div className="mt-5 overflow-x-auto">
                <p className="mb-3 text-xs font-semibold text-black">Prêt-à-porter Femme - Tailles européennes</p>
                <table className="w-full min-w-[520px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-black/20 text-[11px] text-neutral-500">
                      <th className="py-2 pr-2 font-medium">Taille FR / IT</th>
                      <th className="py-2 pr-2 font-medium">Équivalence Taille</th>
                      <th className="py-2 pr-2 font-medium">Tour de poitrine</th>
                      <th className="py-2 pr-2 font-medium">Tour de taille</th>
                      {!isKnit && <th className="py-2 pr-2 font-medium">Tour de hanche</th>}
                      {!isKnit && <th className="py-2 pr-2 font-medium">Largeur du dos</th>}
                      <th className="py-2 font-medium">Longueur de manche</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(isKnit ? (guideUnit === "in" ? KNIT_CHART_IN : KNIT_CHART_CM) : (guideUnit === "in" ? RTW_CHART_IN : RTW_CHART_CM)).map((r) => (
                      <tr key={r[0]} className="border-b border-black/10">
                        <td className="py-2 pr-2">{r[0]}</td>
                        <td className="py-2 pr-2">{r[1]}</td>
                        <td className="py-2 pr-2">{r[2]}</td>
                        <td className="py-2 pr-2">{r[3]}</td>
                        {isKnit ? (
                          <td className="py-2">{r[4]}</td>
                        ) : (
                          <>
                            <td className="py-2 pr-2">{r[4]}</td>
                            <td className="py-2 pr-2">{r[5]}</td>
                            <td className="py-2">{r[6]}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
                </div>
                )
              ) : (
                isShoeSize ? (
                  <div className="mt-5 text-xs leading-6 text-neutral-700">
                    <p className="font-semibold text-black">{SHOE_MEASURE_HEADING}</p>
                    <p className="mt-2">{SHOE_MEASURE_INTRO}</p>
                    <ol className="mt-4 space-y-4">
                      {SHOE_MEASURE_STEPS.map(([title], i) => (
                        <li key={title}>
                          <p className="font-semibold text-black">{i + 1} — {title}</p>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-5">{SHOE_MEASURE_TIP}</p>
                    <div className="mt-5 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-black/20 text-[11px] text-neutral-500">
                          <th className="py-2 pr-2 font-medium">Pointure Hermès</th>
                          <th className="py-2 font-medium">Longueur du pied</th>
                        </tr>
                      </thead>
                      <tbody>
                        {/* Measurement tab foot lengths: cm as in the chart;
                            inches use the one-decimal (UK) display. */}
                        {SHOE_CHART.map((r) => (
                          <tr key={r[0]} className="border-b border-black/10">
                            <td className="py-2 pr-2">{r[0]}</td>
                            <td className="py-2">{guideUnit === "in" ? r[5] : r[3]}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    </div>
                  </div>
                ) : isBeltKitRow ? (
                <div className="mt-5 text-xs leading-6 text-neutral-700">
                  <p className="font-semibold text-black">Comment mesurer votre tour de taille</p>
                  <p className="mt-2">Mesurez votre tour de taille avec un mètre ruban en le gardant bien droit. Le tour de taille correspond à l’endroit où vous portez votre ceinture.</p>
                </div>
                ) : (
                <div className="mt-5 text-xs leading-6 text-neutral-700">
                  <p>Utilisez un mètre-ruban et prenez vos mesures en suivant les instructions ci-dessous. Notez que les tailles indiquées sur le tableau correspondent à vos mesures (et non à celles du produit).</p>
                  <ol className="mt-4 space-y-4">
                    {(isKnit ? KNIT_MEASURE_STEPS : MEASURE_STEPS).map(([title, body], i) => (
                      <li key={title}>
                        <p className="font-semibold text-black">{i + 1} — {title}</p>
                        <p className="mt-0.5">{body}</p>
                      </li>
                    ))}
                  </ol>
                  <p className="mt-5">Reportez les mesures obtenues dans le tableau ci-dessous pour trouver votre taille</p>
                  <p className="mt-2">Notre conseil : si vous n'avez pas de mètre-ruban, utilisez du ruban adhésif puis mesurez-le à l'aide d'une règle</p>
                  <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-black/20 text-[11px] text-neutral-500">
                        <th className="py-2 pr-2 font-medium">Taille FR / IT</th>
                        <th className="py-2 pr-2 font-medium">Tour de poitrine</th>
                        <th className="py-2 pr-2 font-medium">Tour de taille</th>
                        {!isKnit && <th className="py-2 pr-2 font-medium">Tour de hanche</th>}
                        {!isKnit && <th className="py-2 pr-2 font-medium">Largeur du dos</th>}
                        <th className="py-2 font-medium">Longueur de manche</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(isKnit ? KNIT_CHART_CM : RTW_CHART_CM).map((r) => (
                        <tr key={r[0]} className="border-b border-black/10">
                          <td className="py-2 pr-2">{r[0]}</td>
                          <td className="py-2 pr-2">{r[2]}</td>
                          <td className="py-2 pr-2">{r[3]}</td>
                          {isKnit ? (
                            <td className="py-2">{r[4]}</td>
                          ) : (
                            <>
                              <td className="py-2 pr-2">{r[4]}</td>
                              <td className="py-2 pr-2">{r[5]}</td>
                              <td className="py-2">{r[6]}</td>
                            </>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
                )
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sticky mobile buy bar — in the user's phone video of hermes.com the
          black ADD TO CART button stays fixed at the BOTTOM of the screen
          while the product page scrolls (the chat bubble floats above it).
          Tapping it with no size chosen opens the size drawer first.
          Out-of-stock products get the NOTIFY ME bar instead, which jumps
          back up to the buy box and opens the email capture. Desktop keeps
          the floating buy card only. */}
      {isBuyableStatus(p.status) && !buyBoxInView && !mobileBuyInView && !nearBottom && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-black pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
          {isConfigProduct(p) ? (
            <button aria-label="Personnaliser" className="flex w-full items-center justify-center gap-2 bg-black py-4 text-[12px] font-semibold uppercase tracking-[0.22em] text-white" onClick={() => { setConfigOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              Personalize
            </button>
          ) : (
          <button aria-label="Ajouter au panier" disabled={sizeGone} className={`flex w-full items-center justify-center gap-2 py-4 text-[12px] font-semibold uppercase tracking-[0.22em] text-white ${sizeGone ? "cursor-not-allowed bg-neutral-400" : "bg-black"}`} onClick={() => { if (needsSize && !selSize) { setSizeDrawer(true); return; } addToCart(p, color?.pdpName ?? color?.name, needsSize ? selSize : p.modelSize); }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
            Ajouter au panier
          </button>
          )}
        </div>
      )}
      {/* Sticky DESKTOP buy bar — once the buy panel has scrolled out of
          view, a translucent bar pins to the bottom: small thumbnail +
          name + price on the left, Apple Pay + black ADD TO CART on the
          right. Same addToCart action (and size gating) as the in-panel
          buttons; config products get PERSONALIZE instead. */}
      {isBuyableStatus(p.status) && !buyBoxInView && !nearBottom && (
        <div className="fixed inset-x-0 bottom-0 z-40 hidden items-center justify-between gap-4 border-t border-black/10 bg-[#fffcf7]/90 px-6 py-3 backdrop-blur lg:flex" role="region" aria-label="Quick buy">
          <div className="flex min-w-0 items-center gap-3">
            <img src={productImageFor(p)} alt="" className="h-12 w-10 shrink-0 object-cover" />
            <span className="min-w-0">
              <span className="block truncate text-sm">{p.name}</span>
              <span className="mt-0.5 block text-sm">{priceText(p)}</span>
            </span>
          </div>
          <div className="flex shrink-0">
            {isConfigProduct(p) ? (
              <button aria-label="Personnaliser" className="font-mono-d flex h-12 items-center justify-center gap-2 bg-black px-8 text-xs font-medium uppercase tracking-normal text-white" onClick={() => { setConfigOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Personnaliser</button>
            ) : (
              <>
                {p.applePay && <button aria-label="Payer avec Apple Pay" className={`font-mono-d flex h-12 items-center justify-center gap-1.5 border border-black px-6 text-xs font-medium uppercase text-black${applePayAvailable ? "" : " max-lg:hidden"}`} onClick={() => { if (!canAdd) { setSizeDrawer(true); return; } addToCart(p, color?.pdpName ?? color?.name, needsSize ? selSize : p.modelSize); }}><svg width="15" height="15" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" /></svg><span className="text-[15px] font-medium normal-case tracking-normal">Pay</span></button>}
                <button aria-label="Ajouter au panier" className="font-mono-d flex h-12 items-center justify-center gap-2 bg-black px-8 text-xs font-medium uppercase tracking-normal text-white" onClick={() => { if (!canAdd) { setSizeDrawer(true); return; } addToCart(p, color?.pdpName ?? color?.name, needsSize ? selSize : p.modelSize); }}><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>Ajouter au panier</button>
              </>
            )}
          </div>
        </div>
      )}
      {!isBuyableStatus(p.status) && p.status !== "in_store_only" && (
        <div className="fixed inset-x-0 bottom-0 z-40 bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-1px_10px_rgba(0,0,0,0.14)] lg:hidden">
          <button aria-label="Me notifier" className="flex w-full items-center justify-center gap-2 border border-black bg-white py-3.5 text-[12px] font-semibold uppercase tracking-[0.22em] text-black" onClick={() => { setNotifyOpen(true); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="3" y="5.5" width="18" height="13" rx="1.5" /><path d="m3.5 7 8.5 6 8.5-6" /></svg>
            Me notifier
          </button>
        </div>
      )}
    </div>
  );
}

const FOOTER_COLS: { title: string; links: [string, string][] }[] = [
  { title: "SERVICES", links: [["Nous contacter", "contact"], ["Questions fréquentes", "faq:index"], ["Trouver un magasin", "stores"], ["Points de vente proposant la beauté", "stores"], ["Points de vente proposant l'Apple Watch Hermès", "stores"], ["Offrir un cadeau", "gifting"], ["Le Sur-mesure", "measure"], ["L'entretien et la réparation", "maintenance"], ["Conseils d'utilisation", "guides"]] },
  { title: "COMMANDES", links: [["Paiement", "faq:paiement"], ["Livraison", "shipping"], ["Retrait en magasin", "collect"], ["Suivi de commandes", "track"], ["Retour et échange", "returns"]] },
  { title: "LA MAISON HERMÈS", links: [["Développement durable", "sustainability"], ["La Fondation d'entreprise Hermès", "foundation"], ["Rejoindre Hermès", "join"], ["Finance & Gouvernance", "finance"], ["Nos maisons partenaires", "partners"]] },
  { title: "MENTIONS LÉGALES", links: [["Conditions générales de vente", "terms"], ["Conditions générales d'utilisation", "cgu"], ["Données personnelles", "privacy"], ["Cookies", "privacy"], ["Règles d'entreprise contraignantes (BCR)", "bcr"], ["Mentions légales", "legal"], ["Accessibilité : partiellement conforme", "accessibility"], ["Plan du site Hermès", "sitemap"], ["Caractéristiques environnementales", "env"], ["Vos droits au titre de la garantie légale", "guarantee"]] },
];
const PAGES: Record<string, { title: string; body: string[] }> = {
  contact: { title: "Service client", body: ["Whatsapp France: +33 1 40 17 47 00. Du lundi au samedi de 9h à 18h30.", "Magasins et commandes en ligne du lundi au samedi 10h - 19h : +33 (0)1 40 17 47 00", "Pour les demandes d'information au Siège, contactez notre Standard général du lundi au vendredi 8h30 - 18h : +33 (0)1 40 17 47 17", "La réponse à votre question se trouve certainement dans les Questions fréquentes", "Vous pouvez également nous contacter en dehors des jours fériés :"] },
  faq: { title: "Une question ?", body: ["Pour en savoir plus sur notre savoir-faire ou nos actions, ou encore sur la sécurité et la confidentialité des données que vous nous confiez."] },
  stores: { title: "Trouver un magasin", body: ["TROUVER UNE BOUTIQUE HERMÈS", "Saisir un lieu"] },
  gifting: { title: "Offrir un cadeau", body: ["Toutes les commandes sont livrées dans une boîte orange enveloppée d’un ruban Bolduc, à l’exception des produits de parfumerie, maquillage et beauté, des produits calendaires, des livres, des objets Hermès Editeur, des objets volumineux et de certains articles d'équitation.", "Les objets Hermès Editeur sont livrés dans un coffret incluant un livre et un certificat.", "Q: Ma commande sera-t-elle dans un emballage cadeau?", "A: Toutes les commandes sont livrées dans une boîte orange enveloppée d’un ruban Bolduc, à l’exception des produits de parfumerie, maquillage et beauté, des produits calendaires, des livres, des objets Hermès Editeur, des objets volumineux et de certains articles d'équitation. Les objets Hermès Editeur sont livrés dans un coffret incluant un livre et un certificat.", "Q: Puis-je utiliser une carte cadeau ou un avoir magasin sur Hermes.com?", "A: Les cartes cadeaux Hermès et les avoirs émis en magasin ne peuvent être utilisés sur notre site Hermes.com. Nous vous invitons à vous reporter aux mentions indiquées sur votre carte cadeau pour les modalités d’utilisation en magasin.", "Q: Puis-je joindre un message personnalisé à ma commande cadeau?", "A: Il est possible d'inclure une carte d'accompagnement lors de votre commande en choisissant l'option « ajouter une carte d'accompagnement » à l'étape livraison. Vous pouvez saisir un message ou demander une carte vierge que vous pourrez vous-même personnaliser.", "Q: Puis-je joindre une facture sans prix à ma commande cadeau?", "A: Lors de votre commande, cochez simplement la case « joindre une facture sans prix » à l’étape livraison. Une facture sans prix sera alors automatiquement insérée dans votre colis. Un duplicata de la facture originale avec prix sera également téléchargeable directement depuis votre compte client. La facture originale pourra vous être adressée sur demande auprès de notre Service Clients.", "Q: Je souhaite offrir un cadeau, la livraison code PIN s’applique-t-elle?", "A: En Choisissant CHRONOPOST, la livraison sécurisée par Code PIN s’applique en cas de cadeau. Le code est transmis par e-mail, sur l’adresse ayant été renseignée lors de la commande. Si la commande se destine à une autre personne, nous vous invitons à lui communiquer le code sécurisé qui vous sera envoyé. Nous vous conseillons également de renseigner dans les informations de livraison son numéro de portable français, afin qu’il/elle reçoivent également le code par SMS."] },
  measure: { title: "Les Objets Sur Mesure", body: ["Il suffit d’un rêve et d’une rencontre…", "d’enfant, un rêve insolite, un rêve d’un objet disparu. Un rêve à soi. Les directeurs artistiques, les artisans, les designers, les ingénieurs d’Hermès sont là pour écouter, converser, puis retranscrire un désir. Peu à peu, le rêve se dessine, prend forme, il se fait croquis, plan, maquette. Les équipes sélectionnent des matières d’exception, affinent le design, mettent au point le prototype. Vient ensuite le temps de la réalisation. C’est ainsi que naît chaque objet sur mesure Hermès.", "L'élan des possibles", "Entrer dans l'univers du mouvement Hermès, c'est découvrir une liberté en perpétuelle invention. Les formes prennent vie, les lignes s'élancent, et chaque geste devient une recherche d'équilibre. À la rencontre de la vague ou suspendu dans l'air, chaque objet incarne le dialogue entre maîtrise et évasion. Portés par l'élan de la créativité Hermès, ils transforment le jeu en expression, et l'instant en éternité.", "Instants Suspendus", "À la frontière du silence et du son, Hermès compose un univers sensible. Les objets s'accordent aux gestes du quotidien et se font complices d'instants suspendus. Chaque ligne reflète un savoir-faire rare, chaque vibration une émotion subtile. Dans ces résonances discrètes, Hermès transforme l'écoute en expérience, et l'utile en moment d'exception.", "Tous les rêves sont permis", "Une paire de gants de boxe, un sac pour un usage particulier, une planche de surf, l’aménagement intérieur d’un voilier ou celui d’un avion… C’est un inventaire poétique, merveilleux et infini. Les objets Hermès font fi des conventions mais non des usages, n’oubliant jamais la puissance créatrice de l’imagination. Le rêve se fait enchantement d’un moment, joie d’un voyage, compagnon d’une vie.", "Parole d’objets", "Les ateliers Hermès Horizons sont comme un livre d’histoires, où chaque objet raconte son parcours et ses secrets.", "Prendre un nouveau départ", "« Voiture de légende nommée Lagonda LG45, j’ai connu les premières heures du sport automobile, dans les années 1930. J’ai été confiée à l’atelier du sur-mesure Hermès pour renaître, parée d’une robe de cuir, plus belle que jamais. Êtes-vous prêt pour un tour de circuit? »"] },
  maintenance: { title: "Entretenir et réparer vos objets Hermès", body: ["Confectionnées avec le plus grand soin, les créations d'Hermès requièrent une attention toute particulière. De la selle à la soie en passant par la montre, tous les objets Hermès peuvent demander réparation et se refaire une beauté.", "Pour toute demande d'entretien ou de réparation, nous vous invitons à vous rendre en boutique, où nous serons ravis de vous accueillir. [Prendre rendez-vous]", "Le cuir", "Changer le système Éclair d’un sac, reprendre les coutures d’un porte-monnaie, reteindre des chaussures ou élargir les bottes d’une cavalière: nos artisans ont le cuir à l’ouvrage et refont une beauté à vos chouchous.", "Horlogerie", "Avec minutie et passion, nos artisans horlogers entretiennent, révisent et préservent la précision et la beauté de votre montre.", "Joaillerie", "Rayures et chocs, pierres perdues, colliers trop longs ou diamants ternis: chouchoutez vos trésors en les confiant à nos artisans joaillers qui se feront un plaisir d’en remettre une couche.", "Prêt-à-porter", "Vous avez maille à partir avec vos pièces de collection? La doublure de votre cuir fait des siennes? Et pourquoi pas changer de peau? Nos artisans, experts en la matière, examinent vos demandes sous toutes les coutures.", "Maison", "Le mobilier Hermès tire son excellence d’une extraordinaire variété de matières nobles et d’un éventail immense de savoir-faire précieux et spécifiques. Du marbre au cachemire et du cuir à l’argent, redonnez vie à tous vos objets pour la maison, petits et grands, en les soumettant à l’expertise de nos artisans.", "Accessoires", "Faîtes chouchouter vos carrés, dorloter vos cravates et retrouvez la douceur de vos gants. Nos artisans travaillent du chapeau pour réparer avec soin et sans accroc vos accessoires fétiches et autres objets d’affection.", "Une question?", "N’hésitez pas à prendre contact avec notre service client ou à vous rendre dans votre magasin."] },
  guides: { title: "Conseils d'utilisation", body: ["Vous trouverez ici les notices et les conseils d'utilisation de vos objets Hermès.", "UNIVERS", "HORLOGERIE", "ARCEAU", "CAPE COD", "FAUBOURG", "GALOP D'HERMÈS", "HERMÈS CUT", "HERMÈS H08", "HEURE H", "KELLY", "KLIKTI", "MAILLON LIBRE", "MÉDOR", "NANTUCKET", "SLIM D'HERMÈS", "BIJOUTERIE", "Les fermoirs Hermès", "Matières et entretien"] },
  payment: { title: "Paiement", body: ["Le règlement de vos achats s'effectue uniquement par carte de crédit ou carte bancaire: Visa®, MasterCard®, American Express®, Maestro®, JCB®. Les paiements par Paypal® et Apple Pay® sont autorisés.", "Toutes les transactions effectuées sur le site Hermes.com sont sécurisées.", "Les cartes ne sont pas débitées tant que la commande n'a pas été expédiée, sauf pour les produits personnalisés et pour les précommandes."] },
  shipping: { title: "Livraison", body: ["Livraison standard gratuite. Les frais de port standard sont offerts pour toute commande Colissimo, ainsi que pour les livraisons CHRONOPOST - Express.", "Livraisons en France continentale: deux (2) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré; trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré.", "CHRONOPOST - Precise: 15 € pour une commande d'un montant inférieur ou égal à 200 €, 5 € pour une commande d'un montant supérieur à 200 €."] },
  collect: { title: "Retrait en magasin", body: ["Vous pouvez récupérer les produits commandés sur le site Hermes.com en magasin. Ce service est disponible uniquement dans certains magasins et pour certains produits au moment de choisir la méthode de livraison lors votre commande.", "Vous recevrez un e-mail pour vous confirmer l’arrivée de votre commande en magasin. Vous aurez alors 14 jours pour la récupérer.", "Pour récupérer votre commande, veuillez vous présenter au personnel de vente en arrivant au magasin. Vous devez avoir les éléments suivants en main :", "l’e-mail vous confirmant la disponibilité de votre commande (imprimé ou sur l’écran de votre téléphone)", "une pièce d’identité.", "Q: Puis-je retirer ma commande en magasin ?", "A: Vous pouvez récupérer les produits commandés sur le site Hermes.com en magasin. Ce service est disponible uniquement dans certains magasins et pour certains produits au moment de choisir la méthode de livraison lors votre commande. Vous recevrez un e-mail pour vous confirmer l’arrivée de votre commande en magasin. Vous aurez alors 14 jours pour la récupérer. Pour récupérer votre commande, veuillez vous présenter au personnel de vente en arrivant au magasin. Vous devez avoir les éléments suivants en main : l’e-mail vous confirmant la disponibilité de votre commande (imprimé ou sur l’écran de votre téléphone) une pièce d’identité.", "Q: Puis-je désigner une autre personne pour retirer ma commande en magasin ?", "A: Lors de votre commande, vous pouvez désigner une autre personne pour le retrait de vos produits en magasin. Veuillez indiquer son nom et prénom dans les champs prévus à cet effet et lui transférer l'e-mail vous informant de la disponibilité en magasin qui lui permettra, à l'aide de sa pièce d'identité, de retirer vos objets.", "Q: Quand ma commande sera-t-elle disponible en magasin ?", "A: Vous recevrez un e-mail pour vous confirmer l’arrivée de votre commande en magasin. Vous aurez alors 14 jours pour la récupérer.", "Q: En choisissant CHRONOPOST, un code PIN me sera-t-il demandé pour un retrait en magasin ?", "A: Dans le cas d’une livraison en boutique, aucun code ne sera demandé, seule la présentation de l’e-mail vous informant de la disponibilité de votre commande et de la pièce d’identité sera requise."] },
  returns: { title: "Retour et échanges", body: ["Vous avez la possibilité de retourner, pour une demande d'échange ou de remboursement, tout produit commandé sur le site Hermes.com dans les trente (30) jours calendaires de la date de la livraison.", "Les produits retournés doivent être accompagnés de leur facture d'achat ou d'une copie en cas de retour partiel.", "Le retour est offert en utilisant notre système d'étiquettes de retour prépayées. Si les articles vous ont été offerts, vous avez uniquement la possibilité de les échanger contre des articles d'une même valeur.", "Les magasins Hermès ne proposent pas le remboursement des produits achetés sur le site Hermes.com.", "Votre remboursement interviendra 15 jours ouvrés suivant la réception de votre retour à notre entrepôt."] },
  artisan: { title: "Hermès, artisan contemporain depuis 1837", body: ["Depuis 1837, Hermès reste fidèle à son modèle artisanal et à ses valeurs humanistes. La liberté de création, la recherche permanente des plus belles matières, la transmission de savoir-faire d’excellence, jusqu’aux détails pensés pour l’usage – c’est-à-dire l’esthétique de la fonction – forgent la singularité de la maison, créatrice d’objets conçus pour durer. Entreprise familiale indépendante qui exerce 16 métiers, Hermès s’attache à conserver l’essentiel de sa production en France au sein de ses 63 sites de production et de formation, tout en développant son réseau de près de 300 magasins dans 45 pays. Le groupe emploie plus de 26 000 collaborateurs dans le monde, dont 16 300 en France.. Hermès est dirigé depuis 2013 par Axel Dumas, membre de la sixième génération.", "Hermès, acteur économique et social", "Depuis six générations, Hermès est une maison française familiale indépendante, artisanale, créative, innovante, engagée et responsable. Tout en concevant des objets intemporels et durables, elle s’emploie à sauvegarder, transmettre et développer les savoir-faire et gestes d’excellence en accord avec ses valeurs humanistes issues de l’artisanat.", "Créativité, innovation et singularité au cœur de la stratégie", "Inspirés chaque année par un nouveau thème, les 16 métiers de la maison donnent libre cours à leur créativité, à l’appui de l’excellence des savoir-faire artisanaux. Ils imaginent ainsi des objets qui conjuguent liberté, inventivité et durabilité, pensés pour accompagner l’évolution des modes de vie.", "Une maison d’artisans aux valeurs humanistes", "Issues du monde artisanal, les valeurs humanistes guident l’entreprise dans son développement : Hermès s’engage en faveur de la préservation des ressources, s’implique au sein des territoires qui accueillent ses manufactures et veille à la transmission de ses savoir-faire d’excellence.", "Hermès dans le monde", "Les clients d’Hermès constituent une véritable communauté par-delà les frontières. C’est pour ce public fidèle toujours plus nombreux que la maison déploie, en ligne comme dans son réseau international de magasins, de véritables « maisons d’objets » qui se distinguent les unes des autres par une offre unique.", "Six générations d'artisans", "Depuis 1837, génération après génération, la maison Hermès suit une double trame, celle du travail minutieux de l’artisan et celle du mode de vie de ses clients."] },
  sustainability: { title: "Développement durable", body: ["Maison artisanale familiale et indépendante depuis 1837, Hermès crée des objets beaux et fonctionnels, qui se réparent et se transmettent de génération en génération. La qualité des matières, associée aux savoir-faire d’exception que perpétuent ses artisans, contribue à rendre durables ses créations caractérisées par leur élégance intemporelle. Attachée aux valeurs humanistes et artisanales, l’entreprise, qui emploie plus de 27 000 collaborateurs, est inscrite dans une démarche responsable qui repose, dans sa production comme dans son développement, sur une exigence permanente de qualité, et dont témoignent ses engagements culturels, sociétaux et environnementaux.", "Durabilité de l'objet", "Conjuguant exigence esthétique et fonctionnalité, Hermès se distingue par la haute qualité de ses créations issues de savoir-faire d’exception et par leur adaptation aux usages. De la selle à la soie en passant par la montre, les propriétaires d’objets Hermès peuvent en demander l’entretien et la réparation partout dans le monde. Attentive à produire au plus juste, la maison s’attache à intégrer les principes de la circularité dans son processus de fabrication, tout en étant engagée dans la recherche et le développement pour concevoir des matières alternatives innovantes.", "Durabilité de l'emploi", "Pour accompagner sa croissance, Hermès crée chaque année de nouveaux emplois et, attaché à la transmission de ses savoir-faire d’exception, forme ses artisans. La maison a ainsi ouvert en 2021 l’École Hermès des savoir-faire, qui se déploie désormais au sein de 12 écoles de formation en région, et délivre un CAP Maroquinerie. La mobilité interne est encouragée de manière à ce que chaque collaborateur puisse déployer ses talents au sein d’un groupe engagé dans une démarche d’inclusion et attentif à la diversité de ses équipes. Hermès veille enfin à offrir des emplois de qualité dans un environnement de travail propice au bien-être de chacun.", "Durabilité de l'ancrage territorial", "Avec 63 sites de production et de formation en France, la maison Hermès est présente dans 11 des 13 régions françaises. Les objets Hermès y sont fabriqués pour 75% d’entre eux . L’entreprise contribue à la revitalisation active de ces territoires : l’implantation des manufactures dans une logique de pôles régionaux permet aux collaborateurs de s’inscrire dans un écosystème social et culturel local. Chaque nouveau site de production est soumis à un référentiel construction durable, gage d’infrastructures responsables.", "Durabilité des partenariats", "Une grande fidélité unit Hermès à ses fournisseurs et ce depuis 21 ans en moyenne pour les 50 principaux fournisseurs directs. La stabilité de ces partenariats, reposant sur des valeurs partagées, permet de garantir la sécurisation des approvisionnements du groupe et d’assurer l’indispensable traçabilité des matières. Une dynamique commune anime Hermès et ses partenaires qui progressent ensemble dans leurs engagements RSE. Hermès met en place pour chacune de ses filières d’achats un objectif de certification par des tierces parties.", "Durabilité des ressources naturelles", "Entreprise responsable, Hermès veille à limiter ses impacts sur le monde, dans le respect de la nature, source de ses matières d’exception. À cet égard, la transparence, la sécurisation et la dimension locale des filières d’approvisionnement font l’objet d’une considération particulière. Le groupe s’astreint par ailleurs à maîtriser sa consommation d’eau et d’énergie, mais aussi son empreinte carbone au fil de sa production comme dans la construction, durable, de ses nouveaux sites. Enfin, Hermès a également pris des engagements et mène des actions pour la préservation de la biodiversité, qui constitue l’un des piliers de sa Fondation.", "En savoir plus", "Retrouvez des informations plus détaillées sur notre modèle d'affaires et nos contributions en matière sociale et environnementale.", "Empreintes sur le monde", "Au travers de cette collection, le cinéaste et documentariste Frédéric Laffont révèle avec un regard humaniste, notre rapport singulier au développement durable."] },
  foundation: { title: "La Fondation d'entreprise Hermès", body: ["La Fondation", "Depuis 2008, les actions de la Fondation d’entreprise Hermès sont guidées par une seule et même conviction : « Nos gestes nous créent et nous révèlent ». Autrement dit, les gestes grandissent celles et ceux qui agissent en faveur de l’intérêt général.", "Engagée dans quatre grandes missions, la Fondation exerce son mécénat de manière ciblée en pilotant ses propres programmes visant à transmettre des savoir-faire, créer des œuvres, protéger l’environnement et encourager les gestes solidaires.", "Créer", "\"La mémoire des routes\" à La Grande Place, musée Saint-Louis", "Du 30 octobre 2026 au 23 mai 2027, l’exposition « La mémoire des routes » réunit pour la première fois les artistes Dominique Kippelen et Jamila Wallentin dans un dialogue entre deux démarches nourries par le voyage. Imaginée par Estelle Pietrzyk, « La mémoire des routes » clôt le cycle de programmation développé à La Grande Place, musée Saint-Louis avec le Musée d’Art moderne et contemporain de Strasbourg (MAMCS).", "En savoir plus", "Poklong Anading, troisième lauréat de Latitudes", "Après la Côte d’Ivoire, le programme Latitudes de la Fondation met le cap sur les Philippines pour un nouveau cycle de deux ans. Troisième lauréat de ce programme, le plasticien et photographe Poklong Anading s’est rendu à Mabini, dans la province de Batangas, pour en explorer les paysages et les activités humaines, avec la lumière pour fil conducteur.", "En savoir plus", "Transmettre", "Manufacto 2026-2027", "Dix ans après son lancement, le programme Manufacto, la fabrique des savoir-faire, dédié à la sensibilisation aux savoir-faire et aux métiers de la main, continue de se déployer sur le territoire. La rentrée 2026 accueille ainsi de nouvelles académies partenaires et d’autant plus d’écoles participantes. Cette année scolaire est marquée par l’arrivée d’un cinquième métier proposé aux élèves : la plomberie.", "En savoir plus", "Académie des savoir-faire 2027 : le cuir", "La Fondation d’entreprise Hermès consacre la huitième édition de l’Académie des savoir-faire au cuir. En 2027, plusieurs temps forts permettront à une vingtaine d’académiciens d’explorer les savoir-faire, les usages et les voies d’innovation d’une matière qui accompagne l’humanité depuis ses origines.", "En savoir plus", "Protéger", "Manuterra 2026-2027", "Pour la sixième année consécutive, le programme Manuterra, apprendre du vivant continue de se déployer sur le territoire auprès du public scolaire. À travers l’aménagement et l’entretien d’une parcelle de terrain, les jeunes générations se sensibilisent concrètement aux multiples enjeux environnementaux. Pour l’année scolaire 2026-2027, ils sont ainsi 1250 élèves, répartis dans 16 académies partenaires, à explorer les facettes de la biodiversité, pendant le temps scolaire.", "En savoir plus"] },
  join: { title: "Rejoindre Hermès", body: ["Envie de rejoindre l'aventure Hermès ?", "Maison indépendante depuis 1837, Hermès est avant tout une famille qui a su garder l'esprit grand ouvert. Engagée et responsable, la maison a choisi de placer l'humain au coeur de son modèle. Issus de multiples horizons, créateurs, artisans, et marchands d'objets fabriquent ensemble le rêve Hermès, insufflant à chaque étape leur savoir-faire et leur exigence. Animées par la volonté de transmettre, nos équipes ont aussi l'ambition de se réinventer chaque jour, avec vous. Alors osez mettre le pied à l'étrier."] },
  finance: { title: "Finance & Gouvernance", body: ["Chiffre d'affaires du 3ème trimestre 2026", "22.10.2026", "La présentation aux analystes du chiffre d’affaires du troisième trimestre 2026 a eu lieu le jeudi 22 octobre 2026 à 9 heures (heure de Paris).", "Axel Dumas et Henri-Louis Bauer, représentant Emile Hermès SAS, gérants", "Message de la gérance", "Un dessin solide, gage d’une belle aventure commune", "2025 est une année charnière : fin de la période post‑Covid, prise de conscience de l’accélération technologique et établissement de nouveaux rapports de force, à la fois économiques et politiques. Est‑ce la fin d’un cycle et le début d’une nouvelle ère ?", "Ensemble, nous avons navigué dans un environnement mouvant, secoués par des crises géopolitiques d’importance, mais sans perdre notre ligne. Je remercie chaque collaboratrice et chaque collaborateur d’avoir répondu présent dans un contexte complexe.", "Portés par un dessin toujours vivant, celui de créer et proposer des objets faits des plus belles matières, expressions de savoir‑faire d’exception, nous pouvons être fiers de nos résultats solides. Ils confirment la désirabilité de nos collections autant que l’adhésion à notre modèle artisanal de croissance durable et responsable.", "Face aux incertitudes, nous choisissons de conserver notre cap en redoublant de vigilance, forts de l’engagement de nos collaborateurs et de la fidélité de nos clients partout dans le monde.", "Actualités", "Agenda", "Résultats annuels 2026 — 12.02.2027 — 08:00 CET", "Chiffre d'affaires du 1er trimestre 2027 — 22.04.2027 — 08:00 CET", "Assemblée générale des actionnaires 2027 — 28.04.2027 — 09:30 CET", "Chiffres clés du 1er semestre 2026", "8 163 M€ de chiffre d'affaires", "27 107 collaborateurs à fin juin 2026", "12 926 M€ de trésorerie nette retraitée", "Document d'Enregistrement Universel 2025", "(incluant le rapport financier annuel)", "Entreprise respectueuse de la nature qui l’inspire, Hermès place la qualité et la durabilité au cœur de son modèle"] },
  partners: { title: "Nos maisons partenaires", body: ["John Lobb", "Bottier anglais d'exception depuis 1849, les souliers John Lobb sont pensés pour une vie en mouvement et s'embellir avec le temps. Ils se distinguent par leur design intemporel et leur élégance plurielle. Dans nos collections, des modèles contemporains cohabitent avec l'iconique mocassin Lopez ou le double boucle William, toujours dans le respect d'une maison d'excellence.", "Puiforcat", "Coutellerie familiale fondée en 1820, Puiforcat évolue vers l'orfèvrerie dès la fin du XIXème. Dans les années 1920, Jean Puiforcat propulse la maison à l'avant-garde de l'orfèvrerie en imposant les formes pures et architecturées de l'Art Déco dans l'atelier familial. Servie par le savoir-faire de ses artisans, Puiforcat s'emploie désormais tant à reproduire les plus belles pièces de son patrimoine qu'à créer les classiques des arts de la table de demain en complicité avec des créateurs contemporains – artistes, designers ou architectes.", "Saint-Louis", "Saint-Louis signe chaque jour des pièces en cristal – luminaires, arts de la table, objets de décoration et pièces exceptionnelles – réalisées par des artisans verriers et des artisans tailleurs comptant parmi les Meilleurs Ouvriers de France. Tous sont détenteurs d'un savoir-faire irremplaçable, enrichi de génération en génération depuis 1586. Savant mélange de tradition et d'innovation, le cristal de la manufacture est soufflé à la bouche, taillé, gravé et décoré à la main."] },
  terms: { title: "Conditions Générales de Vente", body: ["Dernière mise à jour : mercredi 21 octobre 2026", "Conditions Générales de Vente du site Hermes.com", "Veuillez lire attentivement les présentes Conditions Générales de Vente et Conditions Générales d'Utilisation du site Hermes.com. Vous pouvez également en imprimer le texte intégral en cliquant ici.", "Les présentes conditions générales de vente s’appliquent aux ventes définies ci-après et réalisées par la société HERMÈS SELLIER, société par action simplifiée au capital social de 4 976 000 €, dont le siège social est situé 24 rue du Faubourg Saint Honoré – 75008 Paris – France, immatriculée au registre du commerce et des sociétés de Paris sous le numéro 696 520 410. Son numéro Siret est le 696 520 410 00023 et son numéro de TVA intra-communautaire est le FR 46 696 520 410. Ses coordonnées téléphoniques sont les suivantes : +33 (0)1 40 17 47 17.", "L'achat de produits proposés sur le site internet www.hermes.com/fr/fr/ (ci-après le « **Site** ») et/ou par téléphone est soumis aux présentes conditions générales de vente (« **Conditions Générales de Vente** »).", "Le Site permet de commander, en ligne via internet, à la société HERMÈS SELLIER une sélection de produits de la marque Hermès et « petit h » (ci-après le(s) « **Produit(s)** »).", "Les Produits Hermès sont exclusivement destinés à être vendus à des consommateurs finaux personnes physiques ou morales, à l'exclusion de tous revendeurs ou intermédiaires agissant pour le compte de revendeurs. Par conséquent, le client déclare agir en tant que consommateur final et qu'il n'a pas l'intention de revendre, directement ou indirectement, les Produits Hermès dans un but commercial, cet engagement constitue une condition essentielle pour HERMÈS SELLIER.", "Le client certifie avoir la capacité juridique de contracter les engagements prévus aux présentes.", "HERMÈS SELLIER peut à tout moment mettre à jour ces Conditions Générales de Vente. Vous pouvez prendre connaissance à tout moment de la version des Conditions Générales de Vente en vigueur en vous rendant dans la rubrique « Conditions Générales de Vente » du Site. Le contrat de vente entre vous et HERMÈS SELLIER comprendra les conditions de votre commande et les conditions générales de vente applicables au moment de votre achat, qui s'appliquent à l'exclusion de toutes autres conditions générales ou de toutes conditions implicites du commerce, du client ou de la pratique des affaires.", "En outre, à chaque achat sur le Site, il vous sera demandé de confirmer votre acceptation des présentes Conditions Générales de Vente en vigueur à la date de passation de votre commande. Lesdites conditions générales sont visualisables avant et au moment où il vous est demandé de confirmer que vous les acceptez. Pour matérialiser votre acceptation, vous devrez cocher la case « J’accepte les Conditions Générales de Vente (nouvelle fenêtre), et consens au traitement de mes données, conformément à la Politique de confidentialité d’Hermès. ». Vous pouvez consulter la Politique de confidentialité d’Hermès à tout moment en cliquant sur le lien intitulé « Données Personnelles ».", "HERMÈS SELLIER dispose de matériaux non utilisés provenant de ses différents sites de production de sociétés du Groupe Hermès tels que notamment du cuir, des métaux (précieux ou non), du cristal, de la porcelaine, de l’émail, des matières textiles et/ou des produits revêtus de la marque Hermès manufacturés voués à la destruction constituée de l’une de ces matières (ci-après désignés les « **Matières** »). Dans le cadre d’une activité dénommée « petit h », au sein du groupe Hermès, les Matières seront proposées à des artistes qui collaboreront avec des artisans représentants les divers savoir-faire du groupe Hermès et cela dans la perspective de la création et la fabrication de produits (ci-après les \"**Produits « petit h »**\"). Afin de distinguer les Produits « petit h » des autres produits en collection, les Produits « petit h » sont marqués avec un symbole spécifique.", "Pour toute question relative aux Produits et à vos commandes, vous pouvez contacter notre service clients (ci-après le \"**Service Clients**\") en cliquant sur le lien \"Nous contacter\" ou par téléphone au +33 (0)1 40 17 47 00, du lundi au samedi (hors jours fériés), de 10h à 19h.", "Le Site permet de commander, en ligne via internet, auprès de la société HERMÈS SELLIER, une sélection de Produits pour un retrait ou une livraison dans les conditions précisées à l’article 8.1 « Zone de livraison et de retrait ».", "Vous pouvez également commander par téléphone en contactant notre Service Clients.", "Le Site ne permet pas de passer des commandes spéciales qui consistent notamment en la création d’un Produit n’existant pas ou plus dans la collection Hermès, ou en l’adaptation/modification d’un Produit issu des collections Hermès par HERMÈS SELLIER. Les présentes Conditions Générales de Vente ne s’appliquent donc pas aux commandes spéciales. Pour toute commande spéciale, nous vous remercions de prendre contact avec notre Service Clients en cliquant sur le lien « service clients » ou par téléphone au +33 (0)1 40 17 47 00, du lundi au samedi (hors jours fériés), de 10h à 19h.", "Toutefois, les présentes Conditions Générales de Vente s’appliqueront à tout achat de produits personnalisés à votre demande (cf. article 4.2 ci-dessous).", "*4.1 Dispositions spécifiques à la Précommande*", "La précommande désigne la possibilité pour le client de réserver certains Produits signalés sur le Site avant leur date de sortie et notamment l’Apple Watch (ci-après la « **Pré-commande** » ou le « **Produit précommandé** »).", "*4.2 Dispositions spécifiques à la Personnalisation*", "La personnalisation désigne la possibilité pour le client d’adapter ou de personnaliser certains Produits issus des collections Hermès (ci-après la « **Personnalisation** » ou le « **Produit personnalisé** »).", "*4.3 Disponibilité des Produits*", "Les offres de Produits sont valables dans la limite des stocks disponibles. En effet, au moment de la validation de la commande, il peut exister une différence entre le stock disponible informatiquement et le stock physique existant (par exemple en cas de commandes simultanées d’un même produit par plusieurs clients). La vente est donc conditionnée à la disponibilité des Produits en stock. Par ailleurs, Hermès se réserve la propriété des Produits jusqu’au paiement des Produits conformément aux dispositions de l’article 7 ci-dessous.", "La date de disponibilité d’un Produit précommandé sera expressément indiquée sur la fiche produit. En cas de modification de la date de disponibilité, vous serez immédiatement informé par email et/ou sur votre compte client.", "Dans l'éventualité d'une indisponibilité de Produit après passation de votre commande, nous vous en informerons par e-mail ou par téléphone dans les meilleurs délais, en vous proposant soit de commander un autre Produit présenté sur le Site en remplacement, soit d'annuler votre commande.", "HERMÈS SELLIER n'encourt aucune responsabilité en cas de rupture de stock ou d'indisponibilité des Produits.", "HERMÈS SELLIER se réserve le droit de changer à tout moment et sans préavis les Produits proposés sur le Site et/ou par téléphone.", "Afin d'assurer une meilleure qualité de service et de disponibilité de nos Produits auprès de l'ensemble de ses clients, HERMÈS SELLIER se réserve le droit de limiter la quantité de Produits pouvant être achetés par un client, ce en conformité avec les dispositions applicables en la matière et notamment celles de l'Article L. 121-11 du Code de la Consommation.", "*5.1. Procédure de commande sur le Site*", "5.1.a) Sélection des Produits", "À tout moment, vous pouvez ajouter des Produits à votre sélection en cliquant sur « Ajouter au panier ».", "Vous pouvez consulter votre sélection en cliquant sur « Panier » dans le menu en haut à droite où apparaîtront : la(les) photo(s) de(s) Produit(s), ses coloris et référence(s), la(les) quantité(s) choisie(s), son (leurs) prix unitaire(s) et le sous-total de la sélection.", "5.1.b) Identification", "Après avoir sélectionné le(s) Produit(s), cliquez sur « Commander » pour démarrer le processus de commande.", "Un compte client est requis pour pouvoir passer une commande sur le Site :", "Si vous avez déjà un compte client, vous devrez vous identifier à cette étape en saisissant votre mot de passe.", "Si vous n'avez pas encore de compte, vous serez invité à en créer un en confirmant votre adresse e-mail et en créant un mot de passe plus tard.", "Vos identifiants et mots de passe sont strictement personnels, en conséquence vous vous engagez, à conserver ces derniers en toute sécurité et à ne jamais les communiquer à des tiers. En cas de perte, vol ou de toute utilisation frauduleuse de votre compte client, vous vous engagez à informer HERMES SELLIER immédiatement.", "La création d'un compte vous permet de :", "suivre vos livraisons et consulter l'historique de vos commandes ;", "retourner ou échanger des Produits ;", "ajouter ou modifier vos adresses de livraison et de facturation pour vos prochaines commandes ;", "gérer vos abonnements à la newsletter d’Hermès.", "Sauf preuve contraire apportée par le client, les données enregistrées par le Site constituent la preuve de la nature, du contenu et de la date de l'ensemble des transactions passées entre HERMÈS SELLIER et ses clients. En cas de conflit entre HERMÈS SELLIER et l'un de ses clients sur une transaction effectuée sur le Site, les données enregistrées par HERMES SELLIER sont considérées comme preuve valable du contenu de la transaction, sauf preuve contraire apportée par le client. Vous pouvez à tout moment faire désactiver votre compte en envoyant un e-mail au Service Clients en cliquant sur le lien « Nous contacter ».", "*5.2. Validation des commandes passées sur le Site*", "5.2.a) Validation du mode de livraison", "Vous devrez d’une part valider votre mode de livraison et d’autre part compléter les informations de livraison nécessaires à la bonne expédition de votre commande : pays d’expédition, civilité, prénom, nom, téléphone, adresse de livraison (ou le magasin auquel vous souhaitez retirer votre commande, si le pays de livraison sélectionné dispose de magasins offrant ce service - cf. Article « 8.1 Zone de livraison et de retrait ») et toute autre information requise pour traiter votre commande. Une fois cette étape terminée, cliquez sur « Continuer ».", "5.2.b) Validation du paiement de la commande", "Vous pourrez reprendre votre adresse de livraison comme adresse de facturation ou en saisir une autre. Vous serez ensuite invité à sélectionner un mode de paiement (cf. Article « 6. Prix – Moyens de Paiement acceptés ») et à saisir les informations y afférant. À la fin du processus de commande décrit ci-dessus et après avoir accepté l'intégralité des présentes Conditions Générales de Vente et d'Utilisation et la Politique de Confidentialité du Site, cliquez sur le bouton « Payer ». Pour confirmer un Produit nécessitant un délai d’expédition allongé, vous devez en outre autoriser HERMÈS SELLIER à enregistrer vos coordonnées bancaires, jusqu’à l’expédition dudit produit et pour une durée maximale de 2 mois, aux fins de procéder au débit de votre compte lors de l’expédition de votre commande. Vous devez bien vérifier l'exactitude de votre sélection avant de confirmer votre commande. Si tous les efforts sont faits pour assurer que la couleur et le motif des Produits dont les photos sont affichées sur le Site soient fidèles aux Produits originaux, des variations peuvent intervenir, notamment en raison des limitations techniques de rendu des couleurs sur vos équipements informatiques. HERMÈS SELLIER ne peut être tenu responsable d'erreurs ou d'inexactitudes non substantielles des photographies ou des représentations graphiques des Produits figurant sur le Site. En cas de questions sur les Produits, vous pouvez contacter notre Service Clients. Pour plus d'informations concernant les modalités de paiement (devises, modes de paiement acceptés etc.), veuillez vous référer à l’article ci-dessous « 6. Prix – Moyens de Paiement acceptés ». Une fois terminée, votre commande est transmise à HERMÈS SELLIER pour traitement. Le contrat de vente sera formé une fois que nous aurons reçu votre commande. Nous procéderons à l’expédition de votre Produit sous réserve de la disponibilité du Produit acheté (tel que prévu ci-dessus) et du paiement effectif du Produit.", "HERMÈS SELLIER se réserve le droit de ne pas accepter une commande d'un client avec lequel elle est en litige pour une commande antérieure, ou si HERMÈS SELLIER estime raisonnablement que ce client a enfreint les présentes Conditions Générales ou qu'il s'est engagé dans une activité frauduleuse, ou pour tout autre motif légitime.", "5.2.c) Récapitulatif de la commande", "Un récapitulatif de votre commande vous sera ensuite adressé par e-mail (« Votre commande Hermès »). Ce récapitulatif fera figurer le montant total de la commande, les informations relatives au coût et au délai de livraison, les caractéristiques essentielles, la quantité et le prix des Produits achetés. Nous vous conseillons de conserver ce récapitulatif sur un support électronique. Vous recevrez ensuite un e-mail de confirmation d'expédition de votre commande avec votre facture électronique en pièce jointe.", "Nous mettons tout en œuvre pour que nos communications vous soient transmises dans les meilleurs délais. Nous vous conseillons de vérifier votre dossier \"Spam\" si vous n'avez pas reçu l’e-mail de confirmation d’expédition.", "En application de l'article L213-1 du Code de la Consommation, lorsqu'une commande porte sur un montant égal ou supérieur à 120 Euros, HERMÈS SELLIER conserve l'écrit qui constate le contrat conclu entre HERMÈS SELLIER et un client par voie électronique pendant un délai courant à compter de la conclusion du contrat jusqu'à la date de livraison du bien et pendant une durée de dix ans à compter de celle-ci (en conformité avec le décret 2005-137 du 16 février 2005). Vous disposez alors d'un accès à ce document à tout moment, sur demande effectuée auprès du Service Clients après justification de votre identité.", "*5.3. Procédure de commande par téléphone*", "Vous pouvez commander un Produit en appelant notre Service Clients (cf. section \"3. Modalités de commande\"). Pour passer une commande, vous devrez fournir les informations suivantes (\"**Détails de la commande**\") :", "Informations du Produit : le nom et/ou le numéro de référence du produit demandé, la quantité requise et, le cas échéant, la couleur, la taille, le matériau, la finition et toute autre information d'identification dont nous avons besoin ;", "Données personnelles : vos titre, prénom, nom, numéro de téléphone, adresse électronique, adresse de livraison et, le cas échéant, l'adresse de facturation.", "Nous vous indiquerons si le Produit demandé est disponible et, si c'est le cas, le prix d'achat du produit, la date estimée de collecte ou de livraison et les frais de livraison éventuels. Veuillez vous assurer que les informations de livraison que vous fournissez sont correctes. Des informations erronées pourront entraîner un retard ou la perte de votre commande. HERMÈS SELLIER ne sera pas responsable du remplacement ou du remboursement si les informations que vous avez fournies sont incorrectes.", "Si vous choisissez de poursuivre la commande, vous recevrez un e-mail ou un message texte (selon le mode de communication choisi) contenant un lien vers une plateforme de paiement externe. Il vous suffit de cliquer sur le lien pour être redirigé vers la plateforme de paiement où vous trouverez le détail de la commande et du prix d'achat (\"**Informations de la commande**\"). Avant d'effectuer le paiement, vous devez vérifier l'exactitude des Informations de la commande. Le lien de paiement sera valide 30 minutes après envoi.", "Concernant le mode de paiement accepté, vous pouvez vous référer à l'article 6 \"Prix - Modes de paiement acceptés\", étant précisé que nous ne sommes pas en mesure d'accepter les paiements PayPal et Apple Pay pour les commandes par téléphone.", "Une fois que vous aurez confirmé les données de la commande, fourni, et accepté les présentes Conditions Générales de Vente et notre Politique de confidentialité, vous pourrez procéder au paiement de la commande en cliquant sur le bouton \"Payer\". HERMÈS SELLIER n'aura accès à aucune donnée bancaire.", "Une fois le paiement effectué, vous recevrez un récapitulatif de la commande. Nous vous recommandons de conserver cet e-mail. HERMÈS SELLIER traitera alors votre commande.", "Le contrat de vente sera formé une fois que vous aurez passé votre commande. Nous expédierons votre Produit sous réserve de la disponibilité du Produit acheté (comme prévu à l'article 4) et du paiement effectif du Produit. Vous recevrez un courriel de confirmation d'expédition lorsque votre commande sera expédiée.", "Les données de Commande collectées par HERMÈS SELLIER constituent la preuve de l'ensemble des transactions passées entre HERMÈS SELLIER et ses clients. En cas de litige entre HERMÈS SELLIER et l'un de ses clients relatifs à une transaction effectuée sur le Site, les Données de Commande collectées par HERMÈS SELLIER seront considérées comme la preuve irréfragable du contenu de la transaction.", "*5.4. Factures*", "Votre facture sera envoyée par HERMES SELLIER dans un e-mail de confirmation d'expédition. Nous faisons tout notre possible pour que nos communications vous parviennent en temps utile. Toutefois, il est possible que certains e-mails soient qualifiés de spam. Par conséquent, nous vous conseillons de vérifier votre dossier de spam si vous n'avez pas reçu votre e-mail de confirmation d'expédition. Vous pouvez également télécharger vos factures électroniques dans la section « Vos commandes » de votre compte personnel. Un compte client est créé automatiquement pour chaque commande. Pour avoir accès à vos factures électroniques, vous devez vous connecter sur votre compte. Si vous ne vous êtes encore jamais connecté, vous pouvez cliquer sur l'email de confirmation du compte pour procéder à la création d'un mot de passe ou vous pouvez créer un mot de passe directement sur le site en cliquant sur « mot de passe oublié ». Si vous souhaitez recevoir une version imprimée de votre facture, vous pouvez en faire la demande expresse auprès de notre Service Clients, dans un délai maximum d'un (1) mois à compter de l'expédition de votre commande.", "*6.1. Prix*", "Les prix des Produits sont indiqués en Euros, toutes taxes comprises. En dehors des cas de remboursement réalisé (i) dans le cadre de l’exercice du droit de rétractation ou pour (ii) défaut de conformité et vices cachés, HERMÈS SELLIER ne remboursera pas la TVA appliquée sur les achats effectués sur le Site (même dans le cas où l'acheteur, après réception, réexpédie les Produits à destination d'un pays tiers).", "Les Produits sont facturés sur la base des tarifs affichés sur le Site au moment de la passation de votre commande, sous réserve de disponibilité.", "Toutes les commandes sont payables en Euros et doivent être réglées au moment de la passation de votre commande. En cas d'indisponibilité de certains Produits commandés (cf. Article 4 « Disponibilité des Produits »), seuls le prix et les frais de transport relatifs aux Produits disponibles seront débités.", "*6.2. Moyens de paiement acceptés*", "6.2.a) Paiement par carte de crédit ou carte bancaire", "Les cartes de crédit et cartes bancaires acceptées sont : Visa®, MasterCard®, American Express®, Carte Bleue®, JCB®, CUP®. Les paiements par carte bancaire sont authentifiés et sécurisés grâce au système 3D Secure. Ce dispositif est également connu sous les noms de « Verified by Visa® », « MasterCard® SecureCode » ou « American Express SafeKey® ». Lors du paiement, la banque demande des informations personnelles à l'internaute afin de vérifier l'identité du porteur de la carte et de valider la transaction.", "*Comment payer avec 3D Secure sur Hermes.com ?*", "Après la validation de vos coordonnées bancaires (numéro de carte, date d'expiration et cryptogramme), une nouvelle page va s'afficher sur laquelle vous devrez saisir les informations personnelles demandées par votre banque. Ces informations peuvent être :", "la réponse à une question personnelle ;", "un mot de passe que vous avez choisi au préalable ;", "un code envoyé par SMS,", "votre date de naissance...", "Une fois le code 3D Secure saisi et validé par votre banque, votre commande est finalisée. Vous recevrez alors un e-mail de confirmation. L'authentification est propre à chaque banque. Pour toute question concernant votre code 3D Secure, nous vous invitons à contacter directement votre banque. L'expédition de votre commande ne peut avoir lieu qu'après vérification de votre mode de paiement et réception de l'autorisation de débit de votre carte. Le débit de votre compte interviendra au moment de l’expédition de votre Commande, à l’exception des produits personnalisés et des précommandes. Dans ce cas, votre compte sera débité au moment du passage de la Commande.", "6.2.b) Paiement par Paypal", "Nous acceptons les paiements réalisés par Paypal (sauf pour les commandes par téléphone, les Précommandes et les Personnalisations).", "Si vous choisissez l'option de paiement Paypal, vous serez automatiquement redirigé(e) vers la plate-forme Paypal. Si vous ne disposez pas d'un compte PayPal, vous pourrez en créer un à cette occasion. Après validation de votre commande avec Paypal, vous serez redirigé(e) vers la page de confirmation de Hermes.com.", "6.2.c) Paiement par Apple Pay", "Nous acceptons les paiements réalisés par Apple Pay (sauf pour les commandes par téléphone et en cas d’échanges). Ce moyen de paiement est disponible à partir des appareils Apple sur lesquels vous avez renseigné vos informations dans l’application de paiement Apple Pay.", "Lorsque vous sélectionnez « ajouter au panier », l’option Apple Pay apparait sur la page du produit ajouté. Vous devrez sélectionner l’encart de paiement Apple Pay puis accepter (i) les Conditions Générales de Vente d’Hermès, (ii) qu’un compte client soit automatiquement créé si vous n’en disposez pas, à l’aide des informations que vous avez renseignées sur votre compte Apple, ainsi que la Politique de confidentialité d’Hermès. Pour plus d’informations, veuillez-vous référer à notre Politique de confidentialité.", "Nous vous invitons à bien vérifier que les informations liées à votre compte Apple ne sont pas erronées, notamment l’adresse de livraison renseignée, avant de confirmer votre paiement. HERMÈS SELLIER ne sera pas responsable du remplacement ou du remboursement du produit si les informations fournies sur votre compte Apple sont incorrectes. Ensuite, vous devrez confirmer votre commande avec la fonctionnalité Touch ID ou en renseignant l’identifiant et le mot de passe de votre compte Apple.", "Après validation de votre commande, vous serez redirigé(e) vers la page de confirmation de Hermes.com.", "Si vous disposez d’un compte client Hermès, votre commande sera directement rattachée à votre compte.", "Si vous ne disposez pas d'un compte client Hermès, vous recevrez un email vous confirmant la création de votre compte. Un lien vous sera alors proposé pour personnaliser le mot de passe de votre compte client.", "6.2.d) Avoirs et cartes cadeaux", "Les avoirs délivrés par les magasins Hermès et/ou les cartes cadeaux émises par les magasins Hermès ne peuvent être utilisés pour acheter des Produits présentés sur le Site.", "Les Produits commandés demeurent la propriété d'HERMÈS SELLIER jusqu'au complet encaissement du prix par HERMÈS SELLIER. En revanche, vous assumez les risques (notamment de perte, de vol ou de détérioration) liés aux Produits livrés à compter de leur livraison à l’adresse indiquée lors de la commande ou dès leur collecte en cas de retrait en magasin.", "*8.1. Zone de livraison et de retrait*", "8.1.a) Livraison à une adresse postale", "Les Produits achetés sur le Site et/ou par téléphone ne peuvent être livrés qu’en France métropolitaine île de Corse incluse (à l'exclusion de la Guadeloupe, la Martinique, la Guyane, la Réunion, Mayotte, la Nouvelle-Calédonie et les Terres australes et antarctiques françaises), dans la Principauté de Monaco, en Allemagne (à l'exclusion de l'île d'Helgoland et le territoire de Busingen), en Belgique, au Luxembourg, aux Pays-Bas (à l'exclusion des Antilles Néerlandaises et d'Aruba), en Espagne, (à l'exclusion des îles Canaries, Ceuta et Melilla), au Portugal (à l'exclusion des îles Açores et Madère), en Italie (à l'exclusion de Livigno, Campione d'Italia et les eaux nationales du lac de Lugano), en Irlande, en Autriche (à l'exclusion des communes de Jungholz et Mittelberg), en République Tchèque, en Finlande (à l'exclusion des îles Aland), au Danemark (à l'exclusion du Groenland et des îles Féroé), en Suède et en Pologne (ci-après la « Zone de Livraison »). Il est impossible de passer une commande pour toute adresse de livraison située en dehors de cette Zone de livraison. Pour des raisons, notamment de sécurité, HERMÈS SELLIER ne traitera aucune commande pour laquelle une poste restante, une boîte postale est fournie. Les livraisons à destination de sociétés de réexpédition (forwarding companies) sont exclues. Les Produits sont expédiés à l'adresse de livraison que vous avez indiquée au cours du processus de commande. La batterie externe Volt’H ne peut être livrée qu’en Allemagne, Italie, Suisse, Espagne, Irlande et Luxembourg. Nous nous réservons le droit de demander une signature et une pièce d'identité valide à la livraison (par exemple, passeport ou permis de conduire). Concernant les envois CHRONOPOST (services Express) la livraison s’effectue obligatoirement sur présentation d’un code sécurisé à 6 chiffres à communiquer au livreur le jour de la livraison. Sans ce code, le livreur ne pourra pas remettre le colis au destinataire et celui-ci sera déposé en instance en point de retrait. Les envois CHRONOPOST (service Sameday) sont proposés en Île-de-France sous réserve que les articles commandés et le code postal de livraison soient éligibles. La livraison s'effectue obligatoirement au destinataire indiqué sur la commande et nécessite une remise en main propre contre signature.", "8.1.b) Retrait en magasin Hermès", "Il vous est possible de retirer en magasin votre commande effectuée sur le Site et/ou par téléphone. Ce service est offert et est actuellement proposé uniquement dans certains magasins. Lors du processus de commande, vous pourrez vérifier si le magasin choisi est éligible à l’option de retrait en magasin.", "Vous pourrez désigner une autre personne pour le retrait de votre commande en magasin (cf. article « 8.3 Délais de livraison et de retrait »).", "Le service de retrait en magasin n'est pas disponible pour le vélo « Le Flâneur », les papiers-peints et le mobilier.", "*8.2. Frais de livraison*", "**Livraisons (conditions applicables sous réserve de la disponibilité des services d’expédition suivants au moment de l’achat) :** Les frais d'expédition sont les suivants : **Livraisons vers la France et la Principauté de Monaco :** Les frais de port standard sont offerts pour toute commande Colissimo, ainsi que pour les livraisons CHRONOPOST - Express. **Livraison à Paris et Ile de France :** Les frais de port pour les livraisons CHRONOPOST – Sameday sont les suivants : • 25 € pour une commande d’un montant inférieur ou égal à 1500 € • Offerts pour une commande d’un montant supérieur à 1500 € **Livraisons vers la Belgique, le Luxembourg, les Pays-Bas, l'Espagne et la Suède :** • La livraison via FedEx Standard (décrite à l’article 8.3.b) est sera offerte. • Le service FedEx Express (décrite à l’article 8.3.b) sera facturé 10,00 €. **Livraison en Allemagne, Portugal, Italie, Irlande, Autriche, République Tchèque, Finlande, Danemark et Pologne :** • UPS Standard : livraison offerte • Le service UPS Express Saver (décrit à l’article 8.3) sera facturé 10,00 € • Le service UPS Express (décrit à l’article 8.3) sera facturé 15,00 € Livraisons spécifiques : Les frais de livraison d’un vélo « Le Flâneur » s’élèvent à 150 €. Le transport est réalisé par un transporteur spécifique sur rendez-vous. Le Service Clients vous contactera afin de convenir d’un rendez-vous de livraison. Les frais de livraison pour le mobilier/les luminaires s'élèvent à 6 % de la commande sans excéder 5 000 €.", "*8.3. Délais, modalités de livraison et de retrait en magasin*", "Lors de la commande, nous vous communiquerons le délai de livraison qui sera confirmé dans la confirmation d’expédition de la commande. Le délai de livraison indiqué ci-dessous court à partir de l’e-mail d’expédition de votre commande, ce délai pourra être allongé en cas de circonstances exceptionnelles.", "Toute commande effectuée un jour non ouvré entrainera le report dudit délai de livraison au prochain jour ouvré.", "HERMÈS SELLIER se réserve toutefois la possibilité de fractionner les livraisons. Dans ce cas, le débit de votre carte de crédit ou de paiement sera fractionné de la même façon pour correspondre au prix des Produits effectivement expédiés et les frais de transport ne seront facturés que pour un seul envoi conformément aux indications figurant dans votre récapitulatif de commande.", "Les commandes incluant un Produit personnalisé sont soumises à des délais de livraison spécifiques, ces derniers seront communiqués au moment de la commande.", "Hermès fera tout son possible pour respecter les délais de livraison prévus ci-dessous. En cas d’évènement indépendant de notre volonté entraînant un retard de livraison, nous vous informerons dans les meilleurs délais. Vous pourrez soit demander une nouvelle date de livraison, soit annuler votre commande et recevoir le remboursement.", "Toute modification des modalités de livraison doit être faite via l’application mise à disposition ou le site internet de notre transporteur. A défaut, Hermès ne pourra pas être tenu responsable en cas de non-respect des modalités de livraison prévues ci-après.", "Hermès ne sera pas responsable en cas de non-respect des délais (retard de livraison, impossibilité de livraison, renvoi des Produits à Hermès, etc.) résultant du caractère erroné et/ou incomplet des indications fournies par vos soins en vue de la livraison et/ou d’une absence de votre part au moment de la livraison.", "*8.3.a) Livraisons en France et dans la Principauté de Monaco*", "8. 3. a) (i) Livraisons en France et dans la Principauté de Monaco :", "Les délais du service CHRONOPOST - Express sont de :", "deux (2) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ;", "trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré.", "Les délais du service Colissimo sont de :", "deux (2) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ;", "trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré.", "Concernant la Corse, les délais du service CHRONOPOST Express et COLISSIMO Standard sont de trois (3) jours ouvrés pour toute commande validée un jour ouvré.", "8. 3. a) (ii) Livraisons à Paris et Ile de France :", "Les délais du service CHRONOPOST – Sameday : Pour toute commande éligible passée et validée avant 14 heures, la livraison s'effectue le jour même entre 18h et 21h30, du lundi au samedi (hors jours fériés). Un appel téléphonique vous sera adressé 15 minutes avant l'arrivée du livreur. La livraison s'effectue obligatoirement au destinataire indiqué sur la commande, avec remise en main propre contre signature. En cas d'absence lors de la présentation du colis, une nouvelle tentative de livraison sera effectuée le lendemain entre 18h et 21h30, précédée d'un appel téléphonique 15 minutes avant. Notre service client est disponible jusqu'à 19h. Au-delà de cet horaire, notre partenaire Chronopost prend le relais et reste à votre disposition au 01 41 84 48 93 jusqu'à 21h30.", "*8.3.b) Livraisons vers le la Belgique, le Luxembourg, les Pays-Bas, l'Espagne et la Suède :*", "Les délais du service FedEx® Express sont de :", "un (1) à deux (2) jours ouvrés pour toute commande passée et validée avant treize (13h) heures un jour ouvré ;", "deux (2) à trois (3) jours ouvrés pour toute commande passée et validée après treize (13h) heures un jour ouvré. Les jours ouvrés, pour les livraisons assurées par Fedex Express comprennent les jours du lundi au samedi, hors jours fériés. Les commandes incluant un parfum nécessiteront un (1) jour ouvré supplémentaire.", "Les délais du service FedEx® Standard sont de :", "cinq (5) à six (6) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ;", "six (6) à sept (7) jours ouvrés pour toutes les commandes passées et validées après treize (13) heures un jour ouvré. Les jours ouvrés, pour les livraisons assurées par FedEx Standard, comprennent les jours du lundi au samedi, hors jours fériés.", "*8.3.c) Livraisons en Allemagne, au Portugal, en Italie, en Irlande, en Autriche, en République tchèque, en Finlande, au Danemark et en Pologne :*", "Les délais du service UPS Standard sont de :", "cinq (5) à six (6) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ;", "six (6) à sept (7) jours ouvrés pour toutes les commandes passées et validées après treize (13) heures un jour ouvré.", "Les délais du service UPS Express Saver sont de :", "un (1) à deux (2) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ;", "deux (2) à trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré.", "Les délais du service UPS Express sont de :", "un (1) à deux (2) jours ouvrés pour toutes les commandes passées et validées avant treize (13) heures un jour ouvré ;", "deux (2) à trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré. Dans le cadre de ce service, la livraison est garantie avant midi.", "Les commandes incluant un parfum nécessiteront un (1) jour ouvré supplémentaire.", "*8.3.d) Retrait en magasin*", "Un e-mail vous sera envoyé lorsque votre commande sera disponible en magasin.", "Pour un retrait dans un magasin Hermès en France, vos Produits seront disponibles sous :", "un (1) à deux (2) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré;", "deux (2) à trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré.", "Toute commande à retirer hors France incluant au moins un parfum nécessitera un délai de livraison de soixante-douze (72) heures.", "Afin de récupérer votre commande, veuillez vous présenter à un vendeur lors de votre arrivée en magasin, avec :", "l’e-mail vous informant de la disponibilité de votre commande (imprimé ou sur l’écran de votre téléphone) ;", "et votre pièce d’identité.", "Si vous avez choisi un retrait par une autre personne, cette dernière devra se présenter à un vendeur avec :", "l’e-mail vous informant de la disponibilité de la commande ;", "une procuration écrite de votre part lui donnant le droit de récupérer votre commande ;", "une copie de votre pièce d’identité ;", "et sa pièce d’identité. Vous disposez de deux (2) semaines pour récupérer votre commande et ce, à partir de la réception de l’e-mail vous informant de sa disponibilité en magasin. A défaut, HERMÈS SELLIER se réserve le droit d’annuler la commande et de procéder au remboursement de celle-ci.", "Veuillez noter qu’il n’est pas possible de procéder au retrait en magasin du vélo « Le Flâneur », des produits des catégories mobilier et luminaire et des Produits personnalisés. Le service de retour en magasin n'est pas disponible pour ces Produits. Pour toute question, veuillez contacter notre Service Clients.", "Tout défaut ou retard de livraison, ou de mise à disposition de vos Produits en magasin, supérieur aux délais de livraison mentionnés à l’article 8.3 doit être signalé auprès de notre Service Clients dans les meilleurs délais.", "En cas de non-respect du délai de livraison, vous pouvez mettre en demeure HERMÈS SELLIER de procéder à la livraison dans un délai supplémentaire raisonnable. A défaut de livraison à l’issue de ce délai supplémentaire, vous pouvez annuler la commande par écrit. Vous pouvez cependant en cas de non-respect du délai de livraison, et sans délai supplémentaire, annuler immédiatement la commande dans les conditions de l’article L. 216-6 du code de la consommation, si vous nous avez indiqué que le respect du délai de livraison est une condition essentielle de votre achat.", "HERMÈS SELLIER sera alors tenu de vous rembourser la totalité des sommes versées, au plus tard dans un délai de quatorze (14) jours suivant la date de dénonciation du contrat de vente. Si vous recevez néanmoins le Produit après avoir utilisé cette faculté, vous devrez le retourner selon les modalités de retour prévues à l’article 11 ci-après.", "Vous devez vérifier la conformité des Produits au moment de la livraison et indiquer, si possible sur le bon de livraison, sous forme de réserves manuscrites accompagnées de votre signature les éventuelles anomalies constatées (paquet ouvert, produit endommagé etc.).", "Vous devez ensuite contacter le Service Clients (cf. Article 3). En cas de non-conformité des Produits achetés ou s'ils ne vous donnent pas satisfaction, vous pouvez les retourner ou en demander l'échange ou le remboursement dans les conditions prévues aux articles 10 « Droit de rétractation » et 11 « Modalités de retour, d’échange et de remboursement ».", "Dans le cas d’une livraison CHRONOPOST, celle-ci s’effectue obligatoirement en main propre sur présentation d’un code PIN à 6 chiffres. Le code sécurisé ne doit en aucun cas être communiqué à distance au livreur en charge de votre colis.", "*10.1. Droit et délai de rétractation*", "Vous disposez d’un droit de rétractation légal que vous pouvez exercer dans les conditions prévues par les articles L221-18 et L221-20 du Code de la consommation, si vous remplissez les conditions posées par ces dispositions, sans avoir à justifier de motifs et sans avoir à payer de pénalités.", "La politique générale de retour (pour demande de remboursement ou d'échange) d’HERMÈS SELLIER vous permet de vous rétracter dans un délai de trente (30) jours à compter de la date de livraison des Produits, sans avoir à justifier de motifs et sans avoir à payer de pénalité. Passé ce délai, vous ne pourrez plus exercer votre droit de rétractation.", "*10.2. Modalités d’exercice du droit de rétractation*", "Nous vous offrons la possibilité de remplir et transmettre votre déclaration de rétractation en ligne en vous connectant à votre compte client. Vous recevrez alors sans délai une confirmation de votre rétractation par email. Vous pouvez également adresser votre demande de rétractation en contactant notre Service Clients ou utiliser le modèle de formulaire de rétractation disponible en annexe des présentes Conditions Générales de Vente.", "*10.3. Restriction au droit de rétractation*", "Conformément à l'article L. 221-28 du Code de la consommation, votre droit de rétraction ne peut être exercé ni pour les commandes de (i) produits de parfumerie, maquillage, beauté qui ont été ouverts, descellés ou utilisés (y compris lorsque le film transparent extérieur a été retiré), pour des raisons d’hygiène, ni pour les (ii) Produits personnalisés.", "*10.4. Conséquence du droit de rétractation*", "Dans le cadre de l’exercice du droit de rétractation ou en cas de non-conformité du Produit, vous pouvez retourner le(s) Produit(s) acheté(s) en demandant l’échange ou le remboursement dans les conditions décrites à l’article 11 ci-dessous.", "*11.1. Auprès du site Hermes.com*", "11.1.a) Procédure de retour gratuit", "Les Produits doivent être retournés à partir d’un pays de la Zone de Livraison et selon les modalités exposées ci-dessous. Hermès Sellier ne sera pas responsable des pertes, dommages et/ou retards liés aux retours effectués à partir d’un pays situé en dehors de la Zone de Livraison (cf. article 8.1) et/ou ne respectant pas les modalités suivantes.** **Tous les éventuels frais supplémentaires (taxes et/ou droits de douane) et/ou les éventuelles formalités pour le déblocage à la douane pour un retour depuis un pays situé en dehors de la Zone de Livraison seront exclusivement à votre charge.", "Les Produits doivent être retournés dans leur état et emballage d'origine (la boîte orange et le carton d’expédition), accompagnés de leur facture d'achat ou d'une copie en cas de retour partiel.", "Les Produits portant un tag (NFC tag « Hermès Sellier ») doivent être retournés revêtus du Tag sans qu’aucune altération ou dommage n’y ait été apporté. En cas d’absence ou d’altération du Tag, aucun retour ni remboursement ne pourra être effectué.", "Le retour d'un Produit pour échange ou remboursement est gratuit. Pour ce faire, vous devez nous retourner les Produits par l'intermédiaire de nos transporteurs sélectionnés, dans un délai maximum de trente (30) jours à compter de votre notification de rétractation, en utilisant notre système d'étiquettes de retour prépayées. Connectez-vous à votre compte client et cliquez sur \" Retour ou échange d'articles \" dans la rubrique \" Vos commandes \".", "Pour organiser le retour de votre Produit, veuillez suivre les instructions communiquées dans la procédure de retour (cf. \"Retour ou échange d'articles\" dans la rubrique \"Vos commandes\") et/ou par e-mail qui vous permettront de :", "choisir les Produits à retourner ainsi que le motif du retour ;", "choisir le mode de retour : dépôt au point de collecte du transporteur (bureaux de La Poste pour les commandes livrées en France et à Monaco) ou retrait du colis à votre domicile sur prise de rendez-vous ; - télécharger et imprimer votre étiquette de retour prépayée.", "Veuillez-vous référer à l'article \"*11.1.e) (i) Conditions de retour applicables aux produits de parfumerie, maquillage, beauté*\" pour consulter les Produits non éligibles au système d'étiquette de retour prépayée. En cas de retour pour un remboursement et si vous avez choisi une livraison payante pour votre commande, le remboursement ne comprendra pas les frais d'expédition. En cas de retour pour échange, la livraison express (option payante) de la commande échangée sera offerte.", "Si vous ne pouvez pas ou ne souhaitez pas utiliser le service d’étiquettes de retour prépayées, veuillez contacter notre Service Clients qui enregistrera votre retour. Vous disposerez ensuite d’un délai maximal de trente (30) jours à compter de l’enregistrement du retour pour retourner votre colis à l’adresse communiquée par notre Service Clients.", "Dans ce cas, nous vous conseillons fortement de contracter l’assurance proposée par votre transporteur. Vous serez seul responsable du retour des Produits et HERMÈS SELLIER ne pourra pas être tenu responsable en cas de perte, dommage, envoi à une mauvaise adresse ou retard de livraison d'un Produit dont le retour ne sera pas effectué à l’aide du service d’étiquettes de retour prépayées proposé par HERMÈS SELLIER.", "Si vous ne pouvez pas ou ne souhaitez pas utiliser le service d’étiquettes de retour prépayées, nous nous engageons à vous rembourser les frais d'un service d'expédition standard avec suivi. Pour bénéficier de ce remboursement, veuillez contacter notre Centre de Relations Clients pour nous en informer et vous assister dans la procédure.", "En aucun cas, il ne sera possible de vous accorder un avoir électronique à utiliser sur le site Hermes.com, ni de vous délivrer un avoir en magasin.", "Les Produits achetés dans les magasins Hermès ne peuvent être échangés ou retournés via le Site.", "Si vous retournez le vélo \"Le Flâneur\", notre service clientèle facilitera la collecte du vélo par notre transporteur. Pour toute question, veuillez contacter notre Service Clients.", "11.1.b) Echange", "En cas de demande d'échange, veuillez préciser dans le champ dédié le(s) Produits(s) que vous souhaitez recevoir en échange de votre commande. Si vous souhaitez que le(s) produit(s) choisi(s) soi(en)t mis de côté pour vous, nous vous invitons à contacter notre Service Clients. Si le montant du ou des Produits choisi(s) en remplacement a une valeur supérieure au montant du ou des Produit(s) retourné(s), vous devrez payer la différence de prix par carte bancaire en utilisant notre service de paiement sécurisé. Veuillez noter que nous ne sommes pas en mesure d'accepter les paiements PayPal et Apple Pay pour le paiement de toute différence de prix suite à un échange. Si le montant du ou des Produit(s) choisi(s) en remplacement a une valeur inférieure au montant du ou des Produit(s) retourné(s), la différence de prix vous sera remboursée par HERMÈS SELLIER (étant rappelé que pour les cadeaux, seul le client ayant acheté le cadeau peut demander le remboursement et voir son compte bancaire recrédité). En cas de retour de votre commande pour un échange et si vous avez choisi une livraison payante avec notre partenaire UPS, la nouvelle expédition d'échange sera gratuite. En cas d'échange, les frais de transport de la première livraison seront remboursés, mais les frais de transport de la seconde expédition seront facturés en fonction du mode de livraison choisi. Veuillez noter que l’échange interviendra sous soixante-douze (72) heures ouvrées à compter de la réception du ou des produits.", "Par exception à ce qui précède, il ne pourra être procédé à aucun échange de produits mobiliers, tissus d’ameublement, papiers peints, luminaires, produits personnalisés.", "11.1.c) Remboursement", "En cas de demande de remboursement, ce dernier interviendra immédiatement compter de la réception du ou des Produit(s). Un e-mail de confirmation vous sera envoyé. Le remboursement, incluant les frais de livraison de la commande initiale, s’effectuera alors selon le même mode de paiement utilisé lors de la commande et sera effectué dans la même devise que celle utilisée au moment du règlement de sa commande. Veuillez toutefois noter que votre banque peut mettre jusqu’à dix (10) jours ouvrables pour effectuer un remboursement sur votre carte, selon les délais de traitement. Cela varie selon les émetteurs de carte, HERMÈS SELLIER n’est pas en mesure d’accélérer ce processus indépendant de notre volonté.", "11.1.d) Cadeaux commandés depuis le Site", "Les tiers bénéficiaires de cadeaux commandés depuis le Site pourront exclusivement échanger les Produits via la procédure de retour auprès du Site. En conséquence seul le client ayant acheté le cadeau pourra demander le remboursement dans le cadre du droit de rétractation (dans la mesure où seul le compte bancaire de la personne ayant commandé le produit pouvant être recrédité). Le cas échant, seul un échange pour un Produit d’une valeur équivalente ou supérieure (la différence de prix devant alors être acquittée par le tiers bénéficiaire du cadeau) est possible. Le tiers bénéficiaire devra contacter notre Service Clients qui enregistrera l’échange et enverra par e-mail l’étiquette de retour prépayée.", "11.1.e) Produits spécifiques commandés depuis le Site et commandes payées avec PayPal", "11.1.e) (i) Conditions de retour applicables aux produits de parfumerie, maquillage, beauté", "Les produits de parfumerie, maquillage, beauté ne doivent pas être ouverts et doivent être retournés dans leur emballage d’origine avec leur film transparent. En cas de retour d’un Produit livré défectueux ou endommagé, le client doit s’assurer que le flacon est toujours hermétique, dans la négative, il conviendra de contacter notre Service Clients.", "Le retour pour remboursement ou échange de parfums et de vernis à ongles n’est pas possible avec notre transporteur UPS, cette typologie de produits étant considérée comme une matière dangereuse. Pour retourner un parfum et/ou un vernis à ongles, vous pouvez contacter notre Service Client afin qu’il vous dirige vers la boutique la plus proche de votre adresse.", "11.1.e) (ii) Conditions de retour des « ceintures à composer »", "Si vous avez commandé une ceinture et une boucle grâce à la fonctionnalité « ceintures à composer », il ne sera pas possible de retourner ou échanger partiellement cet objet : vous devrez retourner le cuir avec la boucle.", "11.1.e) (iii) Conditions de retour applicables à l'Apple Watch HERMÈS & à l'Apple AirTag HERMÈS :", "Si vous avez commandé une Apple Watch HERMÈS et/ou un Apple AirTag HERMÈS, vous devrez retourner ou échanger cet objet en totalité. Pour l'Apple Watch HERMÈS, vous devrez retourner le boîtier avec les bracelets et pour l'Apple AirTag HERMÈS, vous devez retourner le AirTag avec son accessoire en cuir. Ces deux produits doivent être retournés dans leur emballage d'origine. Le numéro de série de l'article retourné doit être le même que celui figurant sur la facture originale. Le retour de ces articles en magasin doit se faire dans le même pays que l'adresse de livraison.", "11.1.e) (iv) Conditions de retour applicables aux chaussures HERMÈS", "Les chaussures HERMÈS doivent être essayées sur des surfaces propres, sèches et non abrasives pour éviter d'endommager irrémédiablement les semelles ou toute autre partie de la chaussure. Le non-respect de cette condition peut entraîner le refus du retour.", "11.1.f) Conditions de retour, échange et remboursement des commandes payées avec PayPal", "En cas de demande d'échange d'une commande payée avec PayPal, les détails de votre carte bancaire ou de crédit seront requis si le montant de la nouvelle commande est supérieur au montant de la commande initiale. Tout montant supplémentaire dû par rapport au montant de la commande initiale ne pourra être payé que par carte bancaire. Nous ne sommes pas en mesure d'accepter le paiement par PayPal pour le montant supplémentaire dû au titre d'une commande d'échange. Si le montant de la nouvelle commande est égal au montant de la commande initiale, vous n'aurez pas besoin de fournir vos informations de carte bancaire et aucun nouveau paiement ne sera nécessaire.", "Si vous demandez le remboursement d'une commande payée par Paypal, votre compte PayPal sera crédité du montant de la commande initiale.", "11.1.g) Conditions de retour, échange et remboursement des commandes payées avec Apple Pay", "En cas de demande d'échange d'une commande payée avec Apple Pay, et si le montant de la nouvelle commande est supérieur au montant de la commande initiale, seuls les paiements par carte bancaire seront acceptés. Les détails de votre carte bancaire seront requis sur la plateforme de paiement.", "Si vous demandez le remboursement partiel ou total d'une commande payée par Apple Pay, votre compte Apple Pay sera crédité du montant de la commande initiale.", "*11.2. Auprès des magasins Hermès*", "11.2.a) Pour les Produits livrés à une adresse postale", "Tout Produit acheté, ou reçu en cadeau, depuis le Site peut être échangé ou faire l'objet d'un crédit client valable un (1) an dans les trente (30) jours calendaires suivant la date de livraison, aux conditions suivantes :", "se rendre dans un magasin Hermès offrant l'échange des Produits. La liste des magasins Hermès offrant l'échange est accessible à l’adresse suivante : fr.stores.hermes.com ;", "les Produits rendus ou retournés doivent être dans leur état et emballage d'origine ;", "les Produits rendus ou retournés doivent être accompagnés de leur facture d'achat ou d'une copie en cas de retour partiel ;", "les frais de transport de la première commande d'un Produit acheté sur le Site ne vous sont pas remboursés lorsque vous renvoyez le Produit pour un échange ou crédit client à un magasin Hermès.", "Toutefois, le retour en magasin des Produits « petit h » n’est pas accepté, excepté au magasin de Sèvres, 17 rue de Sèvres à Paris (75006).", "Par ailleurs, les articles de la catégorie « sacs, bagages et petite maroquinerie » (ci-après les « **Sacs et Bagages** ») font l’objet d’une procédure d’échange spécifique. Aucun échange de Sacs et Bagages ne pourra avoir lieu contre un article d’une catégorie différente. A contrario, un article de prêt-à-porter ne peut pas être échangé contre un sac. Les avoirs peuvent être utilisés pour l’achat de Sacs et Bagages uniquement lorsque l’achat d’origine fait partie de cette même-catégorie et ne peuvent, en aucun cas, être utilisé pour l’achat d’un sac Kelly ou Birkin.", "Afin d'effectuer une demande de remboursement d'un Produit acquis auprès du Site en exercice de votre droit de rétractation, vous devez procéder comme indiqué ci-avant au paragraphe précédent « 11.1. Auprès du Site Hermes.com/fr/fr ».", "11.2.b) Pour les Produits retirés en magasin", "Pour tout retrait de commande en magasin, vous pouvez demander :", "un échange (produits Hermès en collection et/ou Produit « petit h », si retrait dans le magasin de Sèvres, 17 rue de Sèvres à Paris (75006) exclusivement) ou un crédit client valable un (1) an en magasin ; Les échanges de Sacs et Bagages en magasin sont soumis à la procédure d’échange spécifique établie ci-dessus à l’article 11.2 a).", "un remboursement (sauf dans le cas d’une commande reçue en cadeau). Le magasin se chargera de renvoyer vos objets à Hermes.com/fr/fr qui effectuera le remboursement sous quatorze (14) jours. Le remboursement sera effectué via le même moyen de paiement que celui utilisé pour passer votre commande.", "12.1. Garanties légales", "Les Produits vendus par HERMÈS SELLIER sont soumis aux conditions de garanties légales prévues par les articles L217-4 à L217-14 du Code de la Consommation ainsi que par les articles 1641 à 1648 du Code Civil, à l’exclusion de toutes autres garanties :", "Ces garanties légales s’appliquent indépendamment de la garantie commerciale visées à l’article 12.2.", "**Garantie légale de conformité (L217-4 à L217-14 du Code de la Consommation) :** **HERMÈS SELLIER vous livrera un Produit conforme au contrat et exempt de défauts de conformité lors de la remise dudit Produit, en ce sens que le Produit sera propre à l’usage habituellement attendu d’un bien semblable et qu’il présentera les caractéristiques décrites lors de la vente. HERMÈS SELLIER répond également des défauts de conformité résultant de l'emballage, des instructions de montage ou de l'installation lorsque celle-ci a été mise à sa charge par le contrat ou a été réalisée sous sa responsabilité. Cette garantie ne jouera qu’à la condition que vous en fassiez la demande dans un délai de deux ans à compter de la délivrance du bien. Les défauts de conformité qui apparaissent dans un délai de vingt-quatre (24) mois à compter de la livraison sont présumés exister au moment de la livraison, sauf preuve contraire.**", "Vous pouvez choisir entre la réparation et le remplacement du Produit sauf si l’un de ces choix est impossible ou entraine pour HERMÈS SELLIER un coût manifestement disproportionné auquel cas HERMES SELLIER pourra choisir l’autre solution. En outre, en cas de défaut grave de conformité, vous pouvez vous faire restituer le prix payé et rendre le Produit ou garder le Produit et vous faire restituer une partie du prix. La réparation, le remplacement ou le remboursement du Produit interviendront sans frais pour vous et ne font pas obstacle à l’allocation éventuelle de dommages et intérêts dans le cas où vous y auriez droit.", "**Garantie légale des vices cachés (art. 1641 à 1648 du code civil) :** **HERMÈS SELLIER vous remettra un Produit exempt de défauts cachés qui le rendraient impropre à l’usage auquel on le destine, ou qui diminuent tellement cet usage, que vous ne l’auriez pas acquis, ou n’en auriez donné qu’un moindre prix, si vous les aviez connus. Cette garantie ne jouera qu’à la condition que vous fassiez la demande dans un délai de deux (2) ans à compter de la découverte du vice et en tout cas dans un délai de cinq (5) ans à compter de la date de l’achat.**", "En cas de vice caché, vous aurez le choix de rendre le Produit et de vous faire restituer le prix et frais occasionnés par la vente ou de garder le Produit et de vous faire restituer une partie du prix. Dans tous les cas, il vous appartiendra de prouver que vous remplissez bien les conditions de la garantie.", "En cas de défaut de conformité et de vices cachés vous devrez nous retourner les Produits à HERMÈS SELLIER en contactant notre Service Clients.", "*12.2. Garantie commerciale*", "Certains Produits vendus sur le Site bénéficient d’une garantie commerciale qui s’ajoute aux garanties légales visées à l’article précédent. Le contenu et les modalités de cette garantie commerciale sont disponibles sur le Site dans l’onglet « Nous contacter » et dans la section FAQ liée à nos Produits, vous pouvez voir ces termes avant l’achat de tout Produit concerné par cette garantie.", "Tout Produit techniquement réparable bénéficie d’un service après-vente. Pour toute réparation, nous vous remercions de prendre contact avec notre Service Clients. Conformément à l’article L 111-3 al 1 du Code de la Consommation, HERMÈS SELLIER vous confirme qu’aucune période de disponibilité des pièces détachées indispensables à l’utilisation des Produits n’est garantie. HERMÈS SELLIER fera néanmoins ses meilleurs efforts pour satisfaire ses Clients en cas de demande d’une ou plusieurs pièces détachées.", "En aucun cas, la responsabilité d’HERMÈS SELLIER ne pourra être engagée pour tout dommage qui ne résulterait pas d’un manquement d’HERMÈS SELLIER à l’une de ses obligations.", "Les présentes Conditions Générales de Vente sont régies et interprétées conformément au droit français. En cas de contestation liée à l’application et/ou interprétation des présentes Conditions Générales de Vente, vous avez la possibilité de contacter notre Service Clients (cf. Article 3). Vous pouvez également recourir à une procédure de médiation conventionnelle ou à toute autre procédure de mode alternatif de règlement des différends. Conformément à l'ordonnance n°2015-1033 du 20 août 2015 et au décret d’application n°2015-1382 du 30 octobre 2015, tout différend ou litige dit de consommation, sous réserve de l'article L612-2 du Code de la Consommation, peut faire l'objet d'un règlement amiable par médiation auprès du CMAP – Centre de Médiation et d’Arbitrage de Paris. Pour soumettre un litige au médiateur, le client peut (i) remplir le formulaire sur le site internet du CMAP : www.cmap.fr onglet « vous êtes : un consommateur » (ii) envoyer sa demande par courrier simple ou recommandé au CMAP Médiation Consommation, 39 avenue Franklin D. Roosevelt, 75008 PARIS, ou (iii) envoyer un email à consommation@cmap.fr. Quel que soit le moyen utilisé pour saisir le CMAP, votre demande doit contenir les éléments suivants pour être traitée avec rapidité : vos coordonnées postales, email et téléphoniques ainsi que les nom et adresse complets d’HERMÈS, un exposé succinct des faits, et la preuve des démarches préalables auprès d’HERMÈS.", "En cas de contestation liée à l’exécution d’une commande, si vous êtes un consommateur final personne physique, vous avez la possibilité de recourir gratuitement à une procédure de médiation conventionnelle ou à toute autre procédure de mode alternatif de règlement des différends. Vous pouvez si vous le souhaitez, recourir au service de règlement des différends en ligne proposé par la Commission européenne conformément à l’article 14 du Règlement (UE) N°524/2013. Cette plateforme est accessible à l'adresse suivante : https://webgate.ec.europa.eu/odr/. Le recours à la médiation est un mécanisme alternatif qui ne constitue pas une condition préalable à l'exercice d'une action en justice.", "Si vous souhaitez faire valoir votre droit de rétractation - dans le respect des conditions prévues à l’article 10, vous avez la possibilité d’utiliser le formulaire ci-dessous :", "-------------------------------------------------------------------------------------------------------------- À l’attention de : Hermes.com France - Service Retours - 24, rue du Faubourg Saint-Honoré - 75008 Paris – France. Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien ou des biens suivants :", "Nom(s) et référence(s) de(s) l’article(s) :", "Commandé(s) le :", "Reçu(s) le :", "N° commande :", "Nom du client à l’origine de la commande :", "Adresse du client à l’origine de la commande :", "Signature du client en cas de notification du présent formulaire sur papier :", "Date :"] },
  cgu: { title: "Conditions Générales d'Utilisation", body: ["Dernière mise à jour : vendredi 12 septembre 2025", "Conditions Générales d'Utilisation du site Hermes.com", "Le site Hermes.com est édité et administré par HERMÈS SELLIER, société du Groupe HERMÈS (« HERMÈS »). HERMÈS SELLIER dont le siège social est situé au 24, rue du Faubourg Saint-Honoré, 75008 Paris, propose à la vente sur internet une sélection de produit Hermès.", "L'utilisation du site Hermes.com et les achats de produits proposés sur Hermes.com sont soumis aux présentes Conditions Générales d'Utilisation du site Hermes.com (« Conditions Générales d'Utilisation »).", "En utilisant le site Hermes.com, vous reconnaissez avoir lu, compris et accepté sans réserve les présentes Conditions Générales d'Utilisation. De même, en utilisant le site Hermes.com vous reconnaissez la Politique de Confidentialité du site Hermes.com (voir « Sécurité et Confidentialité »).", "Les présentes Conditions Générales d'Utilisation et la Politique de Confidentialité peuvent être mises à jour à tout moment. Les Conditions Générales d’Utilisation et la Politique de Confidentialité en vigueur au moment de l’utilisation du site Hermes.com sont celles qui vous sont opposables.", "Nous vous conseillons de vous tenir régulièrement informé des conditions en vigueur. Vous pouvez prendre connaissance à tout moment de la version des Conditions Générales d'Utilisation ou de la Politique de Confidentialité en vigueur en vous rendant dans la rubrique « Conditions Générales d'Utilisation» du site Hermes.com.", "Vous pouvez également télécharger les présentes Conditions Générales d'Utilisation en cliquant ici.", "La Politique de Confidentialité du site Hermes.com (voir « Politique de Confidentialité ») régit l'utilisation des informations personnelles communiquées à HERMÈS INTERNATIONAL sur ce site. HERMÈS INTERNATIONAL peut modifier sa Politique de Confidentialité à tout moment, comme prévu dans ce document.", "Le site Hermes.com n'est pas destiné aux enfants mineurs.", "L'ensemble des éléments (dessins, modèles, illustrations, images, bandes sonores, textes, logos, marques...) constitutifs du site Hermes.com est la propriété exclusive du Groupe Hermès ou de ses filiales. A l'exception des dérogations expressément prévue dans les Conditions Générales d'Utilisation, il vous est interdit de reproduire intégralement ou partiellement, par quelque procédé que ce soit, de distribuer, de publier, de transmettre, de modifier ou de vendre tout ou partie du contenu du site Hermes.com, ou de créer des œuvres dérivées à partir de celui-ci.", "La marque « Hermès », la marque figurative représentant un attelage, toutes les autres marques et logos liés à Hermès, déposés ou non, affichés sur le site Hermes.com, ainsi que le nom de domaine « Hermes.com » sont et demeureront la propriété exclusive du Groupe Hermès. Toute reproduction, distribution, transmission, modification ou utilisation de ces marques sans accord exprès et préalable du Groupe Hermès, pour quelque motif que ce soit, est interdite.", "Il vous est interdit de supprimer tout avis de droit d'auteur, de marque ou d'autres droits exclusifs du site Hermes.com ou de tout contenu qui y figure. Vous pouvez faire une seule copie des pages Internet publiées sur le site Hermes.com pour votre usage privé, personnel et non commercial, sous réserve que toute copie de ces pages Internet conserve toutes les mentions de « copyright » (droit d'auteur) et de droits exclusifs qui y figurent.", "HERMÈS vous offre, pour certains produits proposés sur le site internet www.hermes.com/fr/fr/ (le « Site ») indisponibles lors de votre visite, la possibilité d'être notifié lors de leur retour en stock.", "En cliquant sur « Me notifier » et en vous inscrivant au service de notification de réapprovisionnement, vous acceptez de créer un compte, ou, si vous en possédez déjà un, de communiquer l'adresse électronique et le mot de passe avec lesquels votre compte a été créé (l’ « Inscription »).", "L'Inscription à la notification ne garantît pas la disponibilité prochaine du produit et ne constitue en aucun cas une réservation en cas de retour en stock.", "Une fois l’Inscription au service de notification effectuée, vous recevrez un email confirmant la prise en compte de votre Inscription (l’ « Email de confirmation »).", "En cas de retour en stock du produit, vous serez notifié par un email envoyé à l'adresse électronique communiquée lors de la création de votre compte. HERMÈS ne peut être tenue responsable des erreurs de réception du courrier électronique liées aux filtres anti-spam ou à toute autre configuration de votre boîte mail et vous invite à consulter vos spams si vous n’avez pas reçu l’Email de confirmation.", "Le service de notification est valable pour une durée de 365 jours à compter de l’envoi par HERMÈS de l’Email de confirmation. Au-delà de ce délai, la demande de réservation sera annulée et aucune notification de retour en stock ne vous sera envoyée.", "L'Inscription à la notification est limitée à 30 produits. Au-delà, toute nouvelle Inscription à la notification ne pourra aboutir.", "Vous pouvez vous désinscrire à tout moment en cliquant sur le lien de désinscription présent dans l'Email de confirmation.", "Le service de notification est destiné à vous informer de la disponibilité de certains produits et ne doit pas être utilisé à des fins abusives ou frauduleuses. HERMÈS se réserve le droit de suspendre votre accès au service de notification si un usage abusif, frauduleux ou non conforme à ces conditions venait à être constaté.", "Le site Internet Hermes.com peut contenir des liens vers des sites tiers non édités ou contrôlés par HERMÈS. De tels liens sont uniquement fournis à titre de commodité ; ils ne peuvent et ne doivent pas être interprétés comme un aval exprès ou implicite de ces sites, de leur contenu ou de tout produit ou service qui y est offert.", "Vous ne pouvez mettre en place un lien vers le site Internet Hermes.com qu'avec l'autorisation écrite et expresse du Groupe Hermès.", "HERMÈS ne pourra en aucun cas être tenue responsable vis-à-vis de vous ou d'un tiers de tout dommage indirect, incident, spécial ou accessoire - ce qui inclut, sans que cela soit exhaustif, toute perte de bénéfice ou autre perte indirecte -, résultant de votre utilisation du site Hermes.com ou de votre incapacité à l'utiliser. La présente limitation de responsabilité s'applique dans toute la mesure autorisée par la loi.", "HERMÈS ne peut garantir et affirmer :", "que le site Internet Hermes.com est exempt de virus, programmes d'écrasement des données, chevaux de Troie ou autre matériel de destruction,", "que les informations contenues dans le site Hermes.com sont exactes, complètes ou à jour.", "Le site Hermes.com peut contenir des imprécisions techniques ou d'autres défauts, HERMÈS ne garantit pas la correction de ces défauts. Le site Internet Hermes.com et le contenu de ce site sont présentés « en l'état » et « en fonction des disponibilités ». HERMÈS exclut expressément toute forme de garantie, et notamment, toute garantie implicite relative aux conditions usuelles d'usage du site Hermes.com ou de l'aptitude du site à un usage normal ou à une utilisation spécifique, à sa qualité ou au respect de toutes dispositions légales. La présente limitation de responsabilité s'applique dans toute la mesure autorisée par la loi.", "Les présentes Conditions Générales d'Utilisation sont régies et interprétées conformément au droit français conformément au règlement CE 593/2008 du 17 juin 2008. Ces Conditions Générales d'Utilisation sont écrites en français.", "En cas de contestation liée à l’utilisation du Site, vous avez la possibilité de recourir à une procédure de médiation conventionnelle ou à toute autre procédure de mode alternatif de règlement des différends.", "En cas de litige, conformément aux dispositions du règlement n° 44/2001 du 22 décembre 2000 :", "vous pourrez saisir soit le tribunal du lieu où vous êtes domicilié, soit les tribunaux français,", "HERMÈS pourra saisir le tribunal du lieu où vous êtes domicilié.", "Le Groupe HERMES se réserve le droit de requérir et d'obtenir des injonctions ou ordonnances pour la défense de ses droits aux termes des présentes.", "Tri et recyclage des emballages", "Pensez à recycler vos emballages et adoptez le bon geste de tri en vous rendant sur www.consignesdetri.fr", "Conditions générales d'utilisation applicable pour la réservation d'événements Hermès", "1. Mentions légales", "Editeur", "HERMÈS INTERNATIONAL", "Société en commandite par actions", "Capital social : 53 840 400,12 €", "Siège social : 24 rue du faubourg Saint-Honoré à Paris (75008), France", "N° de RCS Paris : 572 076 396", "Téléphone : +33 (0)1 40 17 47 17", "Directeur de la publication : Axel Dumas", "Hébergeur", "Amazon Web Services UK limited", "Greenhills Road, Tymon North, Dublin, Ireland", "+1 844-902-4700", "2. Conditions d’utilisation", "L’utilisation de ce site https://www.hermes.com/fr/frstory/317970-hermes-in-the-making-lille (« Site »), édité par Hermès International (« HERMES »), est soumise aux présentes conditions générales d'utilisation (« Conditions Générales d'Utilisation »). En utilisant le Site, vous reconnaissez avoir lu, compris et accepté sans réserve les présentes Conditions Générales d'Utilisation.", "HERMES peut à tout moment modifier et mettre à jour les présentes Conditions Générales d'Utilisation. Les Conditions Générales d’Utilisation en vigueur au moment de l’utilisation du Site sont celles qui vous sont opposables. Nous vous conseillons de vous tenir régulièrement informé des conditions en vigueur.", "2.1 Objet", "Le présent Site vous permet de déposer une demande d’inscription à un évènement organisé par HERMES ou l’une des sociétés du groupe Hermès (« Evènements »).", "Les demandes de rendez-vous sont effectuées sur le Site en :", "sélectionnant le jour et l'heure de votre choix parmi ceux proposés ;", "complétant l’ensemble des champs prévus sur le formulaire de collecte. Dans le cas contraire, nous ne serons pas en mesure de traiter votre demande ; et", "acceptant les Conditions Générales d'Utilisation et en cliquant sur le bouton \" Valider \".", "Vous recevrez un email confirmant la prise en compte de votre demande (l’ « Email de confirmation »). Les invitations sont nominatives et ne peuvent pas être transférées à d’autres personnes.", "Vous pourrez annuler votre participation à l’Evènement à partir de l’Email de confirmation.", "2.2 Propriété intellectuelle", "L’ensemble des éléments constitutifs du Site (dessins, visuels, illustrations, images, bandes sonores, textes, logos, marques...) sont la propriété exclusive d’HERMÈS ou des sociétés du Groupe Hermès. Il vous est interdit de reproduire, intégralement ou partiellement, par quelque procédé que ce soit, de distribuer, de publier, de transmettre, de modifier ou de vendre tout ou partie du contenu du site Hermes.com, ou de créer des œuvres dérivées à partir de celui-ci.", "La marque \"Hermès\", la marque figurative d'un cheval et son attelage et toutes les autres marques et logos liés à HERMES, déposés ou non, figurant sur le site Hermes.com, ainsi que le nom de domaine \"Hermes.com\", sont et resteront la propriété exclusive de HERMÈS. Toute reproduction, distribution, transmission, modification ou utilisation de ces marques à quelque fin que ce soit sans l'accord préalable et exprès de HERMES est interdite.", "Il vous est interdit de supprimer les mentions relatives au droit d'auteur, aux marques ou à tout autre droit de propriété figurant sur le site Internet Hermes.com ou sur tout contenu de celui-ci. Vous pouvez faire une seule copie des pages Web publiées sur le site Hermes.com pour votre usage privé, personnel et non commercial, à condition que toute copie de ces pages Web conserve tous les avis relatifs au droit d'auteur et autres avis de propriété contenus dans ces pages.", "2.3 Absence de garantie", "HERMES ne peut garantir et affirmer que :", "le Site est exempt de virus, programmes d'écrasement des données, chevaux de Troie ou autre matériel de destruction,", "les informations contenues dans le Site Hermes.com sont exactes, complètes ou à jour.", "Le Site peut contenir des imprécisions techniques ou d'autres défauts et HERMÈS ne garantit pas la correction de ces défauts. Le Site et son contenu sont présentés « en l'état » et « en fonction des disponibilités ». HERMÈS exclut expressément toute forme de garantie, et notamment, toute garantie implicite relative aux conditions usuelles d'usage du Site Hermes.com ou de l'aptitude du Site à un usage normal ou à une utilisation spécifique, à sa qualité ou au respect de toutes dispositions légales. La présente limitation de responsabilité s'applique dans toute la mesure autorisée par la loi.", "2.4 Limitation de responsabilité", "HERMÈS ne pourra en aucun cas être tenue responsable vis-à-vis de vous ou d'un tiers de tout dommage indirect, incident, spécial ou accessoire - ce qui inclut, sans que cela soit exhaustif, toute perte de bénéfice ou autre perte indirecte -, résultant de votre utilisation du Site ou de votre incapacité à l'utiliser. La présente limitation de responsabilité s'applique dans toute la mesure autorisée par la loi.", "3. Contact", "Pour toute question ou réclamation sur les présentes Conditions Générales d’Utilisation ou sur notre politique en matière de protection des données à caractère personnel, nous vous invitons à contacter le service client par :", "téléphone au +49 (0) 89 2030 3202, du lundi au samedi de 10h à 19h,", "courrier électronique à : contact.client@hermes.com", "courrier postal : Hermès International, 24 rue du Faubourg Saint Honoré, 75008 Paris.", "**Phone:** +33 (0)1 40 17 47 00"] },
  privacy: { title: "Données personnelles", body: ["Dernière mise à jour : vendredi 10 juillet 2026", "POLITIQUE DE CONFIDENTIALITÉ D'HERMÈS", "Nous prenons votre vie privée très au sérieux et nous nous engageons à la protéger. Nous considérons que vous devez pouvoir facilement savoir quelles sont les données à caractère personnel que nous recueillons et utilisons, et comprendre vos droits en lien avec celles-ci.", "La présente politique de confidentialité (la « Politique de confidentialité ») explique nos politiques et pratiques quant à la manière dont nous recueillons, utilisons et divulguons les données à caractère personnel que nous recueillons sur nos Plateformes numériques, dans nos magasins ou pendant nos événements.", "Nous vous recommandons de lire attentivement la présente Politique de confidentialité car elle contient des informations importantes sur vos données à caractère personnel.", "La présente Politique de confidentialité est conçue de manière à ce que vous puissiez facilement accéder à la rubrique qui vous intéresse.", "Vous pouvez imprimer le texte complet de notre Politique de confidentialité en cliquant ici. Vous pouvez également demander un exemplaire de notre Politique de confidentialité dans n’importe lequel de nos magasins.", "N’hésitez pas à nous contacter si vous avez des questions ou des remarques sur la présente Politique de confidentialité (voir la rubrique « *Comment nous contacter* » ci-dessous).", "Les termes « Hermès », « nous », « notre » et « nos » désignent Hermès International et Hermès Sellier en tant que responsables du traitement de vos données à caractère personnel, sauf indication contraire dans la présente Politique de confidentialité.", "Hermès International est une *société en commandite par actions* au capital de 53 840 400,12 euros, dont le siège social est sis 24, rue du Faubourg Saint-Honoré, 75008 Paris, France, immatriculée au Registre du commerce et des sociétés de Paris sous le numéro 572 076 396.", "Hermès Sellier est une *société par actions simplifiée française* au capital de 4 976 000 euros, dont le siège social est sis 24 rue du Faubourg Saint-Honoré, 75008 Paris, France, immatriculée au Registre du commerce et des sociétés de Paris sous le numéro 696 520 410.", "Hermès International et Hermès Sellier sont des sociétés du groupe Hermès. Hermès International est la société mère du groupe Hermès. Pour plus de détails sur le groupe Hermès, veuillez consulter le site http://finance.hermes.com ou consultez nos règles d'entreprise contraignantes (BCR) sur www.hermes.com (liste des sociétés du groupe Hermès en annexe 3).", "Vous trouverez nos coordonnées dans la rubrique « *Comment nous contacter ?* » ci-dessous.", "Les données à caractère personnel sont des informations relatives à une personne physique identifiée ou identifiable. Elles incluent par exemple le nom, l’adresse et le genre d’une personne.", "Nous pouvons recueillir des données à caractère personnel directement auprès de vous (par exemple lorsque vous achetez un produit dans un magasin) ou indirectement (par exemple à partir de vos appareils électroniques qui interagissent avec nos sites Internet, formulaires électroniques ou applications mobiles (les « Plateformes numériques »)).", "3.1. Données que vous nous fournissez directement", "Vous pouvez nous fournir des données :", "lorsque vous créez un compte en ligne ou dans nos magasins ;", "lorsque vous vous abonnez à notre bulletin d’information ;", "lorsque vous utilisez nos Plateformes numériques ;", "lorsque vous achetez des produits ou des services sur nos Plateformes numériques ou dans nos magasins ;", "lorsque vous visitez nos magasins ;", "lorsque vous participez à l’un de nos événements.", "Selon ce que vous nous fournissez, lesdites informations peuvent inclure :", "votre identité (y compris votre prénom, nom de famille, sexe, image, nationalité) ;", "vos coordonnées (y compris votre adresse postale, e-mail, numéros de téléphone) ;", "votre statut personnel (y compris votre titre de civilité) ;", "vos achats et réparations (y compris l’historique des achats, les détails de la commande) ;", "vos préférences (y compris votre taille) ;", "certaines données de paiement (y compris les données de facturation, le type ou le moyen de paiement, le numéro de carte de crédit ou de débit) ;", "d’autres informations que vous pouvez fournir en remplissant des formulaires ou en nous contactant (y compris vos commentaires ou d’autres communications que vous nous adressez pouvant inclure des données de santé relatives à d’éventuels effets indésirables de nos produits cosmétiques).", "Nous vous informerons lorsque vos informations sont nécessaires pour traiter votre demande, pour répondre à vos demandes ou pour vous fournir nos produits et services. Si vous ne donnez pas ces informations, cela peut retarder ou rendre impossible le traitement de votre demande, la réponse à vos questions et la fourniture des produits ou services.", "Nous nous efforçons de veiller à ce que les données à caractère personnel que nous détenons soient exactes à tout moment. Nous vous encourageons donc à mettre à jour vos données au cas où des changements se produiraient. Nous pouvons également vous demander de mettre à jour vos données de temps à autre.", "Nous vous recommandons de ne fournir que les données demandées ou nécessaires à votre requête, à l’exception des données sensibles relatives à la race, à l’origine ethnique, aux opinions politiques, aux croyances religieuses ou philosophiques, et des données concernant la santé, la vie sexuelle ou l’orientation sexuelle.", "3.2. Données recueillies indirectement", "Nous pouvons recueillir des données lorsque vous utilisez nos Plateformes numériques, notamment votre adresse IP ou d’autres données de navigation (y compris le navigateur, le système d’exploitation, le modèle de l’appareil), par le biais de cookies ou de technologies similaires placés sur votre appareil. Certains cookies sont nécessaires au bon fonctionnement de nos Plateformes numériques et d’autres sont utilisés à des fins d’analyse qui nous aident à vous fournir des services plus personnalisés et une meilleure expérience numérique. Pour plus d’informations sur les cookies et pour savoir comment modifier vos préférences, veuillez lire notre **cookie_policy**.", "Nos communications électroniques peuvent contenir des traceurs sous forme de pixels de suivi, utilisés exclusivement à des fins de sécurisation de l'authentification ou de délivrabilité de nos courriers électroniques transactionnels ou relationnels (confirmations de commande, factures, notifications d'expédition, alertes de compte ou réponses du service client). Nous n'utilisons pas de pixels de suivi à des fins de mesure de performance des campagnes promotionnelles ou de ciblage*.*", "Nous pouvons également recueillir des données vous concernant auprès de tiers, notamment d’un conjoint qui nous contacte en votre nom ou celui de vos amis qui nous fournissent vos coordonnées afin de vous inviter à des événements susceptibles de vous intéresser.", "Si vous nous fournissez des données à caractère personnel concernant quelqu’un d’autre, vous devez vous assurer que vous avez le droit de nous divulguer ces données et que, sans que nous prenions d’autres mesures imposées par la législation en matière de protection des données, nous pouvons recueillir, utiliser et divulguer lesdites données pour les finalités décrites dans la présente Politique de confidentialité. Vous devez par exemple vous assurer que la personne concernée a connaissance des divers sujets exposés dans la présente Politique de confidentialité. La personne doit également donner les consentements énoncés dans la présente Politique de confidentialité en ce qui concerne la manière dont nous traitons ses données à caractère personnel.", "3.3. Age minimum", "Nous vous rappelons que nous ne recueillons pas, directement ou indirectement, de données à caractère personnel de personnes âgées de moins de 16, sans préjudice de toute loi locale fixant un âge minimum différent. Nous vous demandons donc de ne pas nous fournir de données à caractère personnel de personnes ne remplissant pas ce critère.", "Nous recueillons et utilisons vos données à caractère personnel en nous fondant sur une ou plusieurs des bases juridiques suivantes :", "nous avons obtenu votre consentement préalable (par exemple lorsque vous vous abonnez à notre bulletin d’information). Veuillez noter qu’avec cette base juridique particulière, vous avez le droit de révoquer votre consentement à tout moment (voir ci-dessous « Quels sont vos droits sur vos données à caractère personnel ? ») ;", "le traitement est nécessaire dans le cadre d’un contrat entre Hermès et vous (par exemple lorsque vous effectuez un achat) ;", "nous avons un intérêt légitime pour effectuer le traitement et cet intérêt légitime n’est pas éclipsé par vos intérêts, droits fondamentaux ou libertés (par exemple la prévention de la fraude aux moyens de paiement) ;", "nous devons traiter vos données à caractère personnel afin de respecter les lois et la règlementation en vigueur.", "Selon le contexte, nous pouvons utiliser vos données à caractère personnel pour :", "vous fournir les produits ou services que vous avez demandés ;", "effectuer des vérifications pour vous identifier et vérifier votre identité ;", "vous envoyer des communications marketing, avec votre consentement préalable (voir la section « Communications marketing ») ;", "vous fournir un service après-vente et gérer les remboursements ;", "gérer vos demandes de remboursement ;", "répondre à vos questions, suggestions et requêtes notamment vos demandes d’exercice de droits ;", "gérer les réclamations et les contentieux ;", "gérer les événements auxquels vous vous êtes inscrit et/ou auxquels vous avez participé ;", "détecter, prévenir et lutter contre toute activité frauduleuse ou illégale, y compris pour protéger vos transactions de la fraude aux moyens de paiement, agir contre la contrefaçon et contre la revente de nos produits en violation de nos conditions générales et/ou de notre réseau de distribution ;", "vous protéger, vous-même, les employés et les autres personnes dans nos magasins ainsi que notre propriété ;", "gérer le stock de certains types de produits rares afin de permettre une répartition équitable des produits que nous vendons ;", "surveiller et améliorer nos Plateformes numériques ;", "effectuer des analyses statistiques, notamment pour adapter notre offre de produits et services (incluant l’utilisation de nationalité de manière anonyme) ;", "améliorer nos produits et services ;", "respecter nos obligations légales, ce qui inclut de fournir des informations aux organismes de réglementation lorsque la loi l’exige, notamment pour respecter nos obligations légales en matière de cosmétovigilance, de prévention et de lutte contre la fraude, le blanchiment d'argent et le financement du terrorisme.", "Avec votre consentement exprès préalable (généralement obtenu en cochant une case particulière dans un formulaire), vous pouvez recevoir des informations concernant des offres, des services, des produits ou des événements envoyés par Hermès et/ou par d’autres sociétés du groupe Hermès. Dans ce cas, vous acceptez également que vos coordonnées soient partagées avec d’autres sociétés du groupe Hermès pour cette finalité. Vous trouverez sur http://finance.hermes.com des informations détaillées sur les sociétés du groupe Hermès. Vous pouvez également consulter la liste des entités du groupe Hermès et leur localisation dans l'annexe 3 de nos BCR disponibles sur www.hermes.com et dans nos magasins sur demande.", "Nous comptons sur votre consentement pour traiter les données à caractère personnel que vous nous fournissez pour cette finalité. Par conséquent, si vous ne souhaitez plus recevoir de telles informations, vous pouvez retirer votre consentement à tout moment (voir ci-dessous « *Quels sont vos droits sur vos données à caractère personnel ?* »).", "Nous pouvons vous demander de confirmer ou de mettre à jour vos préférences en matière de marketing si vous nous demandez de fournir d’autres produits et/ou services à l’avenir, ou s’il y a des changements dans la loi, la réglementation ou la structure de notre entreprise.", "Vos données à caractère personnel sont traitées pendant la période nécessaire pour les finalités pour lesquelles elles ont été recueillies, pour se conformer aux obligations légales et réglementaires et pour la durée de toute période nécessaire à l’établissement, l’exercice ou la défense de droits légaux.", "Afin de déterminer les durées de conservation les plus appropriées pour vos données à caractère personnel, nous avons spécifiquement pris en compte la quantité, la nature et la sensibilité de vos données à caractère personnel, les raisons pour lesquelles nous avons recueilli vos données à caractère personnel, le service que vous méritez et attendez de nous ainsi que les exigences légales applicables. Par exemple :", "En ce qui concerne nos prospects (clients potentiels) : vos données sont conservées pendant trois ans à compter de votre dernière action, puis supprimées ou archivées afin de respecter les obligations légales de conservation ;", "En ce qui concerne nos clients : vos données sont conservées pendant toute la durée de notre relation commerciale et jusqu’à dix ans, puis supprimées ou archivées afin de respecter les obligations légales de conservation ;", "En ce qui concerne les cookies utilisés sur les Plateformes numériques : ils sont stockés jusqu’à 13 mois à partir du moment où ils ont été installés sur votre appareil.", "Nous ne pouvons divulguer vos données à caractère personnel qu’aux parties désignées ci-dessous et pour les raisons suivantes :", "Nous divulguons vos données à caractère personnel aux employés d’Hermès qui ont besoin d’avoir accès à vos données à caractère personnel et qui sont autorisés à les traiter pour les finalités susmentionnées et qui s’engagent à en respecter la confidentialité.", "Nous pouvons être amenés à divulguer vos données à caractère personnel aux départements des sociétés du groupe Hermès, en charge des relations avec la clientèle, de la vente au détail, du commerce électronique, de la communication, des affaires juridiques, de la finance, de l’audit interne, de la gestion informatique et de la sécurité pour les finalités énoncées dans la présente Politique de confidentialité et pour vous fournir un niveau de service uniforme dans toutes les sociétés du groupe Hermès. Il peut s’agir de vous fournir les produits et services que vous avez demandés, d’améliorer les services fournis et, avec votre consentement, de vous adresser des communications marketing concernant des offres, services, produits ou événements (à cette fin, vous pouvez révoquer votre consentement à tout moment. Consultez la rubrique « *Quels sont vos droits sur vos données à caractère personnel ?* » ci-dessous).", "Dans le cadre de la lutte contre la fraude aux moyens de paiement, vos données à caractère personnel sont communiquées à Hermès Sellier afin de traiter votre commande et de lutter contre les tentatives de fraude aux moyens de paiement en ligne. Dans le cadre de notre intérêt légitime dans la lutte contre la fraude aux moyens de paiement, Hermès Sellier, en tant que responsable du traitement des données, peut transmettre vos données financières à un prestataire externe avec un outil de détection de fraude afin d’authentifier un paiement. Ledit prestataire de services est tenu par une obligation de confidentialité.", "Les sociétés du groupe Hermès sont implantées dans le monde entier. En conséquence, les données à caractère personnel peuvent être transférées en dehors du pays où vous vous trouvez. Cela inclut les transferts vers des pays en dehors de l’Union européenne (« UE ») et vers des pays dont la loi n’assure pas une protection suffisante des données à caractère personnel selon la Commission européenne. Afin d’assurer le caractère légal des transferts de données, le groupe Hermès a mis en place des règles d’entreprise contraignantes (les « REC » ou « BCR ») visant à permettre aux sociétés du groupe Hermès de transférer des données à caractère personnel de l’Espace économique européen (l’« EEE ») vers d’autres sociétés du groupe Hermès situées en dehors de l’EEE conformément à la loi européenne sur la protection des données. Ces REC ont été approuvées par les autorités européennes de protection des données. Pour plus d’informations sur les REC du groupe Hermès, veuillez consulter ce lien. Pour les pays où les REC ne sont pas pleinement reconnues comme mécanisme suffisant, les transferts sont effectués sur la base de clauses contractuelles appropriées approuvées par les autorités de protection des données. Pour obtenir une copie des mesures de protection adéquates, vous pouvez nous envoyer votre demande (voir ci-dessous « *Comment nous contacter ?* »). Pour plus de détails sur les sociétés du groupe Hermès, veuillez consulter le site http://finance.hermes.com", "Nous pouvons également être amenés à communiquer des données à caractère personnel à des tiers agissant pour le compte d’Hermès et agréés par Hermès. Tous ces traitements sont basés sur nos instructions préalables énoncées dans un contrat contraignant qui est conforme aux exigences de la loi applicable. Lesdites divulgations sont faites pour des motifs différents, notamment :", "Le développement et l’assistance informatiques ;", "L’hébergement et la réalisation d’études de marketing et d’études économiques et de campagnes de marketing ;", "La vérification de vos informations, l’authentification des paiements et le traitement des commandes et des paiements à des tiers qui fournissent des rapports de solvabilité, des services de paiement ou d’exécution des commandes ;", "Services de livraison...", "Ces prestataires s’engagent à respecter la confidentialité et ne sont pas autorisés à utiliser vos données à caractère personnel pour toute autre finalité. Nous leur imposons également l’application de mesures de sécurité appropriées pour protéger vos données à caractère personnel.", "Une partie de ces prestataires de services sont situés en dehors de votre pays, et plus exactement en dehors de l’UE. Nous avons pris des mesures pour nous assurer que toutes les données à caractère personnel sont protégées de manière adéquate et que tous les transferts de données à caractère personnel, y compris en dehors de l’UE, sont effectués légalement. Lorsque nous transférons des données à caractère personnel en dehors de l’UE vers un pays qui n’est pas désigné par la Commission européenne comme assurant un niveau suffisant de protection des données à caractère personnel, les transferts se feront dans le cadre d’un accord qui couvre les obligations imposées par l’UE pour le transfert de données à caractère personnel en dehors de l’UE, notamment les clauses contractuelles types approuvées par la Commission européenne, ou dans le cadre d’autres garanties appropriées. Pour obtenir une description des mesures de protection appropriées, vous pouvez nous envoyer votre demande en utilisant les données de la rubrique « *Comment nous contacter ?* » ci-dessous.", "Nous pouvons être tenus par les dispositions obligatoires d’une loi applicable ou dans le cadre d’une procédure judiciaire ou autre demande légale, de divulguer vos données à caractère personnel à des autorités ou à des tiers.", "Nous pouvons également divulguer ou traiter vos données à caractère personnel conformément à la loi applicable pour défendre nos intérêts légitimes (par exemple dans le cadre d’une procédure civile ou pénale). Nous pouvons par exemple divulguer lesdites données à caractère personnel si nécessaire pour identifier, contacter ou intenter une action en justice contre une personne physique ou morale qui ne respecterait pas nos Conditions générales de vente et d’utilisation, ou qui perturberait d’autres utilisateurs de nos Plateformes numériques ou leur causeraient un préjudice.", "En cas d’acquisition par un tiers d’Hermès ou de sociétés du groupe Hermès, ou de tout ou partie de leurs actifs, vos données à caractère personnel peuvent être incluses dans les actifs transférés.", "Toutes vos données à caractère personnel sont strictement confidentielles et ne seront accessibles qu’en cas de nécessité, uniquement par le personnel d’Hermès et les autres entités du groupe Hermès dûment autorisés ainsi que les prestataires indépendants agissant en notre nom dans le cadre de mesures de sécurité techniques et organisationnelles appropriées.", "Le groupe Hermès a mis en place des mesures de sécurité pour protéger vos données à caractère personnel contre tout accès et utilisation non autorisés. Nous suivons des procédures de sécurité appropriées dans la conservation et la divulgation de vos données à caractère personnel afin d’empêcher l’accès non autorisé par des tiers et d’éviter la perte accidentelle de vos données. Nous limitons l’accès à vos données à caractère personnel aux personnes qui ont réellement besoin d’y accéder pour des raisons professionnelles. Les personnes qui accèdent à vos données seront soumises à un devoir de confidentialité à l’égard d’Hermès.", "Nous avons également mis en place des procédures pour traiter toute atteinte présumée à la sécurité des données. Nous vous aviserons, ainsi que toute autorité de contrôle compétente, en cas d’atteinte présumée à la sécurité des données lorsque la loi nous impose de le faire.", "Nous exigeons également des personnes à qui nous transmettons vos données à caractère personnel qu’elles respectent ce qui précède. Malheureusement, la transmission d’informations via Internet n’est pas totalement sécurisée. Nous ne pouvons donc pas garantir la sécurité de vos données à caractère personnel que vous nous avez transmises via Internet. Une telle transmission se fait à vos propres risques et vous reconnaissez et acceptez que nous déclinons toute responsabilité en cas d’utilisation, de distribution, de dommage ou de destruction non autorisés de vos données, sauf dans la mesure où la loi nous oblige à endosser une telle responsabilité. Une fois que nous aurons reçu vos données à caractère personnel, nous appliquerons les mesures de sécurité susmentionnées.", "Conformément au droit applicable à la protection des données, vous pouvez à tout moment demander l’accès, la rectification, l’effacement et la portabilité de vos données à caractère personnel, ou en restreindre le traitement ou vous y opposer. Un résumé de ces droits est énoncé ci-dessous :", "Votre droit d’accès : le droit de recevoir une copie de vos données à caractère personnel.", "Votre droit de rectification : le droit de nous demander de rectifier toute erreur dans vos données ou de les compléter.", "Votre droit à l’oubli : le droit de nous demander de supprimer vos données à caractère personnel, dans certaines situations.", "Votre droit à la limitation du traitement : le droit de nous demander de limiter le traitement de vos données à caractère personnel, dans certaines circonstances, par exemple si vous contestez l’exactitude des données.", "Votre droit à la portabilité des données : le droit de recevoir les données à caractère personnel que vous nous avez fournies, dans un format structuré, couramment utilisé et lisible par machine et/ou de transmettre ces données à un tiers, dans certaines situations.", "Votre droit d’opposition au traitement : le droit d’opposition :", "à tout moment pendant le traitement de vos données à caractère personnel à des fins de marketing direct ;", "dans certaines autres situations, à la poursuite de notre traitement de vos données à caractère personnel, par exemple le traitement effectué sur la base de nos intérêts légitimes.", "Lorsque le traitement de vos données personnelles est basé sur votre consentement, vous pouvez à tout moment décider de le retirer. Si votre consentement est retiré, cela n’affectera pas les traitements de vos données à caractère personnel fondés sur d’autres bases juridiques, telles que l’exécution de vos commandes et la conservation de vos données de commande conformément à la loi applicable.", "Si vous ne souhaitez plus recevoir nos informations publicitaires ou promotionnelles, nous vous rappelons que vous pouvez révoquer votre consentement au marketing direct à tout moment directement à partir du lien de désabonnement inclus dans chaque message électronique publicitaire que nous vous envoyons. Si vous le faites, nous mettrons rapidement à jour nos bases de données et prendrons toutes les mesures raisonnables pour répondre à votre demande le plus rapidement possible, mais nous pouvons continuer à vous contacter dans la mesure nécessaire en lien avec tout produit ou service que vous avez demandé.", "Vous avez également le droit de déposer une plainte auprès de votre autorité locale de protection des données en cas de violation présumée des règles de protection des données qui vous sont applicables.", "Pour exercer l’un de ces droits, veuillez nous contacter en utilisant les coordonnées ci-dessous (voir « *Comment nous contacter* »).", "Veuillez noter que si vous exercez l’un des droits mentionnés ci-dessus, il vous sera demandé de nous faire savoir quel droit vous souhaitez exercer et de nous fournir certaines informations à des fins d’identification pour traiter votre demande et vous protéger contre les demandes frauduleuses émanant de tiers.", "Pour toute question relative à votre compte, pour révoquer votre consentement, pour poser des questions d’ordre général ou pour porter réclamation, veuillez communiquer avec notre service client :", "Par e-mail : contact.client@hermes.com", "Par téléphone : +33 (0)1 40 17 47 00", "Par courrier : Hermès International / Hermes.com, 24, rue du Faubourg-Saint-Honoré, 75008 Paris", "Pour les questions ayant précisément trait aux e-mails publicitaires, nous vous rappelons que vous pouvez à tout moment vous désinscrire directement par le lien de « désabonnement » contenu dans tous les e-mails publicitaires que nous vous avons envoyés.", "Si vous avez des questions ou des préoccupations concernant notre Politique de confidentialité ou le traitement des données, vous pouvez contacter le délégué à la protection des données du groupe à l’adresse suivante : privacy@hermes.com.", "La présente politique de confidentialité reflète nos pratiques actuelles et peut être modifiée et mise à jour de temps à autre. Lorsque nous publions des changements à la présente Politique de confidentialité, nous modifions la « Date d’entrée en vigueur » en haut de la présente Politique de confidentialité pour indiquer quand de tels changements sont entrés en vigueur.", "Si nous modifions la présente Politique de confidentialité d’une manière substantielle, nous vous en informerons par le biais d’un avis de modification au début de la présente politique de confidentialité et sur la page d’accueil du site Web « Hermes.com ».", "Politique des cookies", "Cookie posé par — Nom du cookie — Finalité du cookie — Type", "Hermes.com — ECOM_SESS — Maintient la session ouverte sur le site Hermes.com pendant une heure et enregistre les produits ajoutés au panier. Ce cookie est nécessaire pour accéder au panier et effectuer un achat sur le site Hermes.com — Cookies strictement nécessaires", "Hermes.com — GeoFilteringBanner — Si le pays détecté par l'utilisateur est différent de celui du pays du site, une bannière d'information est affichée. — Cookies strictement nécessaires", "Hermes.com — has_js — Stockage d’une information booléenne. — Cookies strictement nécessaires", "Hermes.com — Locale-country-data — Stocke les informations de pays et langue des pages visitées. — Cookies strictement nécessaires", "Hermes.com — correlation_id — Stocke un identifiant unique par utilisateur permettant d’avoir des informations plus détaillées sur des erreurs dans les logs. — Cookies strictement nécessaires", "Hermes.com — x-xsrf-token — Stocke un token de sécurité permettant d’éviter les falsifications de requête. — Cookies strictement nécessaires", "Hermes.com — cartId — Ce cookie est nécessaire pour accéder au panier et effectuer un achat sur le site Hermes.com — Cookies strictement nécessaires", "Hermes.com — transactions_stat — Stocke les identifiants des transactions réalisées depuis le navigateur, afin d'éviter qu'une même transaction ne soit remontée deux fois dans les outils de mesure d'audience. — Cookies statistiques", "hermes.com — customer_id — Identifie le client connecté afin de déterminer si un rendez-vous à distance est programmé avec le service \"Rendez-vous à distance\" et d'en afficher les informations dans son espace client. — Cookies strictement nécessaires", "Datadome — datadome — Datadome est un outil de protection contre les bots (robots) internet. — Cookies strictement nécessaires", "New Relic — NREUM — Ce cookie n'est créé que pour les navigateurs qui ne sont pas compatibles avec l'interface de programmation d'applications Navigation Timing. Lorsque le navigateur est compatible avec l'interface de programmation d'applications Navigation Timing, une interface native peut être utilisée pour déterminer l'heure de début de navigation. — Cookies strictement nécessaires", "New Relic — NRAGENT — Ce cookie n'est créé que lorsqu'un jeton d'authentification est délivré à un utilisateur final via le serveur New Relic. — Cookies strictement nécessaires", "New Relic — SESSIONID — Identifie la session http de l'utilisateur et les requêtes d'un utilisateur lors d'une session. — Cookies strictement nécessaires", "New Relic — JSESSIONID — Permet d'identifier la session http de l'utilisateur et les requêtes d'un utilisateur lors d'une session. — Cookies strictement nécessaires", "Didomi — didomi_token — Cookie natif Didomi servant à stocker les informations de consentement de l'utilisateur par finalité, au format Token avec un identifiant de consentement, ainsi que des métadonnées (date, version) strictement nécessaires au respect des choix de consentement. — Cookies strictement nécessaires", "Didomi — euconsent-v2 — Contient la chaîne de consentement du TCF IAB v2 (la \"TC string\") représentant les choix de consentement et d'intérêt légitime par finalité (analytics, media, fonctionnel), lié à la conformité publicitaire dans le cadre du Transparency & Consent Framework (TCF). Persistance : 12 mois. — Cookies strictement nécessaires", "Genesys (Outil de WebChat) — _genesys.widgets.webchat.autoInvite.disabled — Contient une valeur qui désactive ou active la fonctionnalité WebChat autoInvite. Il est mis à jour dynamiquement en fonction de la réponse de l'utilisateur à l'invitation WebChat initiale. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.metaData — Contient tous les détails des métadonnées liés à la session de discussion active en cours. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.asyncUnreadMessageCount — Assure le suivi du nombre de messages non lus liés à un Webchat asynchrone, lorsque WebChat est réduit au minimum. Il est effacé chaque fois que le widget WebChat est agrandi par l'utilisateur pour lire les nouveaux messages. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.filters — Contient tous les préfiltres qui ont été ajoutés. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.index — Contient le dernier ID de message unique à des fins de suivi interne. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.keys — Clés cryptées liées à la session de discussion active en cours. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.lastMessageCountRead — Contient le nombre de messages lus au cours d'une session de conversation active qui calcule le nombre de messages non lus lorsque WebChat est réduit. Il est automatiquement effacé chaque fois que le widget WebChat est agrandi ou fermé/terminé. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.minimized — Contient l'état minimisé ou maximisé du widget WebChat à des fins de suivi interne. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.open — Contient l'état d'ouverture ou de fermeture du widget WebChat à des fins de suivi interne. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.ping — Contient l'heure à laquelle la dernière requête réussie a été faite au serveur. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.purecloud-v2-sockets.ConversationID — Utilisé uniquement avec l'API Genesys Cloud V2, contenant l'ID de conversation actif lié à la session de discussion en cours. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.purecloud-v2-sockets.JWtoken — Utilisé uniquement avec l'API Genesys Cloud V2, contenant le jeton JWT associé à la session de discussion active en cours. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.purecloud-v2-sockets.LastMsgId — Utilisé uniquement avec l'API Genesys Cloud V2, contenant le dernier ID unique du message envoyé dans le widget WebChat. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.purecloud-v2-sockets.MemberID — Utilisé uniquement avec l'API Genesys Cloud V2, contenant l'ID utilisateur du widget WebChat associé à la session de discussion active en cours. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.purecloud-v2-sockets.WS_URL — Utilisé uniquement avec l'API Genesys Cloud V2, contenant l'URI du flux d'événements WebSocket pour écouter les nouveaux messages entrants. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.session — Contient l'ID de session unique lié à la session de discussion active en cours. Il est utilisé pour restaurer la session de discussion active lors de scénarios tels que l'actualisation de page ou la navigation de page. — Cookies strictement nécessaires", "Genesys — _genesys.widgets.webchat.state.unreadMessages — Suit le nombre de messages non lus pendant une session de discussion active, lorsque WebChat est réduit. Il est effacé chaque fois que le widget WebChat est agrandi par l'utilisateur pour lire les nouveaux messages. — Cookies strictement nécessaires", "Riskified — rCookie, rskxRunCookie, lastRskxRun — Riskified fournit à Hermès des services qui empêchent les transactions en ligne frauduleuses. Hermès demande à Riskified de traiter les données des commandes par des moyens automatisés pour fournir leurs services, en utilisant les données collectées et en les stockant pour améliorer sa détection anti-fraude. — Cookies strictement nécessaires", "Google Analytics — _ga — Permet de distinguer les visiteurs uniques sur le site en attribuant un identifiant unique pour chaque visiteur. — Cookies de statistiques", "Google Analytics — _ga_UA-<code>-<numéro séquentiel> — Permet de suivre les statistiques d’utilisation du site. — Cookies de statistiques", "Google Analytics — _gid — Permet de stocker des informations collectées à usage statistique. — Cookies de statistiques", "Google Analytics — dc_gtm_UA — Permet de surveiller le taux de requêtes vers les serveurs Google Analytics. — Cookies de statistiques", "ContentSquare — _cs_id, _cs_s, _cs_vars, cs_ex, _cs_c — ContentSquare est une solution qui agrège des données de fréquentation et d’usage dans le but d’améliorer l’expérience utilisateur. Les statistiques produites sont anonymes. — Cookies de statistiques", "Doubleclick (Google) — Id + DSID — DoubleClick est une filiale de Google qui permet de mesurer la performance des campagnes publicitaires. Cookie qui permet de distinguer chaque utilisateur. — Cookies de publicité", "Doubleclick (Google) — _glc_au — Permet de stocker des informations sur les audiences liées à Google Analytics pour des besoins de reciblage publicitaire. — Cookies de publicité", "Doubleclick — test_cookie — Permet de vérifier si le navigateur de l'utilisateur accepte les cookies. — Cookies de publicité", "Bing — _uetvid, _uetsid — Ce cookie est utilisé par Bing (Solution publicitaire du groupe Microsoft) pour mesurer la performance des campagnes publicitaires. — Cookies de publicité", "Google Advertising — SSID, SAPISID — Ce cookie est utilisé par Google Advertising pour mesurer la performance des campagnes publicitaires. — Cookies de publicité", "Qudini — BookerIdentifier — Ce cookie est utilisé dans l'interface de réservation pour stocker l'Id de réservation actuel afin d'éviter une double réservation. — Cookies strictement nécessaires", "Qudini — Q-BW-SESSION-ID — Ce cookie est utilisé comme identifiant pour suivre la session de réservation unique en cours sur l'interface de réservation. — Cookies strictement nécessaires", "Qudini — Q-BW-USER-ID — Ce cookie est utilisé comme identifiant pour suivre la session de réservation unique en cours sur l'interface de réservation. — Cookies strictement nécessaires", "ContentSquare — _cs_mk — Cookie utilisé par ContenSquare pour stocker les informations de session. — Cookies de statistiques", "Google Ads — IDE — Utilisé par DoubleClick de Google pour diffuser des publicités ciblées pertinentes pour les utilisateurs du Web. Des publicités ciblées peuvent être affichées aux utilisateurs en fonction de leurs visites précédentes sur un site Web. Ces cookies mesurent le taux de conversion des annonces présentées à l'utilisateur. — Cookies de publicité", "Google Ads — NID — Un navigateur envoie ce cookie avec des requêtes aux sites de Google. Le cookie NID contient un identifiant unique que Google utilise pour mémoriser vos préférences et d'autres informations, telles que votre langue préférée (par exemple l'anglais), le nombre de résultats de recherche que vous souhaitez afficher par page (par exemple 10 ou 20) et si vous souhaitez que le filtre SafeSearch de Google soit activé. — Cookies de publicité", "Cloudflare — __cf_bm — Les robots de Cloudflare identifient et atténuent le trafic automatisé pour protéger votre site contre les robots malveillants. Cloudflare place le cookie __cf_bm sur les appareils des utilisateurs finaux qui accèdent aux sites clients protégés par Bot Management ou Bot Fight Mode. Le cookie __cf_bm est nécessaire au bon fonctionnement de ces solutions bots. — Strictly Necessary Cookies", "Google Ads — ar_debug — Stocker et suivre les conversions — Cookies de publicité", "Google Ads — receive-cookie-deprecation — Ce cookie garantit que les navigateurs d'un groupe expérimental de la période de test facilitée par Chrome incluent l'en-tête de demande Sec-Cookie-Deprecation dès qu'il devient disponible. — Cookies de publicité", "Facebook — _fbp, facebook.com, ATN fr — Ce cookie est défini par Facebook et suit les performances du site Web afin de créer des audiences personnalisées pour les publicités, de mesurer les taux de conversion pour cette audience en tant qu'activité sur le site Web et d'utiliser ces informations pour cibler les personnes sur Facebook avec des publicités pertinentes. — Cookies publicitaires", "Pinterest — _pinterest_sess — est le cookie de connexion de Pinterest et est utilisé pour stocker l'état de connexion d'une personne dans un navigateur Web. Il est mis à jour chaque fois qu'un utilisateur se connecte ou se déconnecte de Pinterest. Ce cookie contient l'identifiant Pinterest de la personne, ainsi que les jetons d'authentification de la personne, si celle-ci est connectée à Pinterest. — Cookies de publicité", "Pinterest — _pinterest_ct — est l'équivalent de _pinterest_sess pour le navigateur dans notre application. Ce cookie est placé dans le navigateur intégré à l'application de l'utilisateur lorsque ce dernier consulte un contenu hors site, tel qu'un site Web tiers, à partir de l'application Pinterest. — Cookies de publicité", "Pinterest — _pinterest_ct_rt — est placé chaque fois que la personne se rend sur le site d'un annonceur sur lequel la balise Pinterest est installée. C'est le seul cookie conditionnel. Le cookie _pinterest_sess doit être présent pour qu'une requête à ct.pinterest.com aboutisse à l'écriture d'un cookie _pinterest_ct_rt. — Cookies de publicité", "Pinterest — _epik — est placé lorsqu'une personne visite une page à partir d'une annonce Pinterest. Lorsqu'un utilisateur clique sur une annonce Pinterest, des informations sont ajoutées à l'URL pour aider la balise Pinterest à trouver une correspondance. La balise Pinterest met en cache ces informations dans ce cookie. — Cookies de publicité", "Pinterest — derived_epik — est placé lorsque la balise Pinterest rapporte une correspondance identifiée sans l'utilisation de cookies, comme par la correspondance avancée. La balise Pinterest met en cache des informations pour faciliter les correspondances sur les futures pages. — Cookies de publicité", "Pinterest — _pin_unauth — est un cookie propriétaire placé par la balise Pinterest lorsque nous ne sommes pas en mesure de trouver une correspondance avec l'utilisateur. Il contient un UUID unique permettant de regrouper les actions sur plusieurs pages. — Cookies de publicité", "Pinterest — _pinterest_ct_ua — est similaire à _pin_unauth, mais en tant que cookie tiers. — Cookies de publicité", "Pinterest — _routing_id — est un cookie propriétaire placé par la balise Pinterest et qui permet de s'assurer que les utilisateurs de notre site Web sont bien dirigés vers la version la plus récente de Pinterest.com. Le cookie _routing_id contient une valeur aléatoire que nous utilisons pour aider à gérer le déploiement des nouveaux changements que nous apportons à notre site Web. — Cookies de publicité"] },
  bcr: { title: "Règles d'entreprise contraignantes (BCR)", body: ["Binding Corporate Rules (BCRs)", "Dernière mise à jour : mardi 20 octobre 2026", "Règles d’entreprise contraignantes (BCR)", "La protection des données personnelles et le respect de la vie privée des personnes sont des enjeux majeurs pour le groupe Hermès et des éléments essentiels pour maintenir une relation de confiance.", "Dans ce contexte, le groupe Hermès a adopté et mis en œuvre des Règles d’entreprise contraignantes ou Binding Corporate Rules (BCR).", "Les BCR désignent une politique de protection des données permettant d'assurer un niveau de protection suffisant aux données personnelles transférées à l’intérieur du groupe Hermès vers des entités du groupe situées hors du territoire de l'Union européenne. **Vous pouvez accéder à la liste de nos sites ainsi que leur emplacement dans l'Annexe 3 de nos BCR.**", "Les BCR sont un outil reconnu à l'article 47 du Règlement Général sur la Protection des Données (« RGPD »)*. Elles sont juridiquement contraignantes et respectées par les entités signataires du groupe Hermès, quel que soit leur pays d’implantation, ainsi que par tous leurs salariés.", "Nos BCR incluent :", "La désignation d'un responsable de la protection des données ;", "Des engagements de sécurité des données ;", "Un programme d’audit pour vérifier l’application des BCR ;", "Un programme interne de gestion des demandes des clients sur leurs données ;", "Un programme de formation pour nos employés impliqués dans le traitement de données personnelles de nos clients ;", "La publication des BCR sur Internet et sur notre Intranet et la mise à disposition d’une copie de celles-ci sur demande.", "Pour consulter le texte complet de nos BCR, cliquez ici.", "* Le RGPD est un règlement européen qui encadre le traitement des données personnelles sur le territoire de l’Union européenne. Il a été adopté le 27 avril 2016 et devenu d’application obligatoire le 25 mai 2018. Les nouvelles règles prévues par le RGPD consistent notamment à donner aux personnes plus de contrôle sur leurs données personnelles et à renforcer le rôle des autorités nationales de protection des données.", "Organisation du Groupe Hermès", "Country — Company — Address", "France — HERMES INTERNATIONAL SCA — 24 rue du Faubourg Saint-Honoré 75008 Paris France", "France — HERMES SELLIER SAS — 24 rue du Faubourg Saint-Honoré 75008 Paris France", "France — COMPTOIR NOUVEAU DE LA PARFUMERIE (HERMES PARFUM) SA — 23 rue Boissy d'Anglas 75008 Paris France", "France — COMPAGNIE DES CRISTALLERIES DE SAINT LOUIS SAS — SAINT-LOUIS-LES-BITCHE 57620 Saint-Louis-lès-Bitche France", "France — JOHN LOBB SAS — 23 rue Boissy d'Anglas 75008 Paris France", "France — PUIFORCAT SAS — 48 avenue Gabriel 75008 Paris France", "Argentina — HERMES ARGENTINA S.r.l — Avenida Alvear, 1981 Planta Baja, Unidad 1 1129 Buenos Aires Argentina", "Australia — HERMES AUSTRALIA PTY LIMITED LTD — Level 11, 70 Castlereagh Street NSW 2000 Sydney Australia", "Austria — HERMES AUSTRIA GMBH GmbH — Gonzagagasse 17 1010 Vienna Austria", "Belgium — HERMES BENELUX NORDICS SA — Rue de Brederode, 10 1000 Brussels Belgium", "Brazil — HERMES DO BRASIL INDUSTRIA E COMERCIO LTDA L.T.D.A. — Avenida Magalhaes de Castro, n° 12.000 Loja 32, Piso Terreo, Jardim Panarama, CEP 05502-001 Sao Paulo Brazil", "Canada — HERMES CANADA INC. Corporation — 130 Bloor Street West, TORONTO, ONTARIO, M5S 1N5, CANADA M5S 1N5 Toronto Canada", "China — HERMES (CHINA) Co.,Ltd LTD — Unit 130, Shanghai Plaza 66, N° 1266, West Nanjing Road, Shanghai, 200040, PRC 200040 Shanghai China", "China — HERMES (CHINA) TRADING CO. LTD Limited liability company — Building No. 12, No.211, 213, 215 and 227 Middle Huaihai Road, Shanghai PRC Shanghai 200021 China", "China — JOHN LOBB (HONG KONG) LIMITED Corporation — 42F & 43F, Lee Garden One, 33 Hysan Avenue, Causeway Bay, Hong Kong Hong Kong China", "China — JOHN LOBB (SHANGHAI) TRADING AND COMMERCIAL CO., LIMITED Limited liability company — Unit 308, 3rd Floor, Plaza 66, No.1266 West Nanjing Road, Jingan District 200021 Shanghai China", "Czech Republic — HERMES PRAGUE, a.s SA — Parizka 12/120 110 00 Prague Czechia", "Denmark — HERMES DENMARK ApS Anpartsselskab (ApS) — Højbro Plads 4 1112 Copenhagen Denmark", "Germany — HERMES GERMANY GMBH GMBH — Marstallstrasse 8, 80539 Munich Germany", "Greece — HERMES GRECE A.E A.E — Rue Stadiou 4 & rue Voukourestiou 1 105 64 Athens Greece", "Hong Kong — HERLEE LIMITED LTD — 42F & 43F, Lee Garden One, 33 Hysan Avenue, Causeway Bay, Hong Kong Hong Kong Hong Kong", "Hong Kong — HERMES ASIA PACIFIC Ltd LTD — 42F & 43F, Lee Garden One, 33 Hysan Avenue, Causeway Bay, Hong Kong Hong Kong Hong Kong", "India — HERMES INDIA RETAIL AND DISTRIBUTORS PRIVATE LIMITED Private Limited Company de droit Indien — C/o IFCCI, DLTA Complex, RK Khanna Stadium, 1st Floor (Gate 3), 1, Africa Avenue, New Delhi - 110 029 110024 New Delhi India", "Italy — HERMES ITALIE S.P.A — Via Pisoni, 2 20121 Milan Italy", "Japan — JOHN LOBB JAPAN Kabushiki Kaisha / Limited Liability Company — Kishimoto-building 10F, 2-2-1, Marunouchi, Chiyoda, 100-0005, Tokyo, Japan", "Japan — HERMES JAPON CO., LTD Kabushiki Kaisha / Limited Liability Company — 4-1, Ginza 5 - Chome, Chuo-Ku 104-0061 Tokyo Japan No.1, Jalan Dutamas 1 50480 Kuala Lumpur Malaysia", "Malaysia — HERMES RETAIL (MALAYSIA) Sdn. Bhd. Private Company Limited by Shares — Level 6, Menara 1 Dutamas Solaris Dutamas Solaris Dutamas No.1, Jalan Dutamas 1 50480 Kuala Lumpur Malaysia", "Mexico — HERMES DE PARIS (MEXICO), S.A. de C.V. SA de CV — Calle Montes Urales 715, Oficina 502, Col. Lomas de Chapultepec, 11000 CDMX Mexico D.F. Mexico", "Monaco — HERMES MONTE-CARLO SA — 11-13-15 avenue de Monte-Carlo 98000 Monaco Monaco", "Norway — HERMES NORWAY AS AS (Aksjeselskap) — Nedre Slottsgate 15 0157 Oslo Norway", "Poland — HERMES POLOGNE SP. Z O.O Limited liability company — Ul. Krakowskie Przedmiescie 13 00-071 Warsaw Poland", "Portugal — HERMES INTERNACIONAL PORTUGAL, LDA Lda — Largo do Chiado n° 9 1200-108 Lisbon Portugal", "Russia — HERMES RUS Société par actions à capital fermé — 4, Nizhny Kiselny Sidestreet, Floor 5, Premises 1, Room 15 107031 Moscow Russia", "Singapore — BOISSY RETAIL PTE LTD Private Company Limited by Shares — 501 Orchard Road #04-07/08 Wheelock Place 238880 Singapore Singapore", "Singapore — BOISSY SINGAPORE PTE LTD Private Limited Company — One Marina Boulevard # 28-00 018989 Singapore Singapore", "Singapore — HERMES E-MESA PTE. LTD Private Company Limited by Shares — 1 Marina Boulevard #28-00 018989 Singapore Singapore", "Singapore — HERMES SINGAPORE (RETAIL) Pte Ltd Private Limited Company — One Marina Boulevard # 28-00 018989 SIngapore Singapore", "Singapore — HERMES SOUTH ASIA Pte Ltd Private Limited Company — 1 Marina Boulevard #28-00 ONE MARINA BOULEVARD 018989 Singapore Singapore", "Singapore — HERMES TRAVEL RETAIL ASIA LTD — One Marina Boulevard # 28-00 018989 Singapore Singapore", "South Korea — HERMES KOREA yuhan hoesa — 630-26 Sinsa-dong, Gangnam-gu, 135-895 Seoul South Korea", "Spain — HERMES IBERICA SA — Paseo de la Castellana 28 28046 Madrid Spain", "Sweden — HERMES SWEDEN AB AB (Aktiebolag) — NK 243 111 77 Stockholm Sweden", "Switzerland — HERMES (SUISSE) SA — 1 rue Robert Céard 1204 Geneva Switzerland", "Switzerland — LA MONTRE HERMES SA — Erlenstrasse 31A 2555 Brügg Switzerland", "Thaïland — SAINT HONORE (BANGKOK) Ltd LTD — Ecoplex, 57 Wireless Road, Lumpini, Pathumwan 10330 Bangkok Thaïland", "Turkey — HERMÈS ISTANBUL ÇANTACILIK, TEKSTIL VE IPEK ÜRÜNLERI TICARET LIMITED SIRKETI SARL — Ünalan Mahallesi, Libadiye Caddesi, Dış Kapı No:82F İç Kapı No:9 Üsküdar Istanbul Turkey", "United Arab Emirates — Faubourg Middle East FZCO (Free Zone Company) — Jebel Ali Free Zone Dubai United Arab Emirates", "United Arab Emirates — Hermès Middle East South Asia Pte. Ltd Company — 103 - 01 / 08 Dubai Design District, Dubai Dubai United Arab Emirates", "United Kingdom — HERMES (G.B.) LIMITED Private Company Limited by Shares — 8 Hinde Street W1U 3BQ London United Kingdom", "United Kingdom — HERMES PARFUMS GB LIMITED Private Company Limited by Shares — 10-12 Blanford Street W1U 4AZ London United Kingdom", "United Kingdom — J.L & COMPANY LIMITED LTD — Westminster Works, 1 Oliver Street NN2 7JL Northampton United Kingdom", "United States — FAUBOURG GUAM INC. — 331 Tumon Sands Plaza 1082 Pale San Vitores Rd TUMON GUAM 96913 Guam United States of America", "United States — HERMES OF PARIS INC Corporation — 55 East 59th street NYC - 10022 10022 New York United States of America"] },
  legal: { title: "Mentions légales", body: ["HERMES SELLIER", "Société par actions simplifiée", "Capital social : 4 976 000€", "Siège social : 24, rue du faubourg Saint-Honoré 75008 Paris", "N° de RCS Paris : 696 520 410", "Téléphone : +33 (0)1 40 17 47 17", "Directeur de la publication : Axel Dumas", "L'Etablissement responsable du service, vendeur des produits offerts à la vente sur le site Hermes.com est HERMÈS SELLIER, qui dispose du droit de vendre une sélection de produits Hermès sur le réseau Internet en France.", "HERMÈS SELLIER", "Société par Actions Simplifiée", "Capital social : 4 976 000€", "Siège social : 24, rue du faubourg Saint-Honoré 75008 Paris", "N° de RCS Paris: 696 520 410", "SIRET : 696 520 410 00023", "N° TVA inta-communautaire : FR 46696520410", "Tél. : +33 (0)1 40 17 47 17", "Courrier électronique : contact.client@hermes.com", "Smile", "20, rue des Jardins", "92600 Asnières (France)", "Tél. : +33 (0)1 41 40 11 00", "Défilé femme printemps-été 2027", "BK France – Film", "Studio Frédéric Sanchez – Musique", "Filippo Fior – Photographie runway", "Salvadore Dragone et Gianluca Carraro – Photographie détails", "Thue Nørgaard – Photographie ambiance", "Zoé Joubert - Photographie ambiance", "Virgile Guinard – Photographie Backstage", "Musique", "“La Paloma”", "Performed by Maxime Denuc", "Written and Composed by Maxime Denuc", "Published by Maxime Denuc", "Courtesy of Maxime Denuc and light-years", "“Cosmo”", "Performed by Actress", "Written and Composed by Darren J. Cunningham", "Published by Concord Music Publishing SARL represented by Because Editions", "Courtesy of Ninja Tune Ltd", "“Olahni”", "Performed by Robag Wruhme", "Written and Composed by Gabor Schablitzki", "Published by Budde Music France", "Courtesy of Cocoon Recordings", "“Farewell”", "Performed by Lusine", "Written and Composed by Jeff Michael McIlwain", "Courtesy of Ghostly International", "\"LOOK OUT FOR ME: FOUR TET VERSION\"", "Performed by Turnstile & Four Tet", "Written and Composed by Brendan YATES, Patrick MCCRORY, Franz LYONS, Daniel FANG", "Produced by Four Tet", "Published by Concord Music Publishing SARL represented by Because Editions", "Courtesy of Warner Music UK Ltd and Four Tet", "“Impreza”", "Performed by Maxime Denuc", "Written and Composed by Maxime Denuc", "Published by Maxime Denuc", "Courtesy of Maxime Denuc and light-years", "“Quite A Way Away”", "Performed by Gareth Dickson", "Written and Composed by Gareth Dickson", "Published by Mute Song Ltd", "Courtesy of 12k / Gareth Dickson", "“Pentho”", "Performed by Robag Wruhme", "Written and Composed by Gabor Schablitzki", "Published by Budde Music France", "Courtesy of Cocoon Recordings", "“Fi”", "Performed by Bby Eco", "Written, recorded and arranged by Joris Benjamins", "Additional production by Go Me", "©℗ Bby Eco 2026", "“Life’s What You Make It”", "Performed by Talk Talk", "Written and Composed by Mark Hollis, Tim Friese-Greene", "Published by Hollis Songs Ltd, Concord Music Publishing SARL represented by Because Editions", "Courtesy of Warner Music UK Ltd", "Défilé femme automne-hiver 2026", "BK France – Film", "Studio Frédéric Sanchez – Musique", "Filippo Fior – Photographie runway", "Salvadore Dragone et Gianluca Carraro – Photographie détails", "Johnny Dufort – Photographie ambiance", "Zoé Joubert - Photographie ambiance", "Villa Eugénie – Photographie scénographie", "Musique", "\"Pop Secret (1970)\"", "Performed by Bernard Parmegiani", "Written and Composed by Bernard Parmegiani", "Published by Transversales Disques", "Courtesy of Transversales Disques", "\"Pjutis\"", "Performed by Girnu Giesmes", "Written and Composed by Laurynas Jukonis", "Published by Girnu Giesmes", "“Murtoneste”", "Performed by Pan Sonic", "Written and Composed by Mika Vainio, Ilpo Väisänen & Sami Salo", "Published by Mute Song Ltd", "Licensed courtesy of Mute Records, a BMG Company", "“Puchacze\"", "Performed by Tomasz Stańko, Janusz Skowron, Witold Szczurek, Tadeusz Sudnik", "Written and Composed by Tomasz Stańko", "Published by the Estate of Tomasz Stańko, the Estate of Janusz Skowron, Witold Szczurek, Tadeusz Sudnik", "© 2025 Polskie Radio / ℗ 2025 Polskie Radio", "Courtesy of Polskie Radio", "\"A Warm Place”", "Performed by Nine Inch Nails", "(P) 1994 TVT/ Interscope Records", "Written by Trent Reznor", "Pub. by Leaving Hope Music, Inc. Admin by Kobalt Music Publishing France", "With the authorization of Universal Music Publishing", "\"Gaivalai Ant Grandiniu\"", "Performed by Girnu Giesmes", "Written and Composed by Laurynas Jukonis", "Lyrics: Marius Burokas (from the poem “Para\")", "Published by Girnu Giesmes", "Courtesy of Girnu Giesmes", "“Pretty Fly” (from “Night Of The Hunter”)", "Performed by Mikado", "Written by Walter Schumann", "Used with Permission from Bourne France on behalf of Bourne Co.", "Courtesy of Cz", "\"Garden Of Eden\"", "Performed by YOM", "Written and Composed by YOM", "Published by Baco Publishing", "Courtesy of Planètes Rouges", "Défilé femme automne-hiver 2026 — Le second chapitre", "Studio BK – Vidéo", "Studio Frédéric Sanchez – Musique", "Filippo Fior – Photographie défilé", "Salvatore Dragone et Gianluca Carraro – Photographie détails", "Max Farago – Photographie d’ambiance", "Justin Leveritt – Photographie d’ambiance", "Vincent Tullo – Photographie décor", "Musique", "“Living Room Music: To Begin”", "Performed by Gert Sorensen, Vocal Group Ars Nova, Tamas Veto", "Written and Composed by John Cage", "Published by Peters Edition Limited a part of Wise Music Group", "Courtesy of Mode Records", "“Libre Parcours”", "Performed by René Aubry", "Written and Composed by René Aubry", "(p) As de Coeur", "© Music Box Publishing", "Courtesy of Music Box Publishing", "“Chase Me Now“", "Performed by Ariel Kalma", "Written and Composed by Ariel Kalma", "Published by RVNG Intl.", "Courtesy of RVNG Intl.", "“Be Yr Own Abyss”", "Performed by Ben Vida, Nina Dante", "Written and Composed by Ben Vida", "Published by Ben Vida", "Courtesy of Shelter Press", "“I Listen 1”", "Performed by Milian Mori", "Composed by Milian Mori", "Published by Raster Noton Edition", "(p) & (c) 2022 Raster", "Courtesy of Budde Music France", "“Willow Weep For Me”", "Performed by Flea", "Written by Ann Ronell", "Used with Permission from Bourne France (o/b/o Bourne Co.) & The Songwriters Guild of America", "Nonesuch Records Inc, under exclusive license from Trumpet Cosmos Inc", "Licensed courtesy of Warner Music UK Ltd", "“Drifting Circles”", "Written and Performed by Anne Müller", "Published by Erased Tapes Music", "Courtesy of Erased Tapes Records", "“Hubris, Pt. 1” - 10th Anniversary Remaster", "Written and performed by Oren Ambarchi", "Published by Touch Music", "Courtesy of Black Truffle", "“Riparian”", "Performed by Kaitlyn Aurelia Smith", "Written and Composed by Kaitlyn Aurelia Smith", "Published by Domino Publishing Company Ltd", "Courtesy of Western Vinyl", "\"The Loss Of Small Detail\"", "Vocal Stem Performed by Natalia Panzer", "Written and Composed by Natalia Panzer", "Published by Natalia Panzer", "Courtesy of Natalia Panzer and blush", "“Bette Davis Eyes”", "Performed by Kim Carnes", "By Jackie De Shannon and Donna Weiss", "Plain and Simple Music (SESAC) and Donna Weiss Music, Inc. (BMI)", "All rights administered by WARNER CHAPPELL NORTH AMERICA LTD.", "(P) 1981 Capitol Records, LLC", "Avec l’aimable autorisation d’Universal Music France", "Défilé homme hiver 2026", "Film – Jean-Marie Vaude", "Photographies runway – Filippo Fior", "Photographies ambiance – Bruno Staub", "Direction artistique musicale – Thierry Planelle", "Musique", "“Bed Stuy '79”", "Performed by Vanessa Van Ness", "Written and Composed by Vanessa Jane Brown (ASCAP)", "Published by Vanessa Van Ness Music", "Courtesy of Vanessa Van Ness", "“Get Around To It”", "Performed by Arthur Russell", "Written and Composed by Arthur Russell", "Published by Domino Publishing Company Ltd", "Courtesy of Audika / Rough Trade Records", "“Baby Won't You Try Me”", "Performed, written and produced by Peven Everett", "All instruments and vocals by Peven Everett", "Studio Confession Ent. ASCAP", "“Ugly”", "Performed by Mark William Lewis", "Written and Composed by Mark William Lewis", "Produced by Mark William Lewis & James Neville", "Published by Marc William Lewis", "Courtesy of A24 Music", "“For You”", "Performed by Joe Goddard, Michael Mayer", "Written and Composed by Joe Goddard, Michael Mayer", "Published by BMG Rights Management (UK) Limited with the authorisation of BMG Rights Management (France) & Kompakt", "Courtesy of !K7 Records", "“Forever Man - 1999 Remaster”", "Performed by Eric Clapton", "Written and Composed by Jerry Lynn Williams", "Published by BMG Rights Management (UK) Limited, with the authorisation of BMG Rights Management (France) & Universal Songs of Polygram International, Inc. (BMI) with the authorisation of Universal Music Publishing", "Courtesy of Bushbranch / Surfdog Records", "Podcast", "Concept – Géraldine Sarratia", "Musique originale – Jean-Baptiste de Laubier (compositeur, artiste-interprète), Savoir Faire (éditeur), Para One SARL (producteur)", "Voix du narrateur – Pierre Hancisse", "Voix de Pénélope – Jenna Thiam", "Un air de légèreté", "Production : Paradiso Media", "Textes : Clément Benech, Stéphane Foenkinos, Victor Pouchet, Florent Bernard, Jonathan Lambert", "Musique originale : Chapelier Fou", "Voix : Hélène Rossignol, Stéphane Foenkinos, Christian Hecq, Léonor Oberson, Marie Petiot, Jonathan Lambert"] },
  env: { title: "Caractéristiques environnementales", body: ["Fiche produit relative aux qualités et caractéristiques environnementales", "Saisir la référence produit *", "Pour en savoir plus sur l’empreinte écologique de votre produit, renseignez dans la barre de recherche la référence indiquée sur la facture, sur l’étiquette, ou sur la page consacrée au produit en veillant à respecter les espaces.", "NOS EMBALLAGES", "BOITE ORANGE EN CARTON", "Ce produit contient au moins 61% de matière recyclée", "Produit majoritairement recyclable", "EMBALLAGE E-COMMERCE", "Ce produit contient au moins 80% de matière recyclée", "Produit majoritairement recyclable", "BOITE ORANGE EN CARTON AVEC CALAGE EN MOUSSE", "Ce produit contient au moins 47% de matière recyclée", "SAC ORANGE", "Ce produit contient au moins 40% de matière recyclée", "Produit majoritairement recyclable", "ECRIN ORANGE", "Ce produit ne contient pas de matière recyclée", "Ce produit est réutilisable", "RUBAN BOLDUC", "Ce produit ne contient pas de matière recyclée", "HOUSSE VÊTEMENT", "Ce produit ne contient pas de matière recyclée", "Ce produit est réutilisable", "HOUSSE CHEVRON", "Ce produit ne contient pas de matière recyclée", "Ce produit est réutilisable"] },
  guarantee: { title: "Vos droits au titre de la garantie légale", body: ["GARANTIE LÉGALE", "Protection offerte par la garantie légale minimale de deux ans sur des biens vendus dans l’Union européenne.", "Dans certains pays, la période de garantie légale est plus longue. Pour les biens d’occasion, une période plus courte peut s’appliquer, mais elle ne peut être inférieure à un an.", "Pour en savoir plus sur vos droits dans un pays donné, scannez le code QR ci-dessous ou consultez le vendeur.", "europa.eu/youreurope/garanties", "Les consommateurs peuvent faire valoir leurs droits au titre de la garantie légale de conformité, par exemple si les biens:", "ne correspondent pas à la description;", "ne fonctionnent pas comme prévu.", "Les vendeurs sont responsables de tout défaut de conformité qui existait au moment de la livraison des biens et qui apparaît pendant la période de garantie légale. Les vendeurs se trouvant dans une telle situation sont tenus de proposer:", "une réparation gratuite ou un remplacement gratuit;", "dans certains cas, une réduction de prix ou un remboursement intégral.", "Que faire si vous recevez des biens non conformes:", "1 contactez le vendeur dès que possible pour signaler le problème;", "2 fournissez une preuve d’achat, telle qu’un reçu, une facture ou un relevé bancaire.", "GARAN", "Les vendeurs et les producteurs peuvent également offrir des garanties commerciales, qui s’appliquent indépendamment de la garantie légale. Par exemple, il se peut que votre bien affiche ce label GARAN, représentant une garantie commerciale de durabilité offerte par le producteur sans frais supplémentaires et s’appliquant à l’ensemble du bien."] },
  accessibility: { title: "Accessibilité : partiellement conforme", body: ["Hermès s’engage à rendre son site accessible conformément à l’article 47 de la loi n° 2005-102 du 11 février 2005 et à l’article 16 de la loi n°2023-171 du 9 mars 2023.", "À cette fin, l’entreprise met en œuvre la stratégie et les actions suivantes : le Schéma pluriannuel de mise en accessibilité ainsi que le Plan d’actions sont en cours de rédaction et seront publiés prochainement. Cette déclaration d’accessibilité s’applique à https://www.hermes.com/fr/", "La présente déclaration d’accessibilité s’applique au site Hermes.com (https://www.hermes.com/fr/)", "État de conformité", "Hermès s’engage à aller au-delà du respect des critères du RGAA version 4.1, en considérant tous les critères d’accessibilité de la norme européenne EN 301 549 (v3.2.1).", "La méthodologie d’audit se base sur le Référentiel d'Évaluation de l'Accessibilité Web (RAWeb 1.1), seule méthode opérationnelle publiée à ce jour pour vérifier l’ensemble des critères de la norme européenne.", "Le site Hermes.com (https://www.hermes.com/fr/) est partiellement conforme avec le RGAA version 4.1, en raison des non-conformités énumérées dans la section « Résultats des tests ».", "De ce fait il est non conforme à la norme européenne d’accessibilité EN 301 549.", "Résultats des tests", "L’audit de conformité réalisé par la société Access42 révèle que le site est conforme à **81,08 %** au RGAA version 4.1.", "Le taux moyen de conformité du service en ligne s’élève à **91,44%**. Les résultats des **tests sont décrits ci-dessous.**", "Contenus non-accessibles", "Les non-conformités concernent les images, les couleurs, les scripts, les éléments obligatoires, la structuration, la présentation, les formulaires et la navigation.", "Dérogations pour charge disproportionnée", "Pas de décharge identifiée.", "Les contenus cartographiques fournis par GoogleMap servent à la localisation : une alternative textuelle est présente.", "Les vidéos diffusées en direct", "Les contenus tiers"] },
  sitemap: { title: "Plan du site", body: ["La maison Hermès (heading + text links)", "L'excellence d'Hermès", "Hermès dans le monde", "Développement durable", "Fondation d'entreprise Hermès", "Talents", "Presse", "Finance", "Journées Européennes des Métiers d'Art", "Nos maisons partenaires", "Univers et collections (text links)", "L'hiver sera conte", "Parfums et maquillage", "Femme", "Homme", "Maison", "Le Monde Hermès", "Le Petit h", "Éditions limitées", "Objets Sur Mesure", "Services (text links)", "Nos magasins", "La carte cadeau", "Personnalisation", "Prendre soin de vos objets", "FAQ", "Commandes (text links)", "Suivre ma commande", "Livraison et retours", "Paiement", "Conditions générales de vente", "Conditions générales d'utilisation", "Données personnelles", "Politique des cookies", "The page then lists the full category navigation (Femme, Homme,", "Maroquinerie, Bijouterie, Montres, Parfums et maquillage, Maison et art de", "vivre, Équitation, Cadeaux, plus the mega-menu group links) — the same", "structure as the clone's own sitemap page, which already mirrors the", "catalogue navigation."] },
};

// Contact form, per the original hermes.com/fr/fr/contact-us/ (audited
// 2026-11-23): labels ABOVE every field, underline-only inputs (no boxes,
// no placeholders), "Expected format" hints under e-mail and telephone,
// area code as a flag + "US +1" control, subject as a custom dropdown with
// the original's exact 12 options, message ~95px tall, consent on the left
// with a fixed ~200px SEND button right-aligned on the same row.
const SUBJECTS = ["Informations sur un objet", "Suivi de commande", "Retours et échanges pour des achats en ligne", "Retours et échanges pour des achats en magasin", "Expérience client", "Entretien et réparation des objets", "Presse et communication", "Sur-mesure", "Spécialiste en meubles", "Spécialiste en équitation", "Accessibilité du site", "Autre"];

function ContactForm({ settings, go }: { settings: Settings; go: (v: View, opts?: { restore?: boolean }) => void }) {
  const [f, setF] = useState({ first: "", last: "", email: "", area: "FR +33", phone: "", subject: "", message: "" });
  const [sent, setSent] = useState("");
  const [err, setErr] = useState("");
  const [subjectOpen, setSubjectOpen] = useState(false);
  const [subjectTouched, setSubjectTouched] = useState(false);
  const subjectInvalid = subjectTouched && !f.subject;
  // Underline-only field (original): no box, no side/top borders; grey
  // underline turning black on the active field.
  const fieldCls = "w-full rounded-none border-0 border-b border-black/30 bg-transparent px-0 py-2 text-sm text-black focus:border-black focus:outline-none";
  const labelCls = "mb-0.5 block text-xs text-neutral-700";
  const flag = (
    <span aria-hidden="true" className="inline-block h-[13px] w-[19px] shrink-0 overflow-hidden border border-black/10" title="France">
      <span className="block h-full w-full" style={{ background: "linear-gradient(to right, #002654 0 33.3%, #ffffff 33.3% 66.6%, #ed2939 66.6% 100%)" }} />
    </span>
  );
  const chevron = <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>;
  if (sent) return <p className="mt-6 border border-black/15 bg-[#fffcf7] p-5 text-sm" role="status">{sent}</p>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f.first || !f.last || !isValidEmail(f.email) || !/^\d{8,}$/.test(f.phone.replace(/\D/g, "")) || !f.message || !f.subject) {
      setSubjectTouched(true);
      setErr("Veuillez compléter tous les champs — le numéro de téléphone doit comporter au moins 8 chiffres.");
      return;
    }
    // No email backend exists in this build: the message is saved locally
    // for the admin (Admin Panel > Chat tab) instead of being dropped.
    const saved = await api.contactMessage({ first: f.first, last: f.last, email: f.email, subject: f.subject, message: f.message });
    if (!saved.ok) { setErr("Votre message n'a pas pu être enregistré. Veuillez vérifier votre adresse e-mail et réessayer."); return; }
    setErr(""); setSent(`Merci, ${f.first}. Votre message au sujet de « ${f.subject} » a bien été envoyé — le service client vous répondra à l'adresse ${f.email}.`);
  };
  return (
    <form className="mt-2 space-y-9" onSubmit={submit}>
      <p className="text-xs text-neutral-500">* Informations requises</p>
      <div className="grid gap-x-8 gap-y-9 sm:grid-cols-2">
        <div>
          <label className={labelCls} htmlFor="cf-first">Prénom *</label>
          <input id="cf-first" aria-label="Contact first name" maxLength={100} className={fieldCls} value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} />
        </div>
        <div>
          <label className={labelCls} htmlFor="cf-last">Nom *</label>
          <input id="cf-last" aria-label="Contact last name" maxLength={100} className={fieldCls} value={f.last} onChange={(e) => setF({ ...f, last: e.target.value })} />
        </div>
      </div>
      <div>
        <label className={labelCls} htmlFor="cf-email">E-mail *</label>
        <input id="cf-email" aria-label="Contact email" type="email" maxLength={254} className={fieldCls} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <p className="mt-1 text-xs text-neutral-500">Format attendu: nomprenom@domaine.com</p>
      </div>
      <div className="flex items-start gap-8">
        <div className="w-[140px] shrink-0">
          <label className={labelCls} htmlFor="cf-area">Indicatif *</label>
          <div className="flex items-center gap-2 border-b border-black/30 py-2 focus-within:border-black">
            {flag}
            <select id="cf-area" aria-label="Contact area code" className="w-full appearance-none bg-transparent text-sm text-black focus:outline-none" value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>
              <option value="FR +33">FR +33</option>
            </select>
            <span className="text-neutral-500">{chevron}</span>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          <label className={labelCls} htmlFor="cf-phone">Numéro de téléphone *</label>
          <input id="cf-phone" aria-label="Contact telephone" maxLength={20} className={fieldCls} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          <p className="mt-1 text-xs text-neutral-500">Format attendu : numéro de téléphone avec au moins 8 chiffres</p>
          {/* hermes.com shows a second hint under the telephone field. */}
          
        </div>
      </div>
      <div className="relative">
        <button type="button" aria-label="Contact subject" aria-expanded={subjectOpen} className={`flex w-full items-center justify-between border-b bg-transparent px-0 py-2 text-left text-sm focus:outline-none ${subjectInvalid ? "border-red-700" : "border-black/30 focus:border-black"}`} onClick={() => { if (subjectOpen) { setSubjectOpen(false); setSubjectTouched(true); } else setSubjectOpen(true); }}>
          <span className={f.subject ? "text-black" : "text-neutral-500"}>{f.subject || "Veuillez sélectionner un sujet *"}</span>
          <span className="text-neutral-500">{chevron}</span>
        </button>
        {subjectInvalid && <p className="mt-1 text-xs text-red-700" role="status">Informations requises</p>}
        {subjectOpen && (
          <>
            <button aria-hidden="true" tabIndex={-1} className="fixed inset-0 z-10 cursor-default" onClick={() => { setSubjectOpen(false); setSubjectTouched(true); }} />
            <ul className="absolute left-0 right-0 z-20 mt-1 max-h-72 overflow-auto border border-black/15 bg-white py-1 shadow-md">
              {SUBJECTS.map((s) => <li key={s}><button type="button" className="block w-full px-4 py-2 text-left text-sm text-black hover:bg-[#f6f1eb]" onClick={() => { setF({ ...f, subject: s }); setSubjectOpen(false); setSubjectTouched(true); }}>{s}</button></li>)}
            </ul>
          </>
        )}
      </div>
      <div>
        <label className={labelCls} htmlFor="cf-message">Votre message *</label>
        <textarea id="cf-message" aria-label="Contact message" maxLength={2000} className={fieldCls} rows={4} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} />
      </div>
      {err && <p className="-mt-4 text-sm text-red-700" role="status">{err}</p>}
      <div className="flex items-end justify-between gap-6">
        <p className="max-w-[520px] text-xs leading-5 text-neutral-600">En envoyant ce message, vous acceptez les <button type="button" aria-label="Conditions Générales d'Utilisation" className="underline" onClick={() => go({ t: "page", page: "terms" })}>Conditions Générales d'Utilisation<span className="sr-only"> (nouvelle fenêtre)</span></button> et consentez au traitement de vos données, conformément à la <button type="button" aria-label="Politique de confidentialité d'Hermès" className="underline" onClick={() => go({ t: "page", page: "privacy" })}>Politique de confidentialité d'Hermès<span className="sr-only"> (nouvelle fenêtre)</span></button>.</p>
        <button aria-label="Send contact message" type="submit" className="h-10 w-[200px] shrink-0 bg-black text-[11px] font-semibold uppercase tracking-[0.2em] text-white">Envoyer</button>
      </div>
    </form>
  );
}

// ---- FAQ pages -----------------------------------------------------------
// The original's France FAQ (hermes.com/fr/fr/faq/), live-read 2026-11-23:
// H1 "Une question ?", 4 groups (ACHAT EN LIGNE, COMPTE CLIENT, OBJETS,
// LA MAISON HERMÈS), 23 sub-topics, 91 Q&A verbatim French
// (full-audit/france-faq-full-2026-11-23.json). Topic URL:
// /fr/fr/faq/<group>/<slug>/ + the first question's numeric anchor.
// A topic page has a "← RETOUR" button, a left sidebar of the 4 groups
// (only one expanded at a time; the active topic's group expanded), the
// topic's accordions (single-open, + / − at right, the URL hash follows
// the open question where known), and an "Encore des questions ?" card
// overlapping the wide still-life banner. The landing page shows the
// groups + items and NO card (the footer service strip follows instead).
// Only 5 first-question hashes are known (navigation 3748, livraison
// 4960, disponibilite 4991, entretiens-et-reparation 5005,
// authentication 5006); questions without a hash leave the URL fragment
// untouched when opened. Answers are single p blocks — the extraction
// flattened the original's line breaks / lists (known gap). Inline
// [label](target) markers render as links: contact / account / stores /
// privacy / terms / home go to the clone page, anything starting
// http(s):// or mailto: opens externally. Only URLs visible in the
// extracted text are linked (e.g. fr.stores.hermes.com). Sidebar item
// order and wording are the original's own. The index's rotating
// "QUESTIONS FRÉQUENTES" block is NOT built (it rotates per load).
type FaqBlock = { t: "p" | "li" | "h"; text: string };
type FaqQa = { q: string; hash?: string; blocks: FaqBlock[] };
type FaqTopic = { slug: string; group: string; label: string; qas: FaqQa[] };
const FAQ_TOPICS: FaqTopic[] = [
  { slug: "navigation", group: "achat-en-ligne", label: "Navigation", qas: [
    { q: "Quelle est la disponibilité des objets publiés sur le site ?", hash: "3748", blocks: [
      { t: "p", text: "Tous les objets proposés à la vente sur notre e-boutique Hermes.com sont disponibles. Si vous souhaitez commander un objet en quantité importante, nous vous invitons à contacter le Service Clients par téléphone ou par e-mail." },
    ] },
    { q: "Comment naviguer de manière optimale sur Hermes.com ?", blocks: [
      { t: "p", text: "Afin de rendre votre expérience sur Hermes.com la plus agréable possible, nous vous conseillons d'utiliser la dernière génération de votre navigateur. Si vous visitez notre site depuis une version antérieure, nous ne garantissons pas que vous puissiez apprécier toutes ses fonctionnalités. Notez que votre navigateur doit accepter les cookies et doit être compatible SSL." },
    ] },
    { q: "Les couleurs des objets sur le site sont-elles précises ?", blocks: [
      { t: "p", text: "Chaque objet est photographié dans l'optique de mettre en avant le détail et la qualité. Ce sont donc bien les couleurs réelles que nous diffusons. Néanmoins, il se peut que les couleurs varient légèrement d'un ordinateur à l'autre." },
    ] }
  ] },
  { slug: "livraison", group: "achat-en-ligne", label: "Livraison", qas: [
    { q: "Quels sont les délais de livraison ?", hash: "4960", blocks: [
      { t: "p", text: "Délais de livraison pour Noël : Livraisons en France au plus tard le jeudi 24 décembre, pour toute commande validée avant 14H le : lundi 21 décembre avec Colissimo mardi 22 décembre avec Chronopost Livraisons avec le choix du retrait dans l’un de nos magasins parisiens au plus tard le jeudi 24 décembre, pour toute commande validée avant le mercredi 23 décembre 17H. Livraisons de 15H à 19H le jeudi 24 décembre avec le service Chronopost Sameday, pour toute commande validée le jeudi 24 décembre avant 10H. Livraisons au plus tard le jeudi 24 décembre en Allemagne, Autriche, Belgique, Espagne, Italie, Luxembourg, Pays-Bas, Pologne, Portugal, République tchèque, pour toute commande validée jusqu'à 12H le : vendredi 18 décembre en mode Standard mardi 22 décembre en Express Livraisons au plus tard le jeudi 24 décembre au Danemark, Finlande, Irlande, Suède, Norvège, pour toute commande validée jusqu'à 12H le : jeudi 17 décembre en mode Standard lundi 21 décembre en Express Livraisons en France continentale : Les délais du service du service CHRONOPOST – Express et de COLISSIMO Standard sont de : deux (2) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ; trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré. Concernant la Corse, les délais du service CHRONOPOST Express et COLISSIMO Standard sont de trois (3) jours ouvrés pour toute commande validée un jour ouvré. Livraisons à Paris et Ile de France : Les délais du service CHRONOPOST – Sameday : Pour toute commande éligible passée et validée avant 14 heures, la livraison s'effectue le jour même entre 18h et 21h30, du lundi au samedi (hors jours fériés). Un appel téléphonique vous sera adressé 15 minutes avant l'arrivée du livreur. La livraison s'effectue obligatoirement au destinataire indiqué sur la commande, avec remise en main propre contre signature. En cas d'absence lors de la présentation du colis, une nouvelle tentative de livraison sera effectuée le lendemain entre 18h et 21h30, précédée d'un appel téléphonique 15 minutes avant. Notre service client est disponible jusqu'à 19h. Au-delà de cet horaire, notre partenaire Chronopost prend le relais et reste à votre disposition au 01 41 84 48 93 jusqu'à 21h30. Livraisons vers le la Belgique, le Luxembourg, les Pays-Bas, l'Espagne et la Suède : Les délais du service FedEx® Express sont de : trois (3) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ; quatre (4) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré. Les jours ouvrés, pour les livraisons assurées par Fedex Express comprennent les jours du lundi au samedi, hors jours fériés. Les commandes incluant un parfum nécessiteront un (1) jour ouvré supplémentaire. Les délais du service FedEx® International Connect Plus sont de : cinq (5) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ; sept (7) jours ouvrés pour toutes les commandes passées et validées après treize (13) heures un jour ouvré. Les jours ouvrés, pour les livraisons assurées par Fedex International Connect Plus, comprennent les jours du lundi au samedi, hors jours fériés. Livraisons en Allemagne, au Portugal, en Italie, en Irlande, en Autriche, en République tchèque, en Finlande, au Danemark et en Pologne : Les délais du service UPS Standard sont de : cinq (5) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ; sept (7) jours ouvrés pour toutes les commandes passées et validées après treize (13) heures un jour ouvré. Les délais du service UPS Express Saver sont de : deux (2) jours ouvrés pour toute commande passée et validée avant treize (13) heures un jour ouvré ; trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré. Les délais du service UPS Express sont de : deux (2) jours ouvrés pour toutes les commandes passées et validées avant treize (13) heures un jour ouvré ; trois (3) jours ouvrés pour toute commande passée et validée après treize (13) heures un jour ouvré. Dans le cadre de ce service, la livraison est garantie avant midi. Les commandes incluant un parfum nécessiteront un (1) jour ouvré supplémentaire." },
    ] },
    { q: "Quels sont les frais de livraison?", blocks: [
      { t: "p", text: "Livraisons (conditions applicables sous réserve de la disponibilité des services d’expédition suivants au moment de l’achat) : Les frais d'expédition sont les suivants : Livraisons vers la France et la Principauté de Monaco : Les frais de port standard sont offerts pour toute commande Colissimo, ainsi que pour les livraisons CHRONOPOST - Express. Livraisons vers la France continentale : Les frais de port pour les livraisons CHRONOPOST - Precise sont les suivants : 15 € pour une commande d’un montant inférieur ou égal à 200 € 5 € pour une commande d’un montant supérieur à 200 € Livraisons vers la Belgique, le Luxembourg, les Pays-Bas, l'Espagne et la Suède : La livraison via FEDEX International Connect Plus (décrite à l’article 8.3.b) est sera offerte. Le service FEDEX Express (décrite à l’article 8.3.b) sera facturé 10,00 €. Livraison en Allemagne, Portugal, Italie, Irlande, Autriche, République Tchèque, Finlande, Danemark et Pologne : UPS Standard : livraison offerte Le service UPS Express Saver (décrit à l’article 8.3) sera facturé 10,00 € Le service UPS Express (décrit à l’article 8.3) sera facturé 15,00€ Livraisons spécifiques : Les frais de livraison d’un vélo « Le Flâneur » s’élèvent à 150 €. Le transport est réalisé par un transporteur spécifique sur rendez-vous. Le Service Clients vous contactera afin de convenir d’un rendez-vous de livraison. Les frais de livraison pour le mobilier/les luminaires s'élèvent à 6 % de la commande sans excéder 5 000 €." },
    ] },
    { q: "Comment suivre la livraison de ma commande ?", blocks: [
      { t: "p", text: "Pour suivre votre commande, cliquez sur la rubrique « votre compte », en haut à droite sur le site Hermes.com. Connectez-vous puis accédez au suivi de vos commandes via le menu. En cas de question, notre Service Clients est joignable par téléphone ou par e-mail via la rubrique « Nous contacter »." },
    ] },
    { q: "Où puis-je me faire livrer ma commande Hermes.com ?", blocks: [
      { t: "p", text: "Nous ne livrons pas au Royaume-Uni, en Suisse et en Norvège. La liste exhaustive des pays éligibles à la livraison est consultable dans les CGV. Toute adresse de livraison située en dehors des pays cités sera refusée durant le passage de commande." },
    ] },
    { q: "Livrez-vous en boîte postale ?", blocks: [
      { t: "p", text: "Pour des raisons, notamment de sécurité, HERMES ne traitera aucune commande dont la livraison est demandée en poste restante ou en boîte postale. Tout colis HERMES est remis en mains propres au destinataire et par conséquent aucun colis ne sera déposé dans une boîte aux lettres." },
    ] },
    { q: "Pouvez-vous livrer mon colis dans ma boîte aux lettres ?", blocks: [
      { t: "p", text: "Pour des raisons de sécurité, tout colis Hermes.com est remis en mains propres au destinaire. Aucun colis ne sera déposé dans une boîte aux lettres." },
    ] },
    { q: "Pouvez-vous me livrer à mon hôtel ?", blocks: [
      { t: "p", text: "Oui, pour ce faire, veuillez renseigner le nom de l'hôtel dans le champ « société » lors de la saisie de votre adresse de livraison. Pensez à indiquer les dates de votre séjour dans le champ « informations complémentaires » afin que le Service Client s’assure de notre capacité à vous livrer dans les délais impartis. Si tel n’était pas le cas, nous reprendrions contact avec vous pour vous en avertir." },
    ] },
    { q: "Une signature est-elle nécessaire pour la livraison de ma commande ?", blocks: [
      { t: "p", text: "Dans le cas d’une livraison CHRONOPOST sur présentation d’un code sécurisé la signature n’est pas nécessaire. Le cas échéant, une signature est requise à la réception de votre colis." },
    ] },
    { q: "Qu’est-ce qu’une livraison sur présentation d’un code PIN sécurisé ?", blocks: [
      { t: "p", text: "En choisissant CHRONOPOST (Express et Precise) vous bénéficiez de la livraison sur présentation d’un code sécurisé à 6 chiffres, qui permet de s’assurer de l’exactitude du destinataire à la livraison. Il s’agit d’un code unique et confidentiel, qui restera inchangé jusqu’à ce que le colis vous soit remis par le livreur. Pour vous remettre votre colis, le livreur devra obligatoirement saisir le code sécurisé que vous aurez reçu au préalable par e-mail et/ou SMS." },
    ] },
    { q: "A quel moment et comment reçoit-on son code sécurisé ?", blocks: [
      { t: "p", text: "Le code sécurisé est transmis à deux reprises via l’adresse e-mail ayant été renseignée lors de la commande : la veille au soir de la livraison, puis le matin de la livraison. Si vous avez renseigné un numéro de téléphone portable français dans les coordonnées de livraison, il sera également transmis par SMS à la personne destinataire de l’envoi." },
    ] },
    { q: "Que faire si je n’ai pas reçu le code PIN ?", blocks: [
      { t: "p", text: "Si vous n’avez pas reçu le code sécurisé, nous vous invitons à vérifier l’exactitude de votre adresse mail renseignée sur votre commande, ainsi que vous spams et messages supprimés. Pour des raisons de sécurité, le code est unique et strictement confidentiel, et il ne sera pas possible d’en générer un nouveau. Le colis sera déposé dans un point de retrait et vous sera remis sur présentation d’une pièce d’identité." },
    ] },
    { q: "Est-ce que mon code change si je modifie mon adresse en cours de route ?", blocks: [
      { t: "p", text: "L’adresse prise en compte pour la livraison est celle validée lors de l’achat. Toutefois, au moment de la prise en charge de votre colis par le transporteur, CHRONOPOST vous donne la possibilité de passer consigne jusqu’à minuit, via l’e-mail vous communiquant votre code sécurisé. Si le niveau d’acheminement le permet, la consigne sera validée. Le code reste inchangé en cas de modification." },
    ] },
    { q: "Comment me faire livrer à l’hôtel, en entreprise ou encore confier la réception de mon colis à un tiers (gardien, voisin etc.) avec le code PIN ?", blocks: [
      { t: "p", text: "Nous vous invitons à transmettre le code à la personne ou le service à qui vous confiez la réception. Si le service d’accueil ou la personne désignée ne communique pas le code au livreur, le colis ne pourra pas être délivré et sera déposé en point de retrait." },
    ] },
    { q: "Le livreur s’est présenté, mais je n’ai pas pu lui communiquer de code, comment récupérer mon colis ?", blocks: [
      { t: "p", text: "Si lors de la livraison, le livreur ne pouvait pas vous remettre le colis, votre commande serait déposée dans un point de retrait. Pour pouvoir la retirer en point de retrait, il sera demandé une pièce d’identité. En cas d’impossibilité de vous y rendre personnellement, nous vous invitons à faire une procuration à une personne de confiance." },
    ] }
  ] },
  { slug: "commande", group: "achat-en-ligne", label: "Commande", qas: [
    { q: "Comment bénéficier d'assistance pour passer ma commande ?", blocks: [
      { t: "p", text: "Nous vous invitons à contacter le Service Clients par téléphone ou par e-mail via la rubrique « Nous contacter »." },
    ] },
    { q: "Comment modifier la commande que je viens de passer ?", blocks: [
      { t: "p", text: "Nous vous invitons à contacter le plus rapidement possible notre Service Clients par téléphone ou par e-mail via la rubrique « Nous contacter »." },
    ] },
    { q: "Je viens de finaliser ma commande mais je n'ai toujours pas reçu le récapitulatif.", blocks: [
      { t: "p", text: "Il est possible que votre confirmation de commande soit envoyée quelques minutes après le passage de commande. Pensez également à vérifier votre boîte « Spam », dans laquelle l'e-mail pourrait se glisser en fonction des paramètres de votre messagerie. Si aucun e-mail ne vous est parvenu, veuillez contacter le Service Client." },
    ] }
  ] },
  { slug: "cadeau", group: "achat-en-ligne", label: "Cadeau", qas: [
    { q: "Ma commande sera-t-elle dans un emballage cadeau ?", blocks: [
      { t: "p", text: "Toutes les commandes sont livrées dans une boîte orange enveloppée d’un ruban Bolduc, à l’exception des produits de parfumerie, maquillage et beauté, des produits calendaires, des livres, des objets Hermès Editeur, des objets volumineux et de certains articles d'équitation. Les objets Hermès Editeur sont livrés dans un coffret incluant un livre et un certificat." },
    ] },
    { q: "Puis-je utiliser une carte cadeau ou un avoir magasin sur Hermes.com ?", blocks: [
      { t: "p", text: "Les cartes cadeaux Hermès et les avoirs émis en magasin ne peuvent être utilisés sur notre site Hermes.com. Nous vous invitons à vous reporter aux mentions indiquées sur votre carte cadeau pour les modalités d’utilisation en magasin." },
    ] },
    { q: "Puis-je joindre un message personnalisé à ma commande cadeau ?", blocks: [
      { t: "p", text: "Il est possible d'inclure une carte d'accompagnement lors de votre commande en choisissant l'option « ajouter une carte d'accompagnement » à l'étape livraison. Vous pouvez saisir un message ou demander une carte vierge que vous pourrez vous-même personnaliser." },
    ] },
    { q: "Puis-je joindre une facture sans prix à ma commande cadeau ?", blocks: [
      { t: "p", text: "Lors de votre commande, cochez simplement la case « joindre une facture sans prix » à l’étape livraison. Une facture sans prix sera alors automatiquement insérée dans votre colis. Un duplicata de la facture originale avec prix sera également téléchargeable directement depuis votre compte client. La facture originale pourra vous être adressée sur demande auprès de notre Service Clients." },
    ] },
    { q: "Je souhaite offrir un cadeau, la livraison code PIN s’applique-t-elle ?", blocks: [
      { t: "p", text: "En Choisissant CHRONOPOST, la livraison sécurisée par Code PIN s’applique en cas de cadeau. Le code est transmis par e-mail, sur l’adresse ayant été renseignée lors de la commande. Si la commande se destine à une autre personne, nous vous invitons à lui communiquer le code sécurisé qui vous sera envoyé. Nous vous conseillons également de renseigner dans les informations de livraison son numéro de portable français, afin qu’il/elle reçoivent également le code par SMS." },
    ] }
  ] },
  { slug: "retrait-en-magasin", group: "achat-en-ligne", label: "Retrait en magasin", qas: [
    { q: "Puis-je retirer ma commande en magasin ?", blocks: [
      { t: "p", text: "Vous pouvez récupérer les produits commandés sur le site Hermes.com en magasin. Ce service est disponible uniquement dans certains magasins et pour certains produits au moment de choisir la méthode de livraison lors votre commande. Vous recevrez un e-mail pour vous confirmer l’arrivée de votre commande en magasin. Vous aurez alors 14 jours pour la récupérer. Pour récupérer votre commande, veuillez vous présenter au personnel de vente en arrivant au magasin. Vous devez avoir les éléments suivants en main : l’e-mail vous confirmant la disponibilité de votre commande (imprimé ou sur l’écran de votre téléphone) une pièce d’identité." },
    ] },
    { q: "Puis-je désigner une autre personne pour retirer ma commande en magasin ?", blocks: [
      { t: "p", text: "Lors de votre commande, vous pouvez désigner une autre personne pour le retrait de vos produits en magasin. Veuillez indiquer son nom et prénom dans les champs prévus à cet effet et lui transférer l'e-mail vous informant de la disponibilité en magasin qui lui permettra, à l'aide de sa pièce d'identité, de retirer vos objets." },
    ] },
    { q: "Quand ma commande sera-t-elle disponible en magasin ?", blocks: [
      { t: "p", text: "Vous recevrez un e-mail pour vous confirmer l’arrivée de votre commande en magasin. Vous aurez alors 14 jours pour la récupérer." },
    ] },
    { q: "En choisissant CHRONOPOST, un code PIN me sera-t-il demandé pour un retrait en magasin ?", blocks: [
      { t: "p", text: "Dans le cas d’une livraison en boutique, aucun code ne sera demandé, seule la présentation de l’e-mail vous informant de la disponibilité de votre commande et de la pièce d’identité sera requise." },
    ] }
  ] },
  { slug: "paiement", group: "achat-en-ligne", label: "Paiement", qas: [
    { q: "Quels sont les moyens de paiement acceptés sur le site Hermes.com?", blocks: [
      { t: "p", text: "Le règlement de vos achats s'effectue uniquement par carte de crédit ou carte bancaire : Visa®, MasterCard®, American Express®, Maestro®, JCB®. Vous devrez indiquer votre numéro de carte de crédit ou de carte bancaire ainsi que sa date d'expiration et le cryptogramme sur la page prévue à cet effet. Les paiements par Paypal® et Apple Pay® sont autorisés." },
    ] },
    { q: "Mon paiement est-il sécurisé ?", blocks: [
      { t: "p", text: "Toutes les transactions effectuées sur le site Hermes.com sont sécurisées. La présence d'un cadenas aux côtés de l'adresse de la page commençant par « https » vous indiquent que vous vous trouvez dans un environnement sécurisé. Grâce au système 3DSecure, la sécurité des paiements effectués avec les cartes Visa® et Mastercard® est renforcée par les méthodes de paiement «Verified by Visa®» et «MasterCard® SecureCode». Vous trouverez plus d'informations sur le système 3DSecure sous \"Qu'est-ce que 3DSecure? Comment puis-je payer avec ce système? ». Par ailleurs, HERMÈS a mis en place des mesures de sécurité pour protéger les informations personnelles que vous communiquez contre les accès et usages non autorisés. Veuillez cependant considérer que la transmission de données sur Internet n'est jamais sûre à 100 % et que toute information communiquée en ligne peut être potentiellement collectée et utilisée par d'autres personnes que celles qui en étaient destinataires." },
    ] },
    { q: "Acceptez-vous les cartes de paiement internationales ?", blocks: [
      { t: "p", text: "Nous acceptons les cartes de crédit internationales, cependant lorsque vous passez votre commande, vous devez entrer votre adresse de facturation internationale qui est liée à votre carte de crédit." },
    ] },
    { q: "Puis-je commander grâce à une carte bancaire qui n'est pas la mienne ?", blocks: [
      { t: "p", text: "Oui." },
    ] },
    { q: "Quand ma carte de crédit sera-t-elle débitée ?", blocks: [
      { t: "p", text: "Les cartes ne sont pas débitées tant que la commande n’a pas été expédiée, sauf pour les produits personnalisés et pour les précommandes. Dans ce cas, votre carte sera débitée au moment du passage de votre commande. Cependant, il se peut qu'une partie du montant s'affiche comme réservée dès le passage de la commande." },
    ] },
    { q: "Que signifie le code de sécurité de ma carte de crédit ?", blocks: [
      { t: "p", text: "Ce code vous sera demandé lors du passage de votre commande. Il s'agit d'un code unique qui sécurise les transactions en ligne pour les paiements par carte bancaire, qui figure : soit au dos de votre carte de crédit dans le champ signature. Il est composé de 3 chiffres (ex : Visa ou MasterCard), soit au recto et au-dessus de votre numéro de carte. Il est alors composé de 4 chiffres (ex : carte American Express)." },
    ] }
  ] },
  { slug: "retour-et-echanges", group: "achat-en-ligne", label: "Retour et échanges", qas: [
    { q: "Comment retourner ou échanger un objet acheté sur le site Hermes.com ?", blocks: [
      { t: "p", text: "Vous avez la possibilité de retourner, pour une demande d'échange ou de remboursement, tout produit commandé sur le site Hermes.com dans les trente (30) jours calendaires de la date de la livraison. Les produits retournés doivent être accompagnés de leur facture d'achat ou d'une copie en cas de retour partiel. Le retour d’un produit, en cas d’échange ou de demande de remboursement est offert en utilisant notre système d’étiquettes de retour prépayées. Si les articles vous ont été offerts, vous avez uniquement la possibilité de les échanger contre des articles d’une même valeur. Veuillez contacter notre Service Clients qui vous enverra par e-mail l’étiquette de retour prépayée. Les conditions suivantes s’appliquent pour les retours de parfums : - le produit ne doit pas être ouvert et doit être retourné dans son emballage d’origine (sous film transparent); - en cas de retour d’un produit endommagé à l’aller, le client doit s’assurer que le flacon est toujours hermétique (dans le cas contraire, merci de contacter notre Service Clients). Les magasins Hermès ne proposent pas le remboursement des produits achetés sur le site Hermes.com. COMMENT EFFECTUER VOTRE RETOUR? Connectez-vous à votre compte et cliquez sur « demander un échange ou un remboursement » dans la section « vos commandes ». Suivez les instructions qui vous permettront : - de choisir les articles à retourner ainsi que le motif de votre retour - de choisir votre mode d’expédition (enlèvement du colis à domicile, avec un service de prise de rendez-vous) - de télécharger et d’imprimer votre étiquette de retour prépayée. Si vous ne pouvez pas ou ne souhaitez pas utiliser le service d’étiquettes de retour prépayées, veuillez contacter notre Service Clients qui enregistrera votre retour. Dans ce cas, il est de votre responsabilité de prouver que les marchandises ont été retournées et de les restituer par un transporteur agréé de votre choix qui fournira un justificatif d'expédition et de livraison. Les frais de retour des marchandises seront à votre charge. Hermès n'est pas responsable des articles retournés à Hermes.com qui auront été perdus, mal acheminés ou livrés avec du retard par un transporteur de votre choix. Il est de votre responsabilité d'assumer tous les risques pour ces retours, ainsi que les dépenses, l'assurance et les frais de transport associés à ces retours." },
    ] },
    { q: "Puis-je retourner ou échanger un objet en magasin ?", blocks: [
      { t: "p", text: "Les produits achetés en ligne peuvent être échangés dans un délai de trente (30) jours calendaires à compter de la date de livraison. Les magasins Hermès ne proposent pas le remboursement des produits achetés sur le site Hermes.com. Certains articles achetés sur le site Hermes.com ne pourront être échangés en magasins ; selon la typologie de produit et parfois selon le pays de livraison, le retour de ces produits pour échange ou remboursement pourra soit être initié en ligne sur le site Hermes.com, soit nécessiter de contacter le service client Hermès pour organiser le retour. La liste des produits et pays de livraison nécessitant un traitement de retour spécifique est disponible dans les CGV. Vous trouverez la liste des magasins Hermès sur hermes.com." },
    ] },
    { q: "Certains produits sont-ils soumis à des conditions de retour particulières ?", blocks: [
      { t: "p", text: "Le retour des montres et bijoux envoyés en Italie, ainsi que le retour des parfums, font l'objet d'une procédure spécifique. Pour retourner ces types de produit, il sera nécessaire de contacter le service client. Les frais de retour seront remboursés dans le cas où le système d'étiquettes de retour prépayées n'est pas disponible pour le type d'objet que vous souhaitez retourner. Conditions de retour des parfums: ils ne doivent pas être ouverts et doivent être retournés dans leur emballage d'origine (avec l'emballage transparent) En cas de retour pour un produit défectueux ou endommagé pendant l'expédition, le client doit s'assurer que la bouteille reste hermétique (sinon, contactez notre service client par téléphone ou par e-mail, via la section ''Contactez-nous''). Conditions de retour des «ceintures à composer»: Si vous avez commandé une ceinture et une boucle, vous ne pouvez pas procéder au retour partiel du kit ; vous devez retourner la ceinture et la boucle. Conditions de retour du vélo \" Le Flâneur \": Contactez notre service clientèle qui s'occupera personnellement de l'organisation de la collecte du produit via notre société de transport. Le vélo doit être en parfait état et présenté dans son emballage d'origine. Conditions de retour des produits personnalisés: Si vous avez commandé un produit personnalisé, il ne sera pas possible de retourner ou échanger cet objet." },
    ] },
    { q: "Sous quel délai serai-je remboursé(e) ?", blocks: [
      { t: "p", text: "Nous nous efforçons de traiter les remboursements le plus rapidement possible. Votre remboursement interviendra 15 jours ouvrés suivant la réception de votre retour à notre entrepôt." },
    ] }
  ] },
  { slug: "creation-de-compte", group: "compte-client", label: "Création de compte", qas: [
    { q: "Pourquoi créer un compte sur Hermes.com ?", blocks: [
      { t: "p", text: "Accédez à vos informations à tout moment, sur tous vos appareils : Accéder à votre panier Gérer votre carnet d'adresses et magasin préféré Demander le retour ou l'échange (offert) pour une commande Accéder à votre historique de commandes et télécharger les factures associées Gérer votre inscription à la newsletter De mettre à jour vos données personnelles" },
    ] }
  ] },
  { slug: "mot-de-passe-oublie", group: "compte-client", label: "Mot de passe oublié", qas: [
    { q: "J'ai perdu mon mot de passe, comment me connecter à mon compte ?", blocks: [
      { t: "p", text: "Cliquez sur « Compte » en haut à droite de la page Hermes.com, puis sur « Mot de passe oublié ? ». Après avoir renseigné l'adresse e-mail associée à votre compte, un e-mail vous sera envoyé vous permettant de réinitialiser votre mot de passe." },
    ] }
  ] },
  { slug: "parametre-et-annulation", group: "compte-client", label: "Paramètre et annulation", qas: [
    { q: "Comment apporter des modifications ou supprimer mon compte client sur Hermes.com ?", blocks: [
      { t: "p", text: "Il suffit de vous identifier à votre compte et, en naviguant dans le menu de droite : modifier l'adresse e-mail associée à votre compte et/ou votre mot de passe éditer ou supprimer les adresses enregistrées gérer vos abonnements à notre newsletter... Pour supprimer votre compte Hermes.com, merci de contacter le Service Client par téléphone ou par e-mail via la rubrique « Nous contacter »." },
    ] }
  ] },
  { slug: "disponibilite", group: "objets", label: "Disponibilité", qas: [
    { q: "Où puis-je acheter un article de maroquinerie Hermès ?", hash: "4991", blocks: [
      { t: "p", text: "Kelly et Birkin qui sont exclusivement vendus dans nos magasins physiques (adresses disponibles sur [fr.stores.hermes.com](https://fr.stores.hermes.com)). En raison de nombreuses sollicitations sur ces objets, il est possible que le modèle que vous recherchez ne soit pas disponible. Nous vous invitons à vous adresser à nos conseillers de vente, qui sauront vous orienter, ou à contacter le Service Client." },
    ] },
    { q: "Pourquoi faut-il parfois attendre avant de disposer d’un article de maroquinerie ?", blocks: [
      { t: "p", text: "Tous nos produits sont réalisés à la main par nos artisans, selon nos critères de qualité très exigeants, et plusieurs années sont nécessaires pour maîtriser les savoir-faire Hermès. Nous travaillons principalement le cuir, matière naturelle et ressource limitée par les critères de choix très stricts d’Hermès. Pour toutes ces raisons, plusieurs mois sont nécessaires pour donner naissance à un objet de maroquinerie Hermès." },
    ] },
    { q: "Je ne trouve pas l'objet que je recherche sur le site. Comment procéder ?", blocks: [
      { t: "p", text: "Chaque magasin Hermès est libre de choisir son assortiment. Le site Hermes.com propose une sélection d’objets qui sont tous disponibles à la vente. L’offre étant constamment actualisée, nous vous invitons à renouveler régulièrement vos visites.Vous pouvez effectuer une recherche sur notre site, en tapant directement votre demande dans le champ « Recherche » situé en haut à gauche de votre écran. Notre Service Clients reste à votre disposition pour vous assister dans vos recherches par téléphone ou par e-mail via la rubrique « Nous contacter »." },
    ] },
    { q: "Puis-je recevoir des échantillons de vos parfums ?", blocks: [
      { t: "p", text: "Nous vous invitons à vous rendre dans l’un de nos magasins, où l’un de nos vendeurs pourra vous faire découvrir l’ensemble de nos fragrances." },
    ] },
    { q: "Pourrais-je choisir le numéro de série du carré Hermès Editeur ?", blocks: [
      { t: "p", text: "Pour vérifier la disponibilité d'un numéro de série du carré Hermès Editeur et passer commande, nous vous invitons à contacter notre service clients par téléphone." },
    ] }
  ] },
  { slug: "guide-des-tailles", group: "objets", label: "Guide des tailles", qas: [
    { q: "Quelle taille de ceinture dois-je commander ?", blocks: [
      { t: "p", text: "Les ceintures sont taillées en centimètres. Afin de déterminer votre taille de ceinture Hermès, nous vous recommandons de mesurer l'une de vos ceintures depuis la base de l'ardillon jusqu'au trou que vous utilisez le plus. Vous pouvez également mesurer votre tour de taille au niveau où vous avez l'habitude de positionner vos ceintures. A titre d'exemple, si la taille mesurée est 85cm, votre taille de ceinture chez Hermès est 85." },
    ] }
  ] },
  { slug: "entretiens-et-reparation", group: "objets", label: "Entretiens et réparation", qas: [
    { q: "Comment prendre soin de ma montre et de mon bracelet Apple Watch Hermès ?", hash: "5005", blocks: [
      { t: "p", text: "Vous pouvez déposer votre montre Hermès auprès du détaillant agréé où vous l'avez achetée ou auprès d’un magasin Hermès dans votre pays. Pour faire réparer votre appareil, appelez Apple ou rendez-vous dans un magasin Apple ou dans un centre de services agréé Apple (les options de réparation disponibles peuvent varier en fonction des pays et la réparation peut se limiter au pays d’achat de l’appareil)." },
    ] },
    { q: "Quelle garantie s'applique à ma montre Apple Watch Hermès ?", blocks: [
      { t: "p", text: "Résumé de la garantie limitée d'un an Apple Apple garantit le présent produit matériel de marque Apple et ses accessoires de marque Apple contre les défauts de matériel et de main-d'œuvre pendant un an à compter de la date d'achat initial. Apple ne garantit pas ce produit contre l'usure normale, ni les dommages causés accidentellement ni ceux qui interviendraient suite à une mauvaise utilisation. Pour faire réparer votre appareil, appelez Apple ou rendez-vous dans une boutique Apple Store ou dans un centre de services agréé Apple (les options de réparation disponibles peuvent varier en fonction des pays et la réparation peut se limiter au pays d'achat de l'appareil). Des frais téléphoniques et des frais de transport international peuvent s'appliquer selon la région. Conformément à la garantie complète et aux conditions de réparation disponibles sur les sites suivants : [www.apple.com/fr/legal/warranty](https://www.apple.com/fr/legal/warranty) et [www.apple.com/fr/support](https://www.apple.com/fr/support). Apple pourra, à sa discrétion, réparer, remplacer ou rembourser votre produit matériel si vous soumettez une réclamation valide. Les modalités de la garantie s'ajoutent aux droits des consommateurs accordés par les lois locales. Il pourra vous être demandé de présenter une preuve d'achat au moment de soumettre une réclamation pendant la période de validité de cette garantie. AppleCare+ L’AppleCare+ est une garantie supplémentaire pour l’Apple Watch Hermès. Pour souscrire, rendez-vous sur le site internet d'Apple ou dans votre Apple Store le plus proche. Garantie du bracelet de montre Hermès Hermès livrera au client un bracelet en cuir exempt de défauts de fabrication au moment de la livraison, c’est-à-dire que le produit sera propre à l’utilisation normale attendue de ce genre de produit et présentera les caractéristiques énoncées au moment de la commande et de son acceptation. Cette garantie ne couvre pas l’usure normale ni tout dommage causé par un accident, une négligence ou une mauvaise manipulation. Elle ne s’applique pas non plus, de façon plus générale, si des signes démontrent une utilisation abusive. Cette garantie ne peut être accordée que dans la mesure où le client la réclame dans le délai légal applicable à son pays d’achat dès la livraison de la marchandise. Toute réclamation concernant un bracelet en cuir doit être adressée au magasin Hermès où l’achat a été effectué ou à l’un des autres magasins Hermès dont les adresses sont disponibles sur le site : https://[www.hermes.com/fr/fr/recherche-boutique/](https://www.hermes.com/fr/fr/recherche-boutique/). Si une réclamation est considérée comme légitime, le client peut choisir de faire réparer ou remplacer le bracelet en cuir, ou encore de demander un avoir, à moins que l’une de ces options entraîne des coûts disproportionnés manifestes pour Hermès. La réparation ou le remplacement d’un bracelet en cuir n’entraînera aucun frais pour le client et s’appliquera sans préjudice d’éventuels dommages et intérêts si le client y a droit." },
    ] },
    { q: "Comment faire réparer un objet Hermès ?", blocks: [
      { t: "p", text: "Nos ateliers sont capables de répondre à de nombreuses demandes de réparation et de remise en état de produits Hermès. Nous vous invitons à vous rapprocher du magasin Hermès le plus proche de chez vous afin que votre objet soit examiné par l’un de nos conseillers de vente. Celui-ci pourra alors vous proposer un devis et un délai pour la réparation envisagée. Pour toute question, nous vous invitons à contacter notre Service Clients par téléphone ou par e-mail via la rubrique « Nous contacter » ou vous rendre en magasin." },
    ] },
    { q: "Comment prendre soin de mon carré/de ma cravate Hermès ?", blocks: [
      { t: "p", text: "Nous vous conseillons d’éviter de laver vos carrés et cravates et de les confier à votre teinturier qui effectuera un nettoyage à sec, en veillant à prendre soin du bord roulotté main. De plus, rappelez-vous que toute impression sur soie risque d'être endommagée par la pluie." },
    ] },
    { q: "Comment prendre soin de mon sac ou article de maroquinerie Hermès ?", blocks: [
      { t: "p", text: "Le cuir est une matière vivante qui évolue, change de couleur, s’assouplit, se patine avec le temps. Il convient de le protéger de l’humidité et d’une exposition prolongée à la lumière ou chaleur trop intense. Nous déconseillons l’utilisation de produits de soin disponibles dans le commerce qui ne sont pas adaptés aux cuirs Hermès. La meilleure façon d’entretenir son sac consiste à le retourner régulièrement à nos ateliers pour qu’il soit nettoyé et, si besoin, recousu et réastiqué." },
    ] },
    { q: "Quelle garantie s'applique à ma montre Hermès ?", blocks: [
      { t: "p", text: "Votre montre Hermès est garantie pendant cinq (5) ans dans le monde entier dès que le livret de la Garantie Internationale de La Montre Hermès S.A. vous est remis dûment rempli, signé et daté par le détaillant le jour de l'achat de votre montre Hermès. Les avantages de la Garantie Internationale viennent en complément des droits et des recours qui peuvent être mis en œuvre dans le cadre du droit de la consommation de votre pays. La Garantie Internationale n'exclut, ne restreint et ne modifie aucun droit d'ordre public ou indemnités. Pendant la durée de cinq (5) ans de la Garantie Internationale, Hermès s'engage à remédier à tout défaut de fabrication en réparant ou en remplaçant votre montre ou la pièce en question, sous réserve qu'Hermès ait reçu une réclamation à cet effet pendant la période des cinq (5) ans de la Garrantie Internationale. Toute réclamation dans le cadre de la Garantie Internationale doit être adressée au détaillant agréé où vous avez acheté votre montre Hermès ou auprès d'un magasin Hermès dans votre pays. Elle doit être accompagnée du livret original de la Garantie Internationale reçu le jour de l'achat, rempli, signé et daté. Cette Garantie Internationale ne peut être transférée aux propriétaires ultérieurs de votre montre Hermès. Limitation de la Garantie Internationale Tout dommage et/ou défaut faisant l'objet d'une réclamation aux termes de la présente Garantie Internationale doit être identifié et confirmé par La Montre Hermès S.A. ou par un centre de réparation Hermès officiel ou agréé. La Garantie Internationale ne couvre pas l'usure normale de votre montre (y compris les montres ayant un traitement de surface tel que le plaquage, PVD, DLC, etc.), ni tout dommage survenu en raison d'un accident, d'une négligence ou d'une manipulation inappropriée. De manière plus générale, elle n'est pas non plus applicable en cas d'une utilisation impropre ou abusive. Une intervention effectuée par un centre autre qu'un centre de réparation Hermès officiel ou agréé n'est pas couverte et annule la Garantie Internationale de La Montre Hermès S.A." },
    ] },
    { q: "Comment prendre soin de ma montre ?", blocks: [
      { t: "p", text: "Vous pouvez déposer votre montre Hermès auprès du détaillant agréé où vous l'avez achetée ou auprès d’un magasin Hermès dans votre pays. Donner du temps à sa montre. N'hésitez pas à nous contacter pour toute assistance ou demande de conseil." },
    ] },
    { q: "Comment prendre soin de ma selle ?", blocks: [
      { t: "p", text: "Le cuir de nos selles est une matière vivante qui évolue, change de couleur, s’assouplit, se patine avec le temps. Il convient de le protéger et de l'entretenir avec soin. Pour plus de renseignements nous vous invitons à consulter la page d'entretien ou à contacter l'un de nos experts." },
    ] },
    { q: "Comment prendre soin de mon bijou ?", blocks: [
      { t: "p", text: "Bien que très résistants, les métaux précieux et les pierres naturelles sont sensibles à leur environnement. D’une façon générale, nous vous recommandons de retirer votre bijou avant toute activité susceptible de l’endommager : sport, piscine ou plage, mais également ménage, jardinage et bricolage. Prenez garde aux chocs, qui causent des marques et rayures plus ou moins profondes. De même, plusieurs bijoux portés ou rangés en contact les uns avec les autres risquent de se rayer ou de s’accrocher mutuellement. Enfin, pour ralentir l’effet naturel d’oxydation, évitez d’exposer votre bijou à l’humidité, à une chaleur intense ou à des contrastes thermiques. Prenez l’habitude de le retirer avant de vous laver les mains et, par exemple, avant une séance de sauna ou de hammam. Veuillez lire avec attention $TOKEN$. Ils vous aideront à préserver votre bijou Hermès durablement." },
    ] }
  ] },
  { slug: "authentication", group: "objets", label: "Authentification", qas: [
    { q: "Comment authentifier un objet de la maison Hermès ?", hash: "5006", blocks: [
      { t: "p", text: "Seul un achat effectué sur notre site officiel Hermes.com, dans un magasin Hermès ou auprès d’un distributeur agréé (corner dans un grand magasin, horloger agréé) peut vous garantir l’authenticité d’un objet Hermès. Une facture originale est établie au moment de l’achat, qu’il soit effectué en ligne ou dans l’un de nos magasins. Nous ne pouvons ni garantir ni vérifier l’authenticité d’un article acheté en dehors d’un point de vente officiel Hermès." },
    ] }
  ] },
  { slug: "magasins-proposant-de-la-beaute", group: "objets", label: "Magasins proposant de la beauté", qas: [
    { q: "Où puis-je trouver du maquillage Hermès?", blocks: [
      { t: "p", text: "Le maquillage Hermès peut être acheté dans les magasins Hermès et sur le site Hermes.com. Les produits sont également disponibles dans nos points de vente maquillage Hermès, vous trouverez la liste des points de vente sur https://[www.hermes.com/fr/fr/points-de-vente-maquillage/](https://www.hermes.com/fr/fr/points-de-vente-maquillage/)" },
    ] }
  ] },
  { slug: "boite-orange", group: "objets", label: "Boite orange", qas: [
    { q: "Ma commande sera-t-elle livrée en boîte orange ?", blocks: [
      { t: "p", text: "Toutes les commandes sont livrées dans une boîte orange enveloppée d’un ruban Bolduc, à l’exception des produits de parfumerie, maquillage et beauté, des produits calendaires, des livres, des objets Hermès Editeur, des objets volumineux et de certains articles d'équitation. Les objets Hermès Editeur sont livrés dans un coffret incluant un livre et un certificat." },
    ] },
    { q: "Puis-je acheter une boîte orange ?", blocks: [
      { t: "p", text: "La « boîte orange » Hermès a été créée spécialement pour protéger les objets qu’elle contient et c’est pourquoi elle n’est pas proposée seule à la vente." },
    ] }
  ] },
  { slug: "sur-mesure", group: "objets", label: "Sur-mesure", qas: [
    { q: "Comment dois-je faire pour commander un objet sur-mesure ?", blocks: [
      { t: "p", text: "Pour réaliser votre objet sur-mesure, vous commencez par nous expliquer en détail votre souhait. Nous vous répondons dans le mois qui suit avec un accord de principe, une estimation et un calendrier. Notre équipe de créateurs va imaginer pour vous, cet objet unique. Pour commander un objet sur-mesure, nous vous invitons à nous envoyer un email via la rubrique avec vos coordonnées. Vous pouvez également vous rendre dans l'un de nos magasins, où l'un de nos vendeurs pourra vous aider et répondre à vos questions." },
    ] },
    { q: "Quels seront les délais et coûts de mon objet sur-mesure ?", blocks: [
      { t: "p", text: "Nous serons heureux de vous donner une estimation du prix de votre objet sur-mesure sous un mois, ainsi que le délai d'obtention de l'article, une fois que vous nous aurez expliqué en détails quel est l'objet ou le projet de vos rêves. Merci de nous envoyer un email avec vos coordonnées. Vous pouvez également vous rendre dans l'un de nos magasins, où l'un de nos vendeurs pourra vous aider à nous expliquer votre souhait." },
    ] },
    { q: "Comment commander une selle sur-mesure ?", blocks: [
      { t: "p", text: "Avec la selle, Hermès cherche à rapprocher cheval et cavalier. Pour un résultat sur-mesure, nous vous conseillons de prendre rendez-vous avec l'un de nos experts selle afin d'organiser l'essayage et la mise à mesure de votre équipement. De la première rencontre aux derniers ajustements, nous vous aidons dans le choix d'un modèle en accord avec votre équitation et adaptons votre selle à vos préférences, votre morphologie et celle de votre cheval. Une fois choisie, la selle sera réalisée par un même artisan de notre atelier du 24 Faubourg Saint Honoré. Elle vous sera remise sous un délai de 3 à 4 mois. Ce service vous est offert. Pour plus d'informations, nous vous invitons à consulter notre page dédiée ou à contacter le service client." },
    ] }
  ] },
  { slug: "apple-watch-hermes", group: "objets", label: "Apple Watch Hermès", qas: [
    { q: "Qu’est-ce-que la fonction GPS + Cellular ?", blocks: [
      { t: "p", text: "L’Apple Watch Hermès (GPS + Cellular) dispose d’une connectivité cellulaire intégrée. Ainsi, vous restez toujours connecté, même sans votre iPhone. Vous pouvez passer et recevoir des appels, répondre à vos messages, et lire vos notifications, même quand votre iPhone n’est pas avec vous." },
    ] },
    { q: "Comment accéder à un réseau cellulaire sur mon Apple Watch Hermès ?", blocks: [
      { t: "p", text: "Quand vous jumelez votre Apple Watch Hermès (GPS + Cellular) à votre iPhone, vous êtes invité à la connecter au réseau cellulaire de votre opérateur. Vous pouvez également la configurer ultérieurement en utilisant l’app Apple Watch sur votre iPhone." },
    ] },
    { q: "Comment puis-je recevoir des appels sur mon Apple Watch Hermès (GPS + Cellular) ?", blocks: [
      { t: "p", text: "Le numéro de votre Apple Watch Hermès est le même que celui de votre iPhone. Quand votre Apple Watch est allumée et que la connexion à un réseau a été activée, votre montre vous prévient lorsque vous recevez un appel, même si votre iPhone n’est pas près de vous." },
    ] },
    { q: "Quel est le coût d’une connexion cellulaire ?", blocks: [
      { t: "p", text: "Bien que les forfaits varient en fonction des opérateurs, de nombreuses offres de périodes d’essai gratuites ou à prix réduit sont proposées pour l’Apple Watch Hermès. En savoir plus sur les opérateurs et les offres promotionnelles sur [www.apple.com/watch/cellular](https://www.apple.com/watch/cellular)." },
    ] },
    { q: "Puis-je utiliser mon Apple Watch Hermès (GPS + Cellular) à l’étranger ?", blocks: [
      { t: "p", text: "Les services d’itinérance ne sont pas disponibles sur l’Apple Watch Hermès (GPS + Cellular)." },
    ] },
    { q: "Comment puis-je savoir si le forfait mobile de mon iPhone est compatible avec l’Apple Watch Hermès (GPS + Cellular) ?", blocks: [
      { t: "p", text: "Vous pouvez contacter votre opérateur pour en savoir plus ou consulter la liste des opérateurs participants et des conditions d’éligibilité. Nous vous recommandons d’acheter votre Apple Watch Hermès dans votre pays de résidence pour profiter pleinement des fonctionnalités de votre Apple Watch Hermès." },
    ] }
  ] },
  { slug: "newsletter-emails-publicitaires", group: "la-maison-hermes", label: "Newsletter – emails publicitaires", qas: [
    { q: "Pourquoi s'inscrire à notre newsletter ?", blocks: [
      { t: "p", text: "La newsletter Hermès vous permet d'être facilement informé des dernières actualités de la maison : événements, défilés, expositions ou nouveautés. Nous nous engageons à ce que la fréquence d'envoie reste légère, et à ne pas communiquer votre adresse e-mail à des tiers." },
    ] },
    { q: "Comment recevoir notre newsletter ?", blocks: [
      { t: "p", text: "Vous pouvez vous inscrire à la newsletter sur le site Hermes.com en renseignant votre adresse e-mail dans le champ prévu à cet effet en bas de page, puis cliquez sur \"S'inscrire\". Si vous avez un compte Hermes.com, vous pouvez gérer votre abonnement à la newsletter dans la rubrique de votre compte client." },
    ] },
    { q: "Comment ne plus recevoir de communications publicitaires (newsletters, invitations, etc.) de la part d’Hermès ?", blocks: [
      { t: "p", text: "Vous pouvez, à tout moment, vous désinscrire simplement et directement : En gérant votre abonnement à la newsletter dans votre compte Hermes.com ; En cliquant sur le lien de « désabonnement » contenu dans chaque e-mail publicitaire que nous vous envoyons ; En contactant par e-mail notre Service Clients dont les coordonnées figurent sur notre site, dans la rubrique « Nous contacter ». Votre demande peut prendre quelques jours avant de devenir pleinement effective, ce qui signifie qu'il est possible que vous receviez encore des communications publicitaires dans les jours qui suivent votre demande de désabonnement." },
    ] }
  ] },
  { slug: "manufacture", group: "la-maison-hermes", label: "Manufacture", qas: [
    { q: "Pourquoi certains modèles ne sont-ils pas proposés en magasin ?", blocks: [
      { t: "p", text: "Chaque magasin Hermès a la liberté de sélectionner son offre de produits. Ainsi, certains modèles / coloris ne sont pas proposés dans tous les magasins." },
    ] },
    { q: "Hermès offre-t-il un service de personnalisation ?", blocks: [
      { t: "p", text: "Hermès propose différentes offres de personnalisation telles que le marquage simple de vos initiales sur des articles de maroquinerie, une production personnalisée d’un sac existant ou une création sur mesure. Pour en savoir plus, nous vous invitons à vous adresser à nos conseillers de vente dans nos magasins." },
    ] },
    { q: "Pouvez-vous me donner des explications sur le CITES?", blocks: [
      { t: "p", text: "Certains de nos articles en matières précieuses (crocodile, alligator, lézard...) ne peuvent quitter leur pays d'achat sans un certificat CITES (convention sur le commerce international des espèces de faune et de flore sauvages menacées d'extinction). Ce certificat sera remis à votre demande par votre magasin Hermès et peut nécessiter quelques semaines pour son établissement. Le certificat CITES a une durée de validité limitée dans le temps. Il se peut que vous ayez à renouveler votre demande auprès de vos autorités locales si vous désiriez à nouveau voyager avec votre article. Nous vous invitons à vérifier avec les autorités locales si des exceptions s'appliquent." },
    ] },
    { q: "Où trouver des informations complémentaires sur les articles Hermès ?", blocks: [
      { t: "p", text: "Si vous n’avez pas trouvé les informations dont vous aviez besoin sur notre site Internet, nous vous invitons à vous adresser à nos conseillers de vente dans nos magasins." },
    ] },
    { q: "Où sont fabriqués les objets de la Maison Hermès ? Quels matériaux utilisez-vous ?", blocks: [
      { t: "p", text: "La très grande majorité des objets Hermès est confectionnée par nos soins en France. Tous les objets de maroquinerie Hermès sont réalisés à la main, en France, par 2500 artisans selliers-maroquiniers dans nos manufactures. Tous nos articles en soie (cravates et carrés notamment) sont tissés et imprimés dans nos manufactures de la région lyonnaise, berceau de la soierie. La maison fait également appel à des savoir-faire spécifiques, comme l’horlogerie en Suisse, le cachemire de Mongolie, la laque du Vietnam ou la laine d’Ecosse." },
    ] }
  ] },
  { slug: "la-maison-hermes", group: "la-maison-hermes", label: "La Maison Hermès", qas: [
    { q: "Comment accéder à nos informations financières ?", blocks: [
      { t: "p", text: "Pour toutes les questions relatives à nos informations financières, nous vous remercions de consulter le site [finance.hermes.com](https://finance.hermes.com)." },
    ] },
    { q: "Comment en savoir plus sur la maison Hermès ?", blocks: [
      { t: "p", text: "Si vous souhaitez consulter des informations financières ou économiques, nous vous invitons à visiter notre site dédié [finance.hermes.com](https://finance.hermes.com)." },
    ] },
    { q: "Comment en savoir plus sur les actions généreuses de la maison Hermès ?", blocks: [
      { t: "p", text: "Pour toutes les questions relatives à une demande de mécénat ou si vous souhaitez entrer en contact avec la Fondation d'entreprise Hermès, nous vous remercions de consulter le site fondationdentreprisehermes.org/fr - rubrique« contact »." },
    ] },
    { q: "Quelle est la politique de développement durable d’Hermès ?", blocks: [
      { t: "p", text: "La mission d’Hermès en matière de développement durable est de nourrir le projet d’entreprise autour de l’authenticité de l’objet et de l’éthique de la maison dans toutes ses composantes. L’authenticité de l’objet se traduit notamment par le respect des matières premières naturelles, le développement des savoir-faire artisanaux, essentiellement en France. L’éthique de la maison, formalisée dans une charte, enrichit les relations d’Hermès avec ses collaborateurs, ses fournisseurs, ses clients, ses actionnaires. Hermès est un acteur attentif, concerné et engagé pour exercer ses activités dans le respect de son environnement écologique, social, économique et culturel. Nos engagements et nos initiatives sont détaillés dans notre section dédiée au développement durable." },
    ] },
    { q: "Que fait Hermès pour lutter contre la contrefaçon ?", blocks: [
      { t: "p", text: "Le Groupe Hermès est très actif en matière de lutte contre la contrefaçon. Une équipe de juristes spécialisés est chargée de protéger les créations du Groupe et de les défendre contre toutes atteintes. Les actions menées par cette équipe sont multiples et comprennent à la fois des mesures préventives (formations et lobbying) et des mesures coercitives (actions administratives, civiles ou pénales). Ces actions sont menées au niveau mondial avec une attention particulière portée sur Internet qui constitue aujourd’hui le premier vecteur de vente de produits de contrefaçon. Vous pouvez nous aider dans cette lutte en nous signalant tout site douteux via la rubrique « Nous contacter »." },
    ] },
    { q: "J'aimerais travailler pour la Maison Hermès, comment postuler ?", blocks: [
      { t: "p", text: "Vous pouvez accéder à nos offres d'emploi ou nous adresser une candidature spontanée en vous rendant sur notre site dédié : [hermesemployeur.com](https://hermesemployeur.com)." },
    ] }
  ] },
  { slug: "cookies", group: "la-maison-hermes", label: "Cookies", qas: [
    { q: "Mon ordinateur doit-il accepter les cookies pour pouvoir commander sur Hermes.com ?", blocks: [
      { t: "p", text: "HERMES utilise des cookies strictement nécessaires au service de commande en ligne sur le site Hermes.com, et pour mesurer l'activité du site pour rendre votre expérience la plus agréable possible. La plupart des navigateurs sont configurés pour accepter les cookies, mais si le votre ne l'est pas, vous pouvez modifier ce réglage dans le menu « préférences »." },
    ] },
    { q: "Quels cookies utilisons-nous ?", blocks: [
      { t: "p", text: "Un cookie est un petit fichier texte sauvegardé sur votre ordinateur, votre tablette ou votre mobile et qui permet d’enregistrer et de suivre des données concernant votre utilisation du site Internet. Deux types de cookies sont présents sur notre site : - les cookies strictement nécessaires au fonctionnement du site, qui vous permettent d’utiliser les principales fonctionnalités d'Hermes.com tel que le stockage de votre sélection de produits dans votre panier. Ces cookies facilitent la navigation et sont nécessaires pour effectuer des achats en ligne. - les cookies tiers, notamment les cookies d'analyses statistiques qui recueillent des informations de navigation sur notre site, nous permettent d'améliorer votre expérience utilisateur et d'adapter nos services à vos préférences. Les cookies publicitaires visent à personnaliser et/ou améliorer les contenus et la navigation en vous proposant des services susceptibles de vous intéresser sur d’autres sites Internet." },
    ] },
    { q: "Comment gérer les préférences en matières de cookies ?", blocks: [
      { t: "p", text: "Toutes les informations collectées sont anonymes. Vous pouvez à tout moment désactiver et/ou effacer les cookies de votre ordinateur, tablette ou mobile, ou en supprimant les cookies dans votre historique de navigation. Nous vous recommandons de ne pas désactiver les cookies strictement nécessaires au fonctionnement du site car cela vous empêcherait de commander en ligne et de bénéficier des services du site Hermes.com. Afin de gérer les cookies au plus près de vos attentes nous vous invitons à paramétrer votre navigateur en tenant compte de la finalité des cookies. Pour consulter les instructions relatives à la gestion et à la suppression des cookies, merci de vous reporter à la rubrique « Informations sur les cookies »." },
    ] }
  ] },
  { slug: "securite-et-protection-des-donnees", group: "la-maison-hermes", label: "Sécurité et Protection des données", qas: [
    { q: "Le serveur du site Hermes.com est-il sécurisé ?", blocks: [
      { t: "p", text: "HERMÈS a mis en place des mesures de sécurité pour protéger les informations personnelles que vous communiquez contre les accès et usages non autorisés. Veuillez cependant considérer que la transmission de données sur Internet n'est jamais sûre à 100 % et que toute information communiquée en ligne peut être potentiellement collectée et utilisée par d'autres personnes que celles qui en étaient destinataires." },
    ] },
    { q: "Que sont les Règles d’entreprise contraignantes ou Binding Corporate Rules (BCR) ?", blocks: [
      { t: "p", text: "La protection des données personnelles et le respect de la vie privée des personnes sont des enjeux majeurs pour le groupe Hermès et des éléments essentiels pour maintenir une relation de confiance. Dans ce contexte, le groupe Hermès a adopté et mis en œuvre des Règles d’entreprise contraignantes ou Binding Corporate Rules (BCR). Les BCR désignent une politique de protection des données permettant d'assurer un niveau de protection suffisant aux données personnelles transférées à l’intérieur du groupe Hermès vers des entités du groupe situées hors du territoire de l'Union européenne. Les BCR sont un outil reconnu à l'article 47 du Règlement Général sur la Protection des Données (« RGPD »)*. Elles sont juridiquement contraignantes et respectées par les entités signataires du groupe Hermès, quel que soit leur pays d’implantation, ainsi que par tous leurs salariés. Nos BCR incluent : La désignation d'un responsable de la protection des données ; Des engagements de sécurité des données ; Un programme d’audit pour vérifier l’application des BCR ; Un programme interne de gestion des demandes des clients sur leurs données ; Un programme de formation pour nos employés impliqués dans le traitement de données personnelles de nos clients ; La publication des BCR sur Internet et sur notre Intranet et la mise à disposition d’une copie de celles-ci sur demande. Pour consulter le texte complet de nos BCR, cliquez ici. * Le RGPD est un règlement européen qui encadre le traitement des données personnelles sur le territoire de l’Union européenne. Il a été adopté le 27 avril 2016 et devenu d’application obligatoire le 25 mai 2018. Les nouvelles règles prévues par le RGPD consistent notamment à donner aux personnes plus de contrôle sur leurs données personnelles et à renforcer le rôle des autorités nationales de protection des données." },
    ] },
    { q: "Comment exercer mes droits sur les données personnelles me concernant ?", blocks: [
      { t: "p", text: "Conformément à la réglementation applicable, vous bénéficiez du droit de demander l’accès, la rectification, l’effacement et la portabilité de vos données à caractère personnel, d’en restreindre le traitement ou de vous y opposer. Un résumé de ces droits est disponible dans notre Politique de confidentialité accessible en cliquant ici. Veuillez noter que vos droits sont applicables uniquement à vos propres données personnelles. Vous ne pourrez pas, par exemple, demander un accès aux données de quelqu’un d’autre. C’est pourquoi, si vous exercez l’un des droits mentionnés ci-dessus, il vous sera demandé, d’une part, de nous faire savoir quel droit vous souhaitez exercer et, d’autre part, de nous fournir certaines informations pour que nous puissions vous identifier (par exemple : copie d’une carte d’identité, passeport ou autre pièce d’identité légalement reconnue). Ces mesures nous permettront de traiter votre demande en vous protégeant contre les demandes frauduleuses émanant de tiers et en conformité avec la réglementation. Lorsque vous demanderez l’accès, la rectification ou l’effacement de vos données, par exemple, nous vous fournirons les informations demandées dans les meilleurs délais à compter de la réception de votre demande sans que cela n’excède un mois. Ce délai pourra être plus long si votre demande est complexe ou intervient dans un contexte justifiant un tel allongement. Nous vous en informerions si cela devait être le cas. Nous nous conformerons à vos demandes dans la mesure exigée par la loi ; dans certains cas, nous pourrons être légalement tenus ou autorisés à conserver vos données. En pareil cas, nous vous en informerions. Pour exercer vos droits, vous pouvez contacter notre Service Clients dont les coordonnés figurent sur notre site, dans la rubrique « Nous contacter ». Si vous avez des questions ou des préoccupations concernant le traitement des données, vous pouvez également contacter notre Délégué à la protection des données du groupe dont les coordonnées figurent dans notre Politique de confidentialité, dans la rubrique « Nous contacter »." },
    ] },
    { q: "Comment puis-je obtenir plus d’informations sur la gestion de mes données et sur mes droits ?", blocks: [
      { t: "p", text: "Vous pouvez obtenir davantage d’informations sur les données que nous collectons et utilisons ainsi que sur vos droits en consultant notre Politique de confidentialité accessible en cliquant ici. Vous pouvez également accéder au texte intégral de nos BCR en cliquant ici. Enfin, si vous pensez que vos réponses ne figurent pas dans ces documents, vous pouvez contacter notre Service Clients ou écrire à notre Délégué à la protection des données dont les coordonnées figurent dans notre Politique de confidentialité, dans la rubrique « Nous contacter »." },
    ] }
  ] }
];

const FAQ_BY_SLUG: Record<string, FaqTopic> = Object.fromEntries(FAQ_TOPICS.map((t) => [t.slug, t]));
// Sidebar label -> topic slug (the original's sidebar wording).
const FAQ_LABEL_TO_SLUG: Record<string, string> = {
  "Navigation": "navigation",
  "Commande": "commande",
  "Cadeau": "cadeau",
  "Livraison": "livraison",
  "Retrait en magasin": "retrait-en-magasin",
  "Paiement": "paiement",
  "Retour et échanges": "retour-et-echanges",
  "Création de compte": "creation-de-compte",
  "Mot de passe oublié": "mot-de-passe-oublie",
  "Paramètre et annulation": "parametre-et-annulation",
  "Disponibilité": "disponibilite",
  "Guide des tailles": "guide-des-tailles",
  "Entretiens et réparation": "entretiens-et-reparation",
  "Authentification": "authentication",
  "Magasins proposant de la beauté": "magasins-proposant-de-la-beaute",
  "Boite orange": "boite-orange",
  "Sur-mesure": "sur-mesure",
  "Apple Watch Hermès": "apple-watch-hermes",
  "Newsletter – emails publicitaires": "newsletter-emails-publicitaires",
  "Manufacture": "manufacture",
  "La Maison Hermès": "la-maison-hermes",
  "Cookies": "cookies",
  "Sécurité et Protection des données": "securite-et-protection-des-donnees",
};
// The original's FAQ topic URL: /fr/fr/faq/<group>/<slug>/ (the landing page
// is /fr/fr/faq/); routing.ts only knows the payment topic, so the full path
// is computed here and the App-level route fallbacks resolve direct loads.
function faqPath(topic: string): string {
  if (topic === "index") return "/fr/fr/faq/";
  const t = FAQ_BY_SLUG[topic];
  return t ? `/fr/fr/faq/${t.group}/${t.slug}/` : `/fr/fr/faq/`;
}

// "Encore des questions ?" photo — the original's own FAQ banner image
// (banniere-faq.png), found in the page's HTML: a still-life of grey
// crates, orange tape rings and wooden shelves. Served at the original's
// own 440px-high variant.
const FAQ_MORE_QUESTIONS_IMG = "https://assets.hermes.com/is/image/hermesedito/banniere-faq.png?fit=hfit&hei=440";

// Sidebar groups — the original's own order, labels and items
// (live-read 2026-11-23). Group keys are the France URL slugs.
const FAQ_GROUPS: { key: string; label: string; icon: "bag" | "person" | "box" | "h"; items: string[] }[] = [
  { key: "achat-en-ligne", label: "ACHAT EN LIGNE", icon: "bag", items: ["Navigation", "Commande", "Cadeau", "Livraison", "Retrait en magasin", "Paiement", "Retour et échanges"] },
  { key: "compte-client", label: "COMPTE CLIENT", icon: "person", items: ["Création de compte", "Mot de passe oublié", "Paramètre et annulation"] },
  { key: "objets", label: "OBJETS", icon: "box", items: ["Disponibilité", "Guide des tailles", "Entretiens et réparation", "Authentification", "Magasins proposant de la beauté", "Boite orange", "Sur-mesure", "Apple Watch Hermès"] },
  { key: "la-maison-hermes", label: "LA MAISON HERMÈS", icon: "h", items: ["Newsletter – emails publicitaires", "Manufacture", "La Maison Hermès", "Cookies", "Sécurité et Protection des données"] },
];

// Inline links inside FAQ answers: [label](target) — contact / account /
// stores / privacy / terms / home navigate inside the clone; anything
// starting with http(s):// or mailto: opens externally.
function faqRich(text: string, go: (v: View, opts?: { restore?: boolean }) => void): React.ReactNode {
  const parts = text.split(/\[([^\]]+)\]\(([^)]+)\)/g);
  if (parts.length === 1) return text;
  const out: React.ReactNode[] = [];
  const pageFor: Record<string, View> = {
    contact: { t: "page", page: "contact" },
    account: { t: "account" },
    stores: { t: "page", page: "stores" },
    privacy: { t: "page", page: "privacy" },
    terms: { t: "page", page: "terms" },
    home: { t: "home" },
  };
  for (let i = 0; i < parts.length; i++) {
    if (i % 3 === 0) { if (parts[i]) out.push(parts[i]); continue; }
    if (i % 3 === 1) continue; // label — rendered with its target below
    const label = parts[i - 1] ?? "";
    const target = parts[i] ?? "";
    const view = pageFor[target];
    if (view) out.push(<button key={i} type="button" className="underline underline-offset-2" onClick={() => go(view)}>{label}</button>);
    // Defence in depth: external FAQ links must use a safe scheme. The text
    // is static today, but a future javascript:/data: target must never
    // become a clickable link — render it as plain text instead.
    else if (/^(https?:|mailto:)/i.test(target)) out.push(<a key={i} href={target} target="_blank" rel="noreferrer" className="underline underline-offset-2">{label}</a>);
    else out.push(<span key={i}>{label}</span>);
  }
  return <>{out}</>;
}

function FaqPage({ topic, go }: { topic: string; go: (v: View, opts?: { restore?: boolean }) => void }) {
  const active = FAQ_BY_SLUG[topic];
  const isLanding = topic === "index" || !active;
  const qas = active?.qas ?? [];
  const [openGroup, setOpenGroup] = useState(active?.group ?? "achat-en-ligne");
  const [openQa, setOpenQa] = useState(() => {
    if (typeof window === "undefined") return 0;
    const h = window.location.hash.replace("#", "");
    const i = qas.findIndex((x) => x.hash === h);
    return i >= 0 ? i : 0;
  });
  const activeItem = active?.label ?? "";
  const openQuestion = (i: number) => {
    setOpenQa(i);
    const hash = qas[i]?.hash;
    if (!hash) return; // topics fetched as text only have no hash — leave the fragment alone
    try { window.history.replaceState(null, "", `#${hash}`); } catch { /* ignore */ }
  };
  const groupIcon = (icon: "bag" | "person" | "box" | "h") => {
    if (icon === "h") return <span className="font-serif-d text-[15px] leading-none">H</span>;
    if (icon === "bag") return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M6 8h12l-1.2 12H7.2L6 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>;
    if (icon === "person") return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1-3.5 4-5 7-5s6 1.5 7 5" /></svg>;
    return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 8l9-4 9 4v8l-9 4-9-4V8Z" /><path d="M3 8l9 4 9-4M12 12v8" /></svg>;
  };
  return (
    <div className="mx-auto w-full max-w-[1258px] px-4 pb-16 pt-6">
      <div className="grid gap-4 lg:grid-cols-[413px_1fr]">
        <div>
          <button aria-label="Retour" className="mb-4 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.25em]" onClick={() => window.history.back()}>
            <span aria-hidden="true">←</span> Retour
          </button>
          <div className="bg-[#fffcf7] py-2">
            {FAQ_GROUPS.map((g) => (
              <div key={g.key}>
                <button
                  aria-expanded={openGroup === g.key}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left"
                  onClick={() => setOpenGroup(openGroup === g.key ? "" : g.key)}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/20">{groupIcon(g.icon)}</span>
                  <span className="flex-1 text-[12px] font-medium uppercase tracking-[0.18em]">{g.label}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true" className={openGroup === g.key ? "rotate-180" : ""}><path d="M6 9l6 6 6-6" /></svg>
                </button>
                {openGroup === g.key && (
                  <div className="pb-2">
                    {g.items.map((item) => {
                      const isActive = item === activeItem;
                      return (
                        <button
                          key={item}
                          aria-current={isActive ? "page" : undefined}
                          className={`block w-full py-2 pl-7 pr-4 text-left text-sm hover:underline ${isActive ? "font-bold text-black" : "text-[#696969]"}`}
                          onClick={() => { if (isActive) return; go({ t: "faq", topic: FAQ_LABEL_TO_SLUG[item] ?? "paiement" }); }}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
        <div className="bg-[#fffcf7] px-6 py-6 sm:px-8">
          {isLanding ? (
            <>
              <h1 className="text-base font-bold uppercase tracking-[0.2em]">Une question ?</h1>
              <p className="mt-4 text-sm leading-7 text-neutral-700">Pour en savoir plus sur notre savoir-faire ou nos actions, ou encore sur la sécurité et la confidentialité des données que vous nous confiez.</p>
              <h2 className="mt-8 text-base font-bold uppercase tracking-[0.2em]">Catégories</h2>
              {FAQ_GROUPS.map((g) => (
                <div key={g.key} className="mt-6">
                  <p className="flex items-center gap-2 text-[12px] font-medium uppercase tracking-[0.18em]"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-black/20">{groupIcon(g.icon)}</span>{g.label}</p>
                  <div className="mt-2 pl-10">
                    {g.items.map((item) => (
                      <button key={item} className="block py-1 text-left text-sm text-[#696969] hover:underline" onClick={() => go({ t: "faq", topic: FAQ_LABEL_TO_SLUG[item] ?? "paiement" })}>{item}</button>
                    ))}
                  </div>
                </div>
              ))}
            </>
          ) : (
            <>
              <h1 className="text-base font-bold uppercase tracking-[0.2em]">{active.label}</h1>
              <div className="mt-2">
                {qas.map((qa, i) => (
                  <div key={qa.hash ?? `${active.slug}-${i}`} className="border-b border-[#f6f1eb]">
                    <button
                      aria-expanded={openQa === i}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left"
                      onClick={() => openQuestion(i)}
                    >
                      <span className="text-[15px] font-bold text-black">{qa.q}</span>
                      <span aria-hidden="true" className="shrink-0 text-xl font-light leading-none">{openQa === i ? "−" : "+"}</span>
                    </button>
                    {openQa === i && (
                      <div className="pb-5 text-sm leading-6 text-neutral-700">
                        {qa.blocks.map((b, j) => b.t === "li" ? (
                          <p key={j} className="mt-2 whitespace-pre-line pl-4">•&nbsp;&nbsp;{faqRich(b.text, go)}</p>
                        ) : b.t === "h" ? (
                          <p key={j} className="mt-4 font-bold text-black">{faqRich(b.text, go)}</p>
                        ) : (
                          <p key={j} className={j === 0 ? "whitespace-pre-line" : "mt-2 whitespace-pre-line"}>{faqRich(b.text, go)}</p>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
      {/* "Encore des questions ?" — only on topic pages (live-read
          2026-11-23): the original's index has no such card, the footer
          service strip follows instead. White card centred over the
          still-life photo, overlapping its lower part and extending below
          it onto the cream page background; no button or link in the card. */}
      {!isLanding && (
      <div className="mt-14">
        {FAQ_MORE_QUESTIONS_IMG ? (
          <img src={FAQ_MORE_QUESTIONS_IMG} alt="A group of colorful objects are arranged on a shelf" className="aspect-[4/1] w-full object-cover" />
        ) : null}
        <div className={`relative mx-auto w-full max-w-[1020px] bg-[#fffcf7] px-6 py-12 text-center ${FAQ_MORE_QUESTIONS_IMG ? "-mt-[121px]" : ""}`}>
          <h3 className="font-serif-d text-3xl italic">Encore des questions ?</h3>
          <p className="mt-4 text-sm leading-6 text-neutral-700">Vous avez besoin de nous contacter ?</p>
          <p className="text-sm leading-6 text-neutral-700">Nos conseillers sont à votre écoute et seront ravis de répondre à vos questions.</p>
        </div>
      </div>
      )}
    </div>
  );
}

function BespokeHero() {
  // Hero film for the bespoke equestrian page — the original's own film,
  // autoplay muted loop with Pause + Enable sound controls, the same
  // pattern as the Baladeur board (2026-11-17).
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [paused, setPaused] = useState(false);
  useEffect(() => { const v = videoRef.current; if (!v) return; v.muted = muted; if (paused) v.pause(); else v.play().catch(() => {}); }, [muted, paused]);
  return (
    <div className="relative">
      <video ref={videoRef} src="/videos/bespoke-equestrian-hero.mp4" className="aspect-video w-full object-cover" autoPlay muted loop playsInline aria-label="The Hermès saddle film" />
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-6 pb-6 pt-16 text-white sm:px-10">
        <h1 className="font-serif-d text-2xl italic sm:text-4xl">The Hermès saddle, savoir-faire and performance</h1>
        <p className="mt-3 max-w-2xl text-sm leading-7">180 years of expertise in creating sports saddles that fit horses perfectly and meet all their riders&apos; expectations.</p>
      </div>
      <div className="absolute bottom-[10px] right-[10px] z-10 flex items-center gap-[5px]">
        <button aria-label={paused ? "Play video" : "Pause video"} aria-pressed={paused} className="flex h-9 w-9 items-center justify-center text-white" onClick={() => setPaused(!paused)}>
          {paused
            ? <svg width="10" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5-13-7.5Z" /></svg>
            : <svg width="10" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="4" width="5" height="16" /><rect x="14" y="4" width="5" height="16" /></svg>}
        </button>
        <button aria-label={muted ? "Enable sound" : "Mute"} aria-pressed={!muted} className="flex h-9 w-9 items-center justify-center text-white" onClick={() => setMuted(!muted)}>
          {muted
            ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none" /><path d="M16 9l6 6M22 9l-6 6" /></svg>
            : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" stroke="none" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></svg>}
        </button>
      </div>
    </div>
  );
}

// Femme Défilé editorial pages (in-app, 2026-11-21 audit fix), modeled on
// the bespoke-equestrian page: title + intro + sections + credits, all copy
// verbatim from the original's /content/ pages (read via text fetch
// 2026-11-21). NOT rendered: the show film ("Revivez le défilé") and the
// highlighted images — their URLs appear in neither the text fetch nor the
// server-rendered copy; do not guess them (same rule as the bespoke
// workshop carousel). The text fetch concatenates credit role labels and
// names ("MusiqueFilippo Fior"); the separators below restore the obvious
// spacing only — no words added or changed.
const DEFILE_PAGES: Record<string, { title: string; intro: string[]; sections: { heading: string; body: string[] }[]; credits?: string }> = {
  "defile-femme-pe2027": {
    title: "Défilé femme printemps-été 2027",
    intro: [
      "La scène se déroule en extérieur, au plus fort de l’été. Le motif de l’éventail revient, encore et encore, insuffler du mouvement. Une brise se glisse entre la peau et le tissu. Sensuelle et assurée, elle traverse la chaleur avec une légèreté insoupçonnée.",
      "Une garde-robe légère, superposée. Les fermetures éclair modifient le drapé d’une jupe en charmeuse de soie, non sans rappeler les mouvements d’un éventail. Une parka en pongé se gonfle comme un parachute. De fines bandes de cuir sont méticuleusement brodées sur le mesh.",
    ],
    sections: [
      { heading: "Beauté", body: ["Hermès explore la légèreté et l’apesanteur dans une expression aérienne de la beauté. Diaphane et satinée, la peau semble immatérielle. Les sourcils, sauvages et affirmés, structurent le visage. Un voile de poudre de soie blanche capte la lumière sur les paupières quand un rose frais vivifie les lèvres."] },
    ],
    credits: "BK France – Film Studio Frédéric Sanchez – Musique Filippo Fior – Photographie runway Salvadore Dragone et Gianluca Carraro – Photographie détails Thue Nørgaard – Photographie ambiance Zoé Joubert – Photographie ambiance Virgile Guinard – Photographie Backstage",
  },
  "defile-femme-ah2026": {
    title: "Défilé femme automne-hiver 2026",
    intro: [],
    sections: [
      { heading: "Revivez le défilé", body: [
        "Au crépuscule, la perception s’altère et les sens s’aiguisent. Une silhouette ciselée émerge entre les ombres et les lumières. Elle avance, sensuelle, confiante, et ouvre un nouveau regard sur le monde.",
        "La collection emprunte les variations du clair-obscur. Les matières se métamorphosent à la lumière. Le vêtement dévoile ses lignes au gré des teintes qui se révèlent, tons chauds des derniers rayons de soleil et reflets du clair de lune.",
        "Un vestiaire dynamique. Le tailleur libère le mouvement, le jodhpur donne de l’élan, la silhouette structurée dessine un subtil trapèze.",
      ] },
      { heading: "Beauté", body: ["Les yeux deviennent un espace de profondeur et de vibration. Au crépuscule, la lumière s’efface et les couleurs se transforment. Le maquillage se décline en intensités, suivant le passage du jour à la nuit. Le regard se fait paysage nocturne, profond et captivant."] },
    ],
  },
  "defile-femme-ah2026-chapitre2": {
    title: "Défilé femme automne-hiver 2026 — Le second chapitre",
    intro: [],
    sections: [
      { heading: "Revivez le défilé", body: [
        "Au soleil couchant, un pavillon se transforme en scène lumineuse à Los Angeles. La collection et la danse se rencontrent à travers des gestes perfectionnés par le temps.",
        "Les lignes nettes contrastent avec les drapés et les constructions fluides, expressions d’une féminité aux multiples facettes dans un dialogue entre structure et flou, entre tension et liberté.",
        "Une silhouette en transformation. La soie, le satin et le velours apportent légèreté, mouvement et grâce, en contraste avec la précision ciselée du cuir, tandis que les couleurs profondes de la nuit viennent sublimer l’éclat des nuances précieuses.",
      ] },
      { heading: "Beauté", body: ["Deux maquillages, pour deux évocations de la beauté d’une danseuse : pendant la répétition, et après la représentation. Le blush vient sublimer l’éclat naturel de son corps vibrant d’énergie. Le regard se fait quant à lui plus intense, traduisant le sentiment d’accomplissement qu’elle ressent après la performance."] },
      { heading: "L’atmosphère", body: ["À la faveur du crépuscule, un jaune flave intense inonde le décor atmosphérique, effaçant toute frontière entre la scène et le paysage. Sur cette toile de fond panoramique, les silhouettes déambulent entre répétition et représentation, entre réalité et rêverie."] },
    ],
    credits: "Studio BK – Vidéo Studio Frédéric Sanchez – Musique Filippo Fior – Photographie défilé Salvatore Dragone et Gianluca Carraro – Photographie détails Max Farago – Photographie d’ambiance Justin Leveritt – Photographie d’ambiance Vincent Tullo – Photographie décor",
  },
};

function InfoPage({ page, settings, go, user, setUser }: { page: string; settings: Settings; go: (v: View, opts?: { restore?: boolean }) => void; user: { name: string; email: string } | null; setUser: (u: { name: string; email: string; expiresAt?: number } | null) => void }) {
  if (page === "sitemap") {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="font-serif-d text-3xl italic">Plan du site Hermès</h1>
        <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {Object.values(NAV).map((n) => (
            <div key={n.cat}>
              <button aria-label={`Sitemap ${catLabel(n.cat)}`} className="text-xs font-semibold uppercase tracking-[0.2em] underline-offset-4 hover:underline" onClick={() => go({ t: "category", cat: n.cat })}>{catLabel(n.cat)}</button>
              {n.subs.map((s) => <button key={s} aria-label={`Sitemap ${catLabel(n.cat)} ${s}`} className="block py-1 text-sm text-neutral-600 hover:underline" onClick={() => go({ t: "category", cat: n.cat, sub: s })}>{s}</button>)}
            </div>
          ))}
          {FOOTER_COLS.map((c) => (
            <div key={c.title}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em]">{c.title}</p>
              {c.links.map(([l, pg]) => <button key={l} aria-label={`Sitemap page ${l}`} className="block py-1 text-sm text-neutral-600 hover:underline" onClick={() => { if (pg.startsWith("faq:")) go({ t: "faq", topic: pg.slice(4) }); else go({ t: "page", page: pg }); }}>{l}</button>)}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (page === "track") {
    return <AccountView user={user} setUser={setUser} go={go} mode="login" />;
  }
  if (page === "contact") {
    // Contact Us page, per the original hermes.com/us/en/contact-us/
    // (audited 2026-11-11): BACK button above a white panel on the cream
    // page; "CONTACT US" in a pale heading band with a divider below it;
    // "Customer Service" sub-heading; hours line, then the phone on its
    // own line as a tel link; FAQs as a bold link; "* Informations requises"
    // right-aligned just above the form. Panel is ~2/3 of the viewport
    // wide (905px at 1366, ~1270px at 1919), full width on mobile.
    const back = () => { if (window.history.length > 1) window.history.back(); else go({ t: "home" }); };
    return (
      <div className="mx-auto px-4 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[1280px] sm:max-w-[66vw]">
          <button aria-label="Back" className="font-mono-d mb-4 text-xs font-medium uppercase tracking-[0.15em] text-black" onClick={back}>← RETOUR</button>
          <div className="bg-white">
            <div className="border-b border-[#e2d8ce] bg-[#fcf7f1] px-6 py-5 sm:px-8">
              <h1 className="font-mono-d text-xl font-medium uppercase">Nous contacter</h1>
            </div>
            <div className="px-6 py-7 sm:px-8">
              <h2 className="text-[15px] font-bold text-black">Service client</h2>
              <p className="mt-4 text-sm leading-7 text-neutral-700">Whatsapp France: +33 1 40 17 47 00. Du lundi au samedi de 9h à 18h30.</p>
              <p className="text-sm leading-7 text-neutral-700">Magasins et commandes en ligne du lundi au samedi 10h - 19h : +33 (0)1 40 17 47 00</p>
              <p className="text-sm leading-7 text-neutral-700">Pour les demandes d’information au Siège, contactez notre Standard général du lundi au vendredi 8h30 - 18h : +33 (0)1 40 17 47 17</p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">La réponse à votre question se trouve certainement dans la <a href="/fr/fr/faq/" aria-label="Questions fréquentes" className="font-bold underline underline-offset-4" onClick={(e) => { e.preventDefault(); go({ t: "faq", topic: "index" }); }}>FAQ</a></p>
              <p className="mt-4 text-sm leading-7 text-neutral-700">Vous pouvez également nous contacter en dehors des jours fériés :</p>
              <p className="mt-6 text-right text-xs text-neutral-600">* Informations requises</p>
              <ContactForm settings={settings} go={go} />
            </div>
          </div>
        </div>
      </div>
    );
  }
  if (page === "bespoke-equestrian") {
    // Bespoke equestrian editorial page, per the original
    // /fr/fr/content/329243-sur-mesure-equitation/ (read live 2026-11-17):
    // hero video with the title + intro overlaid at its foot, "Our range
    // of saddles" intro, the 4 saddles in alternating two-column sections
    // (text/photo), "A unique creation", then the 3 partner-rider profiles.
    // All copy is verbatim from the original; the 4 saddle photos are the
    // original's own editorial images (HEAD 200, 2026-11-17); the hero
    // video is the original's own film, downloaded and self-hosted.
    // NOT rendered: the "Highlighted images" workshop carousel (its 7
    // photo URLs are in neither the server-rendered page HTML nor the
    // text fetch, and the story content API 403s — the carousel loads
    // client-side; do not guess them). The rider photos ARE mapped
    // (2026-11-17): the "A placer en 1er/2ème/3ème" images sit directly
    // before each rider's name in the page HTML, in rider order, and the
    // photos themselves confirm it (Jeanne = woman show jumper on a bay;
    // Ben = man in a navy show jacket; Astier = man jumping a grey over
    // a cross-country fence) — each verified HEAD 200 + viewed.
    const back = () => { if (window.history.length > 1) window.history.back(); else go({ t: "home" }); };
    const mailto = "mailto:equitation@hermes.com?subject=Measure your desires";
    const saddles: { name: string; type: string; img: string; desc: string }[] = [
      { name: "Faubourg Saddle", type: "Jumping saddle, deep seat.", img: "https://assets.hermes.com/is/image/hermesedito/079955CK3D_FAUBOURG-2?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", desc: "Embodying the quintessence of Hermès' centuries-old expertise, the Faubourg saddle, co-developed with world number 2 rider Jérôme Guéry, opens a new chapter in the history of the House's saddles. The desire for excellence and innovation has led to the creation of a saddle that stands out from the rest. It's unique. With its deep seat, narrow saddletree, integrated blocks, and fused flap design, the Faubourg saddle becomes one with the horse and reveals its technical and aesthetic innovations at first glance." },
      { name: "Cavale Saddle", type: "Jumping saddle, mid-depth seat.", img: "https://assets.hermes.com/is/image/hermesedito/060771CK89_CAVALE%20II?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", desc: "In line with the Hermès Cavale developed with Simon Delestre, the Hermès Cavale II saddle keeps the same technical advantages, all the while bringing the rider significantly closer to their horse. Thanks to its central balance that brings great stability and its highly comfortable stitch-free seat, this jumping saddle, carefully designed to meet high-level expectations, also makes an excellent all-purpose saddle." },
      { name: "Vivace Saddle", type: "Jumping saddle, flat seat.", img: "https://assets.hermes.com/is/image/hermesedito/068493CK3D_VIVACE-2?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", desc: "Successor to the Steinkraus saddle and more recently to the Hermès Allegro, the Hermès Vivace saddle offers an unprecedented sensation of closeness between the horse and its rider by eliminating unnecessary thickness and pressure points for improved comfort. Perfectly adapted to riders who enjoy riding as much as jumping, it combines an advanced center of gravity with stability and comfort." },
      { name: "Arpège Saddle", type: "Dressage saddle, extra-deep seat.", img: "https://assets.hermes.com/is/image/hermesedito/068619CK3D_ARPEGE-3?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", desc: "Developed in collaboration with Hermès partner rider Jessica von Bredow-Werndl, world and European champion, the Hermès Arpège saddle is both modern and elegant, enabling riders to compete at the highest level. Its stitch-free calfskin seat and single-flap design ensure unparalleled comfort and proximity to the horse." },
    ];
    const riders: { name: string; since: string; bio: string; img: string }[] = [
      { name: "Jeanne Sadran", since: "Partner rider since 2025", img: "https://assets.hermes.com/is/image/hermesedito/A%20placer%20en%201er?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", bio: "Having ridden horses since she was a child, Jeanne Sadran is now considered a rising star in French show jumping. After making a name for herself at the highest level riding Dexter de Kerglenn, as a Hermès partner rider she is now making her mark on the international circuit with passion and determination." },
      { name: "Ben Maher", since: "Partner rider since 2023", img: "https://assets.hermes.com/is/image/hermesedito/A%20placer%20en%202%C3%A8me?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", bio: "A British Olympic champion and rider with an equally precise and elegant style, Ben Maher is one of the biggest names in show jumping worldwide. Based in London, he began horseback riding very early in life and rapidly rose through the ranks until he reached the apex of his sport. Teaming up with Hermès in 2023 was a natural collaboration for this distinctly elegant rider, who is as passionate about perfecting movements as he is about respecting horses." },
      { name: "Astier Nicolas", since: "Partner rider since 2013", img: "https://assets.hermes.com/is/image/hermesedito/A%20placer%20en%203%C3%A8me?fit=wrap%2C0&wid=1920&resMode=sharp2&op_usm=1%2C1%2C6%2C0", bio: "An eventing rider with an exceptional track record, Astier Nicolas has represented French excellence on the international stage for several years. A Hermès partner rider since 2013, Astier combines precision with finesse and elegance—a unique signature style in the eventing world." },
    ];
    return (
      <div className="mx-auto px-4 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[1280px]">
          <button aria-label="Back" className="font-mono-d mb-4 text-xs font-medium uppercase tracking-[0.15em] text-black" onClick={back}>← RETOUR</button>
          <BespokeHero />
          <div className="mx-auto mt-12 max-w-3xl text-center">
            <h2 className="font-serif-d text-2xl italic">Our range of saddles</h2>
            <p className="mt-4 text-sm leading-7 text-neutral-700">The Hermès saddle is where the House&apos;s expertise originates from. Each saddle is doubly custom-made and has its own identity. It harmoniously offers both its rider and horse a uniquely different riding experience.</p>
            <p className="mt-6"><a className="font-mono-d text-xs font-medium uppercase tracking-[0.15em] underline underline-offset-4" href={mailto}>Contact one of our experts to create your saddle</a></p>
          </div>
          <div className="mx-auto mt-16 max-w-5xl">
            {saddles.map((s, i) => (
              <div key={s.name} className="mb-16 grid items-center gap-8 lg:grid-cols-2">
                <div className={i % 2 === 1 ? "lg:order-2" : ""}>
                  <h3 className="font-serif-d text-2xl italic">{s.name}</h3>
                  <p className="mt-2 text-sm font-medium">{s.type}</p>
                  <p className="mt-4 text-sm leading-7 text-neutral-700">{s.desc}</p>
                </div>
                <img src={s.img} alt={s.name} loading="lazy" className={`w-full object-cover ${i % 2 === 1 ? "lg:order-1" : ""}`} />
              </div>
            ))}
          </div>
          <div className="mx-auto mt-12 max-w-3xl text-center">
            <h2 className="font-serif-d text-2xl italic">A unique creation</h2>
            <p className="mt-4 text-sm leading-7 text-neutral-700">Each saddle is much more than an object: it&apos;s the result of a combination of passion, precision, and collaboration. Born from a unique three-way collaboration bringing together a partner rider, a saddle expert, and a craftsman, each piece is crafted by a single master saddler in our workshops in Faubourg, Paris, and Normandy.</p>
            <p className="mt-6"><a className="font-mono-d text-xs font-medium uppercase tracking-[0.15em] underline underline-offset-4" href={mailto}>Contact our saddle experts</a></p>
          </div>
          <div className="mx-auto mt-16 max-w-3xl text-center">
            <h2 className="font-serif-d text-2xl italic">Hermès, the exceptional contemporary saddler</h2>
            <p className="mt-4 text-sm leading-7 text-neutral-700">The House is now represented by 14 international riders across the four Olympic disciplines: jumping, dressage, para-equestrian and eventing.</p>
          </div>
          <div className="mx-auto mt-10 grid max-w-5xl gap-10 lg:grid-cols-3">
            {riders.map((r) => (
              <div key={r.name} className="text-center">
                <img src={r.img} alt={r.name} loading="lazy" className="aspect-square w-full object-cover" />
                <h3 className="font-serif-d mt-4 text-xl italic">{r.name}</h3>
                <p className="mt-1 text-xs uppercase tracking-[0.15em] text-neutral-500">{r.since}</p>
                <p className="mt-3 text-sm leading-7 text-neutral-700">{r.bio}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  const defile = DEFILE_PAGES[page];
  if (defile) {
    // Femme Défilé editorial page — same layout as the bespoke page
    // (back button, centred serif headings, "Découvrez l’univers Femme"
    // link to the Femme parent). No film / highlighted images: their URLs
    // are not in the text fetch — see DEFILE_PAGES.
    const back = () => { if (window.history.length > 1) window.history.back(); else go({ t: "home" }); };
    return (
      <div className="mx-auto px-4 py-6 sm:py-8">
        <div className="mx-auto w-full max-w-[1280px]">
          <button aria-label="Back" className="font-mono-d mb-4 text-xs font-medium uppercase tracking-[0.15em] text-black" onClick={back}>← RETOUR</button>
          <div className="mx-auto mt-12 max-w-3xl text-center">
            <h1 className="font-serif-d text-3xl italic">{defile.title}</h1>
            {defile.intro.map((p, i) => <p key={i} className="mt-4 text-sm leading-7 text-neutral-700">{p}</p>)}
          </div>
          {defile.sections.map((s) => (
            <div key={s.heading} className="mx-auto mt-16 max-w-3xl text-center">
              <h2 className="font-serif-d text-2xl italic">{s.heading}</h2>
              {s.body.map((p, i) => <p key={i} className="mt-4 text-sm leading-7 text-neutral-700">{p}</p>)}
            </div>
          ))}
          {defile.credits ? <p className="mx-auto mt-16 max-w-3xl text-center text-xs leading-6 text-neutral-500">{defile.credits}</p> : null}
          <p className="mt-12 text-center"><button aria-label="Découvrez l’univers Femme" className="font-mono-d text-xs font-medium uppercase tracking-[0.15em] underline underline-offset-4" onClick={() => go({ t: "category", cat: "femme" })}>Découvrez l’univers Femme</button></p>
        </div>
      </div>
    );
  }
  const pg = PAGES[page] ?? PAGES.faq;
  const data = pg ?? { title: "Hermès", body: [] as string[] };
  // Admin-editable overrides (Theme & Settings): the delivery / returns /
  // payment text and the flagship store address, when the admin has set
  // them. Otherwise the original's wording stands.
  let body = data.body;
  if (page === "shipping" && settings.deliveryText) body = settings.deliveryText.split("\n\n");
  if (page === "returns" && settings.returnsText) body = settings.returnsText.split("\n\n");
  if (page === "payment" && settings.paymentMethods) body = settings.paymentMethods.split("\n\n");
  if (page === "stores" && settings.flagshipStore) body = data.body.map((b) => b.replace("691 Madison Avenue, New York", settings.flagshipStore));
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="font-serif-d text-3xl italic">{data.title}</h1>
      {body.flatMap((b) => b.split("\n\n")).map((b, i) => <p key={i} className="mt-4 text-sm leading-7 text-neutral-700">{b}</p>)}
      {page === "contact" && <ContactForm settings={settings} go={go} />}
      {(page === "legal") && <p className="mt-4 text-sm">Service client — {settings.serviceHours}.</p>}
      <button aria-label="Continue shopping" className="mt-8 border border-black px-8 py-3 text-[11px] font-semibold uppercase tracking-[0.25em]" onClick={() => go({ t: "home" })}>Continuez vos achats</button>
    </div>
  );
}

function AboutPage({ go }: { go: (v: View, opts?: { restore?: boolean }) => void }) {
  // "L'esprit d'entreprendre" (content/332841) — verbatim from hermes.com,
  // fetched 2026-11-23. The A PROPOS menu heading opens this page. (The
  // "de croissance Ce dynamisme" line is verbatim as the original's page
  // text extracts it — no period between the two sentences.)
  const sections: { heading: string; body: string[] }[] = [
    { heading: "Une maison indépendante", body: ["À l’appui d’une structure actionnariale familiale, l’indépendance de la maison Hermès témoigne de la solidité de son modèle artisanal de croissance Ce dynamisme engage la maison à aller de l’avant dans le respect de ses valeurs : transmission, durabilité et humanisme. L’entrée du groupe au CAC 40 en juin 2018 et dans l’Euro Stoxx 50 en décembre 2021 a consacré cet esprit d’entreprendre. Depuis 2013, Axel Dumas, gérant et membre de la sixième génération de la famille fondatrice, porte la vision du développement international et multilocal d’Hermès."] },
    { heading: "Une maison créatrice de valeur sociale", body: ["Entreprise engagée, Hermès montre son attachement à la création de valeur sociale pour favoriser un développement responsable en France comme à l’étranger. Cela se traduit de manière collective par la création d’emplois. De 2023 à 2025, près de 6200 nouveaux collaborateurs ont rejoint l'entreprise, dont 3500 en France.", "Fidèle à son engagement d’employeur responsable, la création de valeur sociale s’exerce également de manière individuelle, par le versement d’une participation et d’un intéressement annuels aux collaborateurs en France, ainsi que par des plans d’attribution gratuite d’actions. Depuis 2007, six plans d’attribution d’actions se sont ainsi succédé et, à fin 2024, plus de 70 % des collaborateurs d’Hermès sont devenus actionnaires. Hermès témoigne ainsi de sa volonté de partager les fruits de sa croissance avec celles et ceux qui y contribuent par leur travail quotidien."] },
    { heading: "L’esprit d’entreprendre, au cœur de la maison Hermès", body: ["Depuis 1837, l’esprit d’entreprendre guide Hermès dans toutes les étapes de son développement. Il s’illustre par la liberté et le foisonnement de la créativité au sein de chacun des 16 métiers, et par une capacité d’innovation constante associée à des savoir-faire d’exception que la maison s’attache à sauvegarder, transmettre et développer. L’intégration de ses activités de production, préservées ou consolidées par des acquisitions, et la relation de long terme avec ses partenaires constituent la singularité du modèle Hermès.", "Concrètement, l’entreprise s’engage durablement dans les territoires et auprès des communautés où sont ancrées ses activités.", "Cet esprit se déploie par ailleurs à travers un réseau international de magasins, tous rendus uniques par le dialogue qu’ils entretiennent avec la culture locale.", "Au plus près de leur clientèle aux quatre coins du monde, les directeurs de magasin sont, en effet, libres de composer, parmi les métiers de la maison, une sélection originale d’objets proposés au sein de leur magasin. Cette approche multilocale permet à Hermès d’aller au-devant des attentes spécifiques de ses clients en leur apportant une expérience d’achat singulière d’un territoire à l’autre."] },
    { heading: "Six générations d'artisans", body: ["Depuis 1837, génération après génération, la maison Hermès suit une double trame, celle du travail minutieux de l’artisan et celle du mode de vie de ses clients."] },
  ];
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <p className="text-[11px] uppercase tracking-[0.3em] text-neutral-500">À propos d’Hermès</p>
      <h1 className="font-serif-d mt-2 text-4xl italic">L’esprit d’entreprendre</h1>
      <p className="mt-5 text-sm leading-7 text-neutral-700">Depuis six générations, Hermès est une maison française familiale indépendante, artisanale, créative, innovante, engagée et responsable. Tout en concevant des objets intemporels et durables, elle s’emploie à sauvegarder, transmettre et développer les savoir-faire et gestes d’excellence en accord avec ses valeurs humanistes issues de l’artisanat.</p>
      {sections.map((s) => (
        <div key={s.heading} className="mt-12 text-center">
          <h2 className="font-serif-d text-2xl italic">{s.heading}</h2>
          {s.body.map((p, i) => <p key={i} className="mt-4 text-sm leading-7 text-neutral-700">{p}</p>)}
        </div>
      ))}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        {[["Maroquinerie", "maroquinerie"], ["Femme", "femme"], ["Maison", "maison-art-de-vivre"]].map(([l, c]) => (
          <button key={l} aria-label={`Découvrir ${l}`} className="border border-black px-4 py-4 text-[11px] font-semibold uppercase tracking-[0.2em]" onClick={() => go({ t: "category", cat: c ?? "home" })}>{l}</button>
        ))}
      </div>
    </div>
  );
}

const fmt2 = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";

function CartPage({ cart, setCart, settings, go, total, count, products }: { cart: CartItem[]; setCart: (c: CartItem[]) => void; settings: Settings; go: (v: View, opts?: { restore?: boolean }) => void; total: number; count: number; products: Product[] }) {
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftCard, setGiftCard] = useState<"blank" | "personal">("blank");
  const [giftMsg, setGiftMsg] = useState("");
  const [hidePrice, setHidePrice] = useState(false);
  // The cart page shows NO payment details/methods or card fields (verified
  // live on hermes.com §E) — only the BUY WITH APPLE PAY button below.
  const delayFor = (i: CartItem) => products.find((p) => p.id === i.productId)?.shippingDelay ?? "";
  // Offer / promo code (Admin Panel > Offers)
  const [codeInput, setCodeInput] = useState("");
  const [codeMsg, setCodeMsg] = useState("");
  const [, setCodeTick] = useState(0);
  const offerNow = ACTIVE_OFFER;
  const { discount: offerDiscount, freeShipping: offerFreeShip } = cartOfferDiscount(cart, products);
  const cartGrandTotal = Math.max(0, total - offerDiscount);
  // Right column (shared by the filled and empty cart): Orange Box,
  // Customer Service, Reinsurance — in that order, as on hermes.com (§E).
  const rightCol = (
    <div className="space-y-6">
      <section className="bg-[#fffcf7] px-5 py-5" aria-label="The orange box section">
        <div className="border-b border-[#f6f1eb] pb-4"><h2 className={CO_HEAD_LG}>La Boîte Orange</h2></div>
        <div className="flex items-center gap-4 py-4">
          <img src="https://www.hermes.com/fr/fr/assets/images/orange-box.png" alt="" aria-hidden="true" className="h-[70px] w-[70px] shrink-0" style={{ boxShadow: "-6px 6px 12px #f6f1eb78" }} />
          <p className="text-xs leading-5 text-black">Toutes les commandes sont livrées dans une boîte orange enveloppée d'un ruban Bolduc à l'exception de <button aria-label="Certains objets exceptions" className="underline" onClick={() => go({ t: "page", page: "gifting" })}>certains objets</button></p>
        </div>
      </section>
      <section className="bg-[#fffcf7] px-5 py-5" aria-label="Customer service section">
        <h2 className={CO_HEAD}>Service client</h2>
        <p className="mt-4 text-sm text-neutral-600">Whatsapp France: +33 1 40 17 47 00. Du lundi au samedi de 9h à 18h30.</p>
        <p className="mt-1 text-sm text-neutral-600">Magasins et commandes en ligne du lundi au samedi 10h - 19h : +33 (0)1 40 17 47 00</p>
        <p className="mt-1 text-sm text-neutral-600">Pour les demandes d’information au Siège, contactez notre Standard général du lundi au vendredi 8h30 - 18h : +33 (0)1 40 17 47 17</p>
      </section>
      <section className="bg-[#fffcf7] px-5 py-5" aria-label="Reinsurance section">
        <h2 className={CO_HEAD}>Réassurance</h2>
        <div className="mt-5 grid grid-cols-3 gap-4 text-center">
          <button aria-label="Livraison gratuite depuis le panier" className="flex flex-col items-center gap-2 text-sm" onClick={() => go({ t: "page", page: "shipping" })}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 8l9-4 9 4v8l-9 4-9-4V8Z" /><path d="M3 8l9 4 9-4M12 12v8" /></svg>
              Livraison gratuite
            </button>
            <button aria-label="Retours et échanges depuis le panier" className="flex flex-col items-center gap-2 text-sm" onClick={() => go({ t: "page", page: "returns" })}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M7 8h11l-3-3M17 16H6l3 3" /></svg>Retours &amp; échanges</button>
          <button aria-label="Paiement sécurisé depuis le panier" className="flex flex-col items-center gap-2 text-sm" onClick={() => go({ t: "page", page: "payment" })}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>Paiement sécurisé</button>
        </div>
      </section>
    </div>
  );
  // Minimal cart-page footer (§E): five links + copyright only — no
  // newsletter / footer services block on the cart page. The link set is
  // the original's France cart footer (live-read 2026-11-23):
  // "Conditions Générales de Vente / Conditions Générales d'Utilisation /
  // Données personnelles / Mentions légales / Plan du site".
  const cartFooter = (
    <div className="mt-10 border-t border-[#f6f1eb] bg-[#fffcf7] px-5 py-5 text-[13px] text-neutral-600">
      <p>
        <button aria-label="Cart footer Conditions Générales de Vente" className="hover:underline" onClick={() => go({ t: "page", page: "terms" })}>Conditions Générales de Vente</button>
        {" | "}
        <button aria-label="Cart footer Conditions Générales d'Utilisation" className="hover:underline" onClick={() => go({ t: "page", page: "terms" })}>Conditions Générales d'Utilisation</button>
        {" | "}
        <button aria-label="Cart footer Données personnelles" className="hover:underline" onClick={() => go({ t: "page", page: "privacy" })}>Données personnelles</button>
        {" | "}
        <button aria-label="Cart footer Mentions légales" className="hover:underline" onClick={() => go({ t: "page", page: "legal" })}>Mentions légales</button>
        {" | "}
        <button aria-label="Cart footer Plan du site" className="hover:underline" onClick={() => go({ t: "page", page: "sitemap" })}>Plan du site</button>
      </p>
      <p className="pt-1">{settings.copyrightText || "© Hermès 2026. Tous droits réservés"}</p>
    </div>
  );
  return (
    <div className="min-h-screen bg-[#fcf7f1]">
      <div className="mx-auto max-w-[1290px] px-4 py-6 sm:px-6">
        <div className="relative flex items-start">
          <button aria-label="Retour à la boutique" className="flex h-10 items-center gap-1.5 text-sm" onClick={() => { if (window.history.length > 1) window.history.back(); else go({ t: "home" }); }}>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 12H4m0 0 6-6M4 12l6 6" /></svg><span className="hidden sm:inline">Retour</span>
          </button>
          <span className="absolute left-1/2 top-0 -translate-x-1/2"><HermesLogo settings={settings} variant="brand" /></span>
          <span className="w-10" />
        </div>
        <div className="mt-2"><CheckoutProgress step={1} nextStep /></div>
        <h1 className="mt-8 text-center text-lg font-medium uppercase tracking-[0.25em]">Panier</h1>
        {cart.length === 0 ? (
          <div className="mt-8">
            <div className="grid gap-6 lg:grid-cols-[1fr_463px]">
              <div className="flex flex-col items-center bg-[#fffcf7] px-6 py-16 text-center">
                <svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden="true"><path d="M5 8h14l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H8a1.8 1.8 0 0 1-1.8-1.6L5 8Z" /><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10" /></svg>
                <h1 className="mt-5 text-lg">Votre panier est vide</h1>
                <button aria-label="Continue shopping from empty cart" className="mt-6 bg-black px-10 py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => go({ t: "home" })}>Continuez vos achats</button>
              </div>
              {rightCol}
            </div>
            {cartFooter}
          </div>
        ) : (
          <div>
            <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_463px]">
              <div>
                <h3 className="font-mono-d text-center text-xs font-medium uppercase tracking-normal">Vous avez {count} objet{count === 1 ? "" : "s"} dans votre panier.</h3>
                {cart.map((i) => {
                  const delay = delayFor(i);
                  const delayText = delay ? (delay.endsWith(".") ? delay : `${delay}.`) : "";
                  return (
                    <div key={i.key} className="mt-5 flex gap-4 border-b border-black/10 pb-5">
                      <div className="w-24 shrink-0 sm:w-[172px]">
                        <button aria-label={`Open ${i.name}`} className="block w-full overflow-hidden" onClick={() => go({ t: "product", id: i.productId })}><img src={cartImageFor(products, i.productId, i.name, i.price)} alt={i.name} className="w-full object-cover" /></button>
                        <div className="mt-2 flex items-center justify-center gap-2">
                          <button aria-label={`Decrease quantity of ${i.name}`} disabled={i.qty <= 1} className="h-7 w-7 border border-black/30 disabled:cursor-not-allowed disabled:opacity-30" onClick={() => setCart(cart.map((x) => x.key === i.key ? { ...x, qty: Math.max(1, x.qty - 1) } : x))}>−</button>
                          <span aria-label={`Quantity of ${i.name}`}>{i.qty}</span>
                          <button aria-label={`Increase quantity of ${i.name}`} disabled={i.qty >= 9} className="h-7 w-7 border border-black/30 disabled:cursor-not-allowed disabled:opacity-30" onClick={() => setCart(cart.map((x) => x.key === i.key ? { ...x, qty: Math.min(9, x.qty + 1) } : x))}>+</button>
                        </div>
                        <p className="mt-1 text-center text-[11px] text-neutral-500">{i.qty} objets</p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <button aria-label={`Open ${i.name}`} className="text-left text-sm underline-offset-4 hover:underline" onClick={() => go({ t: "product", id: i.productId })}>{i.name}</button>
                        {i.color ? <p className="mt-1 text-xs text-neutral-600">Couleur : {i.color}</p> : null}
                        {i.size ? <p className="text-xs text-neutral-600">Taille : {i.size}</p> : null}
                        {i.refCode ? <p className="text-xs text-neutral-600">Réf: {i.refCode}{i.size}</p> : null}
                        {delayText ? <p className="mt-2 flex items-start gap-1.5 text-xs text-neutral-600"><span aria-hidden="true">ⓘ</span><span>{delayText}</span></p> : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <button aria-label={`Retirer ${i.name} du panier`} className="text-xs underline" onClick={() => setCart(cart.filter((x) => x.key !== i.key))}>Retirer</button>
                        <p className="mt-4 text-[11px] uppercase tracking-[0.2em] text-neutral-500">Prix</p>
                        <p className="text-sm">{fmt2(i.price * i.qty)}</p>
                      </div>
                    </div>
                  );
                })}
                <div className="mt-6 space-y-3 border-t border-black/10 pt-5 text-sm">
                  <div className="flex justify-between"><span>Sous-total</span><span>{fmt2(total)}</span></div>
                  {offerDiscount > 0 && <div className="flex justify-between font-semibold text-[#b3261e]"><span>{offerNow?.title.trim() || "Offre spéciale"}{offerNow?.code.trim() ? ` (${offerNow.code.trim().toUpperCase()})` : ""}</span><span>-{fmt2(offerDiscount)}</span></div>}
                  <div className="flex justify-between"><span>Livraison</span><span>{offerFreeShip ? <span className="font-semibold text-[#b3261e]">Offerte</span> : "-"}</span></div>
                  {!offerFreeShip && <p className="-mt-1 text-xs text-neutral-500">Les frais de port seront calculés au moment du paiement</p>}
                  <div className="flex justify-between border-t border-black/10 pt-3 text-sm font-semibold uppercase tracking-[0.15em]"><span>Total</span><span>{fmt2(cartGrandTotal)}</span></div>
                </div>
                {offerNow && offerNow.code.trim() && (
                  <div className="mt-6 border border-black/10 px-4 py-4">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em]">Code promotionnel</p>
                    {offerCodeSatisfied(offerNow) ? (
                      <p className="mt-3 flex items-center justify-between text-sm"><span className="font-semibold text-[#b3261e]">{offerNow.code.trim().toUpperCase()} appliqué</span><button aria-label="Retirer le code promotionnel" className="text-xs underline" onClick={() => { try { localStorage.removeItem("hlx-offer-code"); } catch { /* ignore */ } setCodeMsg(""); setCodeTick((t) => t + 1); }}>Retirer</button></p>
                    ) : (
                      <div className="mt-3 flex gap-2">
                        <input aria-label="Code promotionnel" className="min-w-0 flex-1 border border-black/25 bg-white px-3 py-2.5 text-sm uppercase outline-none" placeholder="Votre code" value={codeInput} onChange={(e) => setCodeInput(e.target.value)} />
                        <button aria-label="Appliquer le code promotionnel" className="shrink-0 bg-black px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white" onClick={() => { if (codeInput.trim().toUpperCase() === offerNow.code.trim().toUpperCase()) { try { localStorage.setItem("hlx-offer-code", codeInput.trim().toUpperCase()); } catch { /* ignore */ } setCodeMsg(""); setCodeTick((t) => t + 1); } else setCodeMsg("Ce code n'est pas valide."); }}>Appliquer</button>
                      </div>
                    )}
                    {codeMsg && <p className="mt-2 text-xs text-[#b3261e]" role="status">{codeMsg}</p>}
                  </div>
                )}
                <div className="mt-6 border border-black/10">
                  <label className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.22em]">
                    Offrir un cadeau
                    <input type="checkbox" aria-label="Offrir un cadeau" checked={giftOpen} onChange={(e) => setGiftOpen(e.target.checked)} className="h-4 w-4 shrink-0 accent-black" />
                  </label>
                  {giftOpen && (
                    <div className="border-t border-black/10 px-4 py-4">
                      <p className="text-[11px] font-semibold uppercase tracking-[0.22em]">Vous pouvez définir un message personnel</p>
                      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
                        <input type="radio" name="giftcard" aria-label="Carte vierge" checked={giftCard === "blank"} onChange={() => setGiftCard("blank")} className="h-4 w-4 accent-black" /> Carte vierge
                      </label>
                      <label className="mt-2 flex cursor-pointer items-center gap-2 text-sm">
                        <input type="radio" name="giftcard" aria-label="Message personnel" checked={giftCard === "personal"} onChange={() => setGiftCard("personal")} className="h-4 w-4 accent-black" /> Message personnel
                      </label>
                      {giftCard === "personal" && (
                        <textarea aria-label="Votre message cadeau personnel" className="mt-3 w-full border border-black/25 bg-white px-3 py-2.5 text-sm outline-none" rows={3} placeholder="Écrivez votre message" value={giftMsg} onChange={(e) => setGiftMsg(e.target.value)} />
                      )}
                      <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.22em]">Vous pouvez masquer le prix sur la facture</p>
                      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
                        <input type="checkbox" aria-label="Masquer le prix sur la facture" checked={hidePrice} onChange={(e) => setHidePrice(e.target.checked)} className="h-4 w-4 accent-black" /> Masquer le prix sur la facture
                      </label>
                    </div>
                  )}
                </div>
                <div className="mt-6 flex gap-3">
                  <button aria-label="Commander depuis le panier" className="font-mono-d flex h-12 flex-1 items-center justify-center bg-black text-xs font-medium uppercase tracking-normal text-white" onClick={() => go({ t: "checkout" })}>Commander</button>
                  <button aria-label="Payer avec Apple Pay depuis le panier" className="flex h-12 flex-1 items-center justify-center gap-1.5 border border-black bg-white text-sm font-semibold" onClick={() => go({ t: "checkout" })}><svg width="15" height="15" viewBox="0 0 384 512" fill="currentColor" aria-hidden="true"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" /></svg><span className="text-sm font-semibold">PAYER AVEC APPLE PAY</span></button>
                </div>
              </div>
              <aside className="h-fit lg:sticky lg:bottom-0">{rightCol}</aside>
            </div>
            {cartFooter}
          </div>
        )}
      </div>
    </div>
  );
}

function SocialCircles() {
  const cls = "flex h-6 w-6 items-center justify-center rounded-full bg-black text-white lg:h-4 lg:w-4";
  return (
    <div className="flex gap-4">
      <a aria-label="Hermès on Facebook" href="https://www.facebook.com/Hermes" target="_blank" rel="noreferrer" className={cls}>
        <svg className="h-4 w-4 lg:h-3 lg:w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M14.2 21v-7.2h2.4l.4-2.8h-2.8V9.2c0-.8.2-1.4 1.4-1.4h1.5V5.3c-.3 0-1.2-.1-2.2-.1-2.2 0-3.7 1.3-3.7 3.8v2H8.8v2.8h2.4V21h3Z" /></svg>
      </a>
      <a aria-label="Hermès on Instagram" href="https://www.instagram.com/hermes" target="_blank" rel="noreferrer" className={cls}>
        <svg className="h-4 w-4 lg:h-3 lg:w-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="4.5" /><circle cx="12" cy="12" r="3.8" /><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor" stroke="none" /></svg>
      </a>
      <a aria-label="Hermès on YouTube" href="https://www.youtube.com/@HermesParis" target="_blank" rel="noreferrer" className={cls}>
        <svg className="h-4 w-4 lg:h-3 lg:w-3" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.6 7.2a2.5 2.5 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.8 1.8c1.6.4 7.8.4 7.8.4s6.2 0 7.8-.4a2.5 2.5 0 0 0 1.8-1.8A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8ZM10 15.2V8.8L15.5 12 10 15.2Z" /></svg>
      </a>
    </div>
  );
}

// Floating chat bubble — bottom-right on every page except admin,
// as on hermes.com: a 48px white circle
// with the speech-bubble glyph, bottom-5 right-5, accessible name "Open a
function Footer({ settings, go }: { settings: Settings; go: (v: View, opts?: { restore?: boolean }) => void }) {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState("");
  const [ship, setShip] = useState(settings.shipTo);
  const [shipOpen, setShipOpen] = useState(false);
  const shipCountries = (settings.shipToCountries || "FRANCE").split(",").map((c) => c.trim()).filter(Boolean);
  const [openCol, setOpenCol] = useState<string | null>(null);
  const [subOpen, setSubOpen] = useState(false);
  const [svcIdx, setSvcIdx] = useState(0);
  const sub = useMutation({ mutationFn: () => api.subscribeNewsletter({ email }), onSuccess: () => { setDone(settings.newsletterSuccess || "Merci — vous êtes inscrit(e) à la newsletter."); setEmail(""); } });
  useEffect(() => { setShip(settings.shipTo); }, [settings.shipTo]);
  const serviceIcons: Record<string, React.ReactNode> = {
    "LIVRAISON STANDARD": <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2.5 6h12v10h-12zM14.5 9.5h3.6l3 3.4v3.1h-6.6" /><circle cx="6.5" cy="17.8" r="1.9" /><circle cx="17.3" cy="17.8" r="1.9" /></svg>,
    "RETOURS": <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M8.5 5.5 4 10l4.5 4.5M4 10h10a6 6 0 0 1 0 12h-3" /></svg>,
    "SERVICE CLIENT": <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M5 3.5h4l1.5 4.5L8 10a13 13 0 0 0 6 6l2-2.5 4.5 1.5v4a2 2 0 0 1-2.2 2A18.5 18.5 0 0 1 3 5.7a2 2 0 0 1 2-2.2Z" /></svg>,
    "PAIEMENT SÉCURISÉ": <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><rect x="2.5" y="6" width="15" height="11" rx="1.5" /><path d="M2.5 9.8h15" /><path d="M17.2 13.2v-1.4a1.5 1.5 0 0 1 3 0v1.4" /><rect x="15.8" y="13.2" width="5.7" height="5" rx="0.8" fill="currentColor" stroke="none" /></svg>,
  };
  const services: { title: string; body: React.ReactNode; page: string }[] = [
    { title: "LIVRAISON STANDARD", page: "shipping", body: <>{settings.serviceDeliveryBody || "Livraison standard gratuite. Hermès offre plusieurs modes de livraison rapides et sécurisés."}</> },
    { title: "RETOURS", page: "returns", body: settings.serviceReturnsBody ? <>{settings.serviceReturnsBody}</> : <>Retours gratuits sous 30 jours. Consultez les conditions et la procédure dans notre <button aria-label="FAQ retours" className="underline underline-offset-2" onClick={(e) => { e.stopPropagation(); go({ t: "page", page: "returns" }); }}>FAQ retours</button>.</> },
    // Footer SERVICE CLIENT card: the original's footer strip reads
    // "Lundi au Samedi" with links "Trouver un magasin | Nous contacter" —
    // no phone number, no clock hours (live-read 2026-11-23, category +
    // FAQ pages). The phone + hours belong to the cart / contact pages.
    { title: "SERVICE CLIENT", page: "contact", body: <>Lundi au Samedi<br /><button aria-label="Trouver un magasin" className="underline underline-offset-2" onClick={(e) => { e.stopPropagation(); go({ t: "page", page: "stores" }); }}>Trouver un magasin</button> | <button aria-label="Nous contacter" className="underline underline-offset-2" onClick={(e) => { e.stopPropagation(); go({ t: "page", page: "contact" }); }}>Nous contacter</button></> },
    { title: "PAIEMENT SÉCURISÉ", page: "payment", body: <>{settings.servicePaymentBody || "Toutes les transactions effectuées sur Hermes.com sont sécurisées."}</> },
  ];
  const newsletterForm = (boxed: boolean) => done ? <p className="mt-3 text-sm font-medium" role="status">{done}</p> : boxed ? (
    <>
      <input aria-label="Adresse e-mail de la newsletter" type="email" maxLength={254} className="mt-3 w-full border border-black/30 px-3 py-2.5 text-sm" placeholder="Votre adresse e-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button aria-label="S'inscrire à la newsletter" className="mt-2 w-full border border-black py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em]" onClick={() => { if (isValidEmail(email)) sub.mutate(); }}>S'inscrire<span className="sr-only"> à la newsletter</span></button>
    </>
  ) : (
    <>
      <button aria-label="S'inscrire à la newsletter" className="font-mono-d mt-2 text-xs font-medium uppercase tracking-normal underline underline-offset-8" onClick={() => setSubOpen(!subOpen)}>S'inscrire<span className="sr-only"> à la newsletter</span></button>
      {subOpen && (
        <div className="mt-3">
          <input aria-label="Adresse e-mail de la newsletter" type="email" maxLength={254} className="w-full border border-black/30 px-3 py-2.5 text-sm" placeholder="Votre adresse e-mail" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button aria-label="Confirmer l'inscription à la newsletter" className="mt-2 w-full border border-black py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em]" onClick={() => { if (isValidEmail(email)) sub.mutate(); }}>S'inscrire<span className="sr-only"> à la newsletter</span></button>
        </div>
      )}
    </>
  );
  const svc = services[svcIdx] ?? services[0]!;
  return (
    <>
    <footer>
      {/* BOARD f) SERVICE STRIP — #fcf7f1 (very pale warm cream, sampled on
          hermes.com), thin rule ABOVE and BELOW it. Mobile: ONE service at
          a time, centred, with < > arrows on the sides — exactly as on the
          real site. Desktop: all four at once in four columns, thin line
          icons, no arrows, no carousel. */}
      <div style={{ background: "#fcf7f1" }}>
      <div className="relative px-12 py-4 text-center lg:hidden">
        <button aria-label="Previous image" className="absolute left-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-neutral-700" onClick={() => setSvcIdx((svcIdx + services.length - 1) % services.length)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg></button>
        <div key={svc.title}>
          <span className="flex justify-center">{serviceIcons[svc.title]}</span>
          <p className="font-mono-d mt-1 text-xs font-light uppercase tracking-normal sm:mt-4">{svc.title}</p>
          <p className="mx-auto mt-1 max-w-xs text-[11px] leading-[18px] text-black">{svc.body}</p>
        </div>
        <button aria-label="Next image" className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center text-neutral-700" onClick={() => setSvcIdx((svcIdx + 1) % services.length)}><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg></button>
      </div>
      <div className="hidden w-full gap-10 px-6 py-8 text-center lg:grid lg:grid-cols-4">
        {services.map((s) => (
          <div key={s.title}>
            <span className="flex justify-center">{serviceIcons[s.title]}</span>
            <p className="font-mono-d mt-1 text-xs font-light uppercase tracking-normal sm:mt-4">{s.title}</p>
            <p className="mx-auto mt-2 max-w-xs text-[11px] leading-[18px] text-black">{s.body}</p>
          </div>
        ))}
      </div>
      </div>
      {/* BOARD g) FOOTER — #f6f1eb (light warm greige, sampled on
          hermes.com; pale, never brown). Mobile — accordion rows in the
          order SERVICES / ORDERS / LA MAISON HERMÈS / LEGAL, LEGAL open by
          default, its links flowing in small text with | separators, then
          NEWSLETTER, FOLLOW US, SHIP TO and the copyright row. */}
      <div className="lg:hidden" style={{ background: "#f6f1eb" }}>
        <div className="px-4 py-2">
          {FOOTER_COLS.map((c) => {
            const open = openCol === c.title;
            const isServices = c.title === "SERVICES";
            const cols = isServices ? [...FOOTER_COLS[0]!.links] : c.links;
            return (
              <div key={c.title} className="border-b border-[#f6f1eb] last:border-b-0">
                <button aria-label={`Footer section ${c.title}`} aria-expanded={open} className="font-mono-d flex w-full items-center justify-between py-4 text-left text-xs font-light uppercase tracking-normal" onClick={() => setOpenCol(open ? null : c.title)}>
                  {c.title}<span aria-hidden="true" className="text-base">{open ? "−" : "+"}</span>
                </button>
                {open && (
                  <div className="pb-4 leading-7">
                    {cols.map(([l, pg], i) => (
                      <span key={l}>{i > 0 && <span aria-hidden="true" className="mx-2 text-neutral-400">|</span>}<button aria-label={`Footer ${l}`} className="py-1 text-left text-[11px] leading-[18px] text-black" onClick={() => go({ t: "page", page: pg })}>{l}</button></span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="border-t border-[#f6f1eb] px-4 py-6">
          <p className="font-mono-d text-xs font-light uppercase tracking-normal">Newsletter</p>
          <p className="mt-4 text-[11px] leading-[18px] text-black">{settings.newsletterText || "Recevez notre newsletter et découvrez nos histoires, nos collections et nos surprises."}</p>
          {newsletterForm(false)}
          <p className="font-mono-d mt-8 text-xs font-light uppercase tracking-normal">Suivez-nous</p>
          <div className="mt-3"><SocialCircles /></div>
          <div className="relative mt-7 border-t border-[#f6f1eb] pt-5">
            <button aria-label="Modifier votre emplacement" aria-expanded={shipOpen} className="flex items-center gap-2 text-xs text-neutral-700 uppercase tracking-wider" onClick={() => setShipOpen(!shipOpen)}>
              <span>VOTRE EMPLACEMENT: <span className="font-medium underline underline-offset-4">{ship}</span></span>
              {/* hermes.com shows only "VOTRE EMPLACEMENT: FRANCE" — "Modifier
                  votre emplacement" is the button's hidden label, not visible text. */}
              <span className="sr-only">Modifier votre emplacement</span>
            </button>
            {shipOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-2 w-72 max-w-[85vw] border border-[#f6f1eb] bg-[#fffcf7] py-2" role="listbox" aria-label="Choose your location">
                {shipCountries.map((c) => (
                  <button key={c} role="option" aria-selected={ship === c} className={`block w-full px-4 py-2 text-left text-xs uppercase tracking-wider ${ship === c ? "font-semibold underline underline-offset-4" : "hover:underline"}`} onClick={() => { setShip(c); setShipOpen(false); }}>{c}</button>
                ))}
              </div>
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-neutral-600">
            <p>{settings.copyrightText || "© Hermès 2026. Tous droits réservés"}</p>
          </div>
        </div>
      </div>
      {/* Desktop — five open columns on #f6f1eb, as verified on hermes.com */}
      <div className="hidden lg:block" style={{ background: "#f6f1eb" }}>
        <div className="grid max-w-[1585px] gap-12 px-6 py-16 lg:grid-cols-5">
          {FOOTER_COLS.map((c) => (
            <div key={c.title}>
              <p className="font-mono-d pb-2.5 text-xs font-light uppercase tracking-normal">{c.title}</p>
              {c.links.map(([l, pg]) => <button key={l} aria-label={`Footer ${l}`} className="block py-1 text-left text-[11px] leading-[18px] text-black hover:text-[#696969] hover:underline" onClick={() => { if (pg.startsWith("faq:")) go({ t: "faq", topic: pg.slice(4) }); else go({ t: "page", page: pg }); }}>{l}</button>)}
            </div>
          ))}
          <div>
            <p className="font-mono-d text-xs font-light uppercase tracking-normal">Newsletter</p>
            <p className="mt-4 text-[11px] leading-[18px] text-black">{settings.newsletterText || "Recevez notre newsletter et découvrez nos histoires, nos collections et nos surprises."}</p>
            {newsletterForm(false)}
            <p className="font-mono-d mt-8 text-xs font-light uppercase tracking-normal">Suivez-nous</p>
            <div className="mt-3"><SocialCircles /></div>
          </div>
        </div>
      </div>
      <div className="hidden border-t border-[#e2d8ce] lg:block" style={{ background: "#f6f1eb" }}>
        <div className="flex max-w-[1585px] flex-wrap items-center justify-between gap-3 px-6 py-4 text-xs text-neutral-600">
          <div className="relative">
            <button aria-label="Modifier votre emplacement" aria-expanded={shipOpen} className="flex items-center gap-2 uppercase tracking-wider" onClick={() => setShipOpen(!shipOpen)}>
              <span>VOTRE EMPLACEMENT: <span className="font-medium underline underline-offset-4">{ship}</span></span>
              {/* hermes.com shows only "VOTRE EMPLACEMENT: FRANCE" — "Modifier
                  votre emplacement" is the button's hidden label, not visible text. */}
              <span className="sr-only">Modifier votre emplacement</span>
            </button>
            {shipOpen && (
              <div className="absolute bottom-full left-0 z-50 mb-2 w-72 border border-[#f6f1eb] bg-[#fffcf7] py-2" role="listbox" aria-label="Choose your location">
                {shipCountries.map((c) => (
                  <button key={c} role="option" aria-selected={ship === c} className={`block w-full px-4 py-2 text-left text-xs uppercase tracking-wider ${ship === c ? "font-semibold underline underline-offset-4" : "hover:underline"}`} onClick={() => { setShip(c); setShipOpen(false); }}>{c}</button>
                ))}
              </div>
            )}
          </div>
          <p>{settings.copyrightText || "© Hermès 2026. Tous droits réservés"}</p>
        </div>
      </div>
      {/* BOARD h) BELOW THE FOOTER — the lockup band: a large plain area in
          #fcf7f1 (the same pale cream as the service strip, sampled on
          hermes.com — NOT pure white) with the black HERMÈS PARIS lockup
          centred in it. Nothing follows it; this is the page bottom. */}
      <div className="flex justify-center py-[120px]" style={{ background: "#fcf7f1" }}>
        <HermesLogo settings={settings} variant="full" />
      </div>
    </footer>
    </>
  );
}

function AccountView({ user, setUser, go, mode }: { user: { name: string; email: string; expiresAt?: number } | null; setUser: (u: { name: string; email: string; expiresAt?: number } | null) => void; go: (v: View, opts?: { restore?: boolean }) => void; mode?: "login" | "signup" }) {
  // Which form shows first: "signup" when opened from the header "Sign up"
  // option, "login" otherwise. The visitor can switch inside the page.
  const [authMode, setAuthMode] = useState<"login" | "signup">(mode ?? "login");
  // Sign-in form. After a fresh sign-up the visitor lands here (not signed
  // in yet) with their new email prefilled — see "hlx-just-registered".
  const [liEmail, setLiEmail] = useState(() => load<{ email?: string }>("hlx-just-registered", {}).email ?? ""); const [liPw, setLiPw] = useState(""); const [liMsg, setLiMsg] = useState(() => load("hlx-just-registered", null) ? "Votre compte a été créé. Veuillez vous connecter." : ""); const [emailStep, setEmailStep] = useState(true);
  const [forgotMsg, setForgotMsg] = useState("");
  // Create-account form (Hermes create-account page layout).
  const [suTitle, setSuTitle] = useState(""); const [suFirst, setSuFirst] = useState(""); const [suLast, setSuLast] = useState("");
  const [suEmail, setSuEmail] = useState(""); const [suCode, setSuCode] = useState(""); const [suShowCode, setSuShowCode] = useState(false);
  const [suPw, setSuPw] = useState(""); const [suShowPw, setSuShowPw] = useState(false); const [suArea, setSuArea] = useState("FR +33"); const [suPhone, setSuPhone] = useState(""); const [suDob, setSuDob] = useState(""); const [suMarketing, setSuMarketing] = useState(false);
  const [suMsg, setSuMsg] = useState(""); const [sentCode, setSentCode] = useState(""); const [sentCodeAt, setSentCodeAt] = useState(0); const [codeTries, setCodeTries] = useState(0); const [codeWait, setCodeWait] = useState(0);
  const login = useMutation({ mutationFn: async () => {
    const th = loginThrottleStatus();
    if (th.locked) return { ok: false, message: `Too many sign-in attempts. Please try again in ${th.waitSec} seconds.`, name: "", isAdmin: false, token: "" };
    // Admin Gmail sign-in: the admin panel link was removed from this page
    // (user request 2026-11-13) — instead, signing in here with the admin
    // Gmail + admin password opens the Admin Panel directly.
    // probe: true — this admin test must not count toward the sign-in
    // throttle; one wrong customer password would otherwise cost two
    // strikes (admin probe + user login).
    const admin = await api.adminData({ email: liEmail, password: liPw, probe: true });
    if (admin.ok) {
      const s = adminCreateSession({ email: liEmail, password: liPw });
      return { ok: true, message: "Connecté.", name: "Admin", isAdmin: true, token: s.token };
    }
    // First run (SECURITY 2026-11-18): no admin password exists yet, so
    // the owner reaches the setup form by signing in with the admin email
    // — the Admin Panel then shows the first-run setup instead of the
    // sign-in form. Without this the setup form would be unreachable.
    if (adminSetupNeeded(liEmail)) {
      return { ok: true, message: "Définissez votre mot de passe administrateur pour continuer.", name: "Admin", isAdmin: true, token: "" };
    }
    const u = await api.loginUser({ email: liEmail, password: liPw });
    return { ...u, isAdmin: false, token: "" };
  }, onSuccess: (r) => { setLiMsg(r.message); if (r.ok) { if (r.isAdmin) { if (r.token) save("hlx-admin-auth", { email: liEmail, token: r.token }); go({ t: "admin" }); } else { setUser({ name: r.name, email: liEmail, expiresAt: Date.now() + 24 * 3600 * 1000 }); go({ t: "home" }); } } } });
  const reg = useMutation({ mutationFn: () => api.registerUser({ name: `${suFirst} ${suLast}`.trim(), email: suEmail, password: suPw }), onSuccess: (r) => { setSuMsg(r.message); if (r.ok) { const digits = suPhone.replace(/\D/g, ""); const areaDigits = suArea.match(/\+\d+/)?.[0] ?? "+33"; const monthNames = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"]; const dobParts = suDob.split("-"); const dobDisplay = dobParts.length === 3 ? `${Number(dobParts[2])} ${monthNames[Number(dobParts[1]) - 1] ?? ""} ${dobParts[0]}` : ""; const profiles = load<Record<string, { title: string; phone: string; dob: string }>>("hlx-profiles", {}); profiles[suEmail.trim().toLowerCase()] = { title: suTitle, phone: `${areaDigits} ${digits}`, dob: dobDisplay }; save("hlx-profiles", profiles); save("hlx-just-registered", { email: suEmail }); // Switch the form DIRECTLY (2026-11-17 fix, second attempt): the
      // go() below does NOT reliably change anything — when the visitor
      // reached this page by signing out, view.mode is ALREADY "login",
      // so the mode does not change, the mode effect never re-runs and
      // the signup form stays visible (proven live twice, reproduced in
      // jsdom by starting signed-out). The direct state change is what
      // actually shows the login form; go() only keeps the URL/history
      // consistent. The flag is still saved for the remount path.
      setLiEmail(suEmail); setLiMsg("Votre compte a été créé. Veuillez vous connecter."); setAuthMode("login"); go({ t: "account", mode: "login" }); } } });
  const ordersQ = useQuery({ queryKey: ["myorders", user?.email], queryFn: () => api.myOrders({ email: user?.email ?? "" }), enabled: !!user });
  // Signed-in account tabs (§D addendum): exactly five, in this order.
  const [acctTab, setAcctTab] = useState<"orders" | "profile" | "addresses" | "payments" | "reservations">("orders");
  const [acctNote, setAcctNote] = useState("");
  // Countdown for the SEND CODE button. This hook MUST live here, before the
  // `if (user)` early return below — a hook after that return breaks the
  // Rules of Hooks and blanks the whole page whenever the user signs in,
  // signs up or signs out (found 2026-11-13).
  useEffect(() => {
    if (codeWait <= 0) return;
    const t = window.setTimeout(() => setCodeWait((v) => v - 1), 1000);
    return () => window.clearTimeout(t);
  }, [codeWait]);
  // Follow the view's mode (2026-11-17 fix): the account page is usually
  // opened WITHOUT a mode (view.mode undefined) and the visitor switches
  // to the signup form inside the page, so after sign-up the redirect
  // go({t:"account", mode:"login"}) does NOT remount this component
  // (the key `view.mode ?? "login"` stays "login") — without this
  // effect the signup form would stay visible and the new email would
  // never be prefilled. Switching mode here also applies the
  // just-registered flag (prefill + message) when it is present.
  useEffect(() => {
    setAuthMode(mode ?? "login");
    const jr = load<{ email?: string } | null>("hlx-just-registered", null);
    if (jr) { if (jr.email) setLiEmail(jr.email); setLiMsg("Votre compte a été créé. Veuillez vous connecter."); save("hlx-just-registered", null); }
  }, [mode]);
  if (user) {
    // Phone / date of birth entered at sign-up (saved locally on
    // registration — the clone's account record holds name + email only).
    // Profiles are keyed by email (SECURITY 2026-11-18): the old single
    // "hlx-profile" record was overwritten by every new sign-up in the
    // same browser. The legacy key is still read as a fallback.
    const savedProfile = load<Record<string, { title?: string; phone?: string; dob?: string }>>("hlx-profiles", {})[user?.email.trim().toLowerCase() ?? ""] ?? load<{ title?: string; phone?: string; dob?: string }>("hlx-profile", {});
    const savedAddresses = [...new Set((ordersQ.data?.orders ?? []).map((o) => o.address).filter(Boolean))];
    const tabs: { key: typeof acctTab; label: string }[] = [
      { key: "orders", label: "Historique des commandes" },
      { key: "profile", label: "Informations du profil" },
      { key: "addresses", label: "Carnet d’adresses" },
      { key: "payments", label: "Paiements" },
      { key: "reservations", label: "E-réservations" },
    ];
    return (
      <div className="mx-auto max-w-5xl px-4 py-12">
        <h1 className="font-mono-d text-xs font-medium uppercase tracking-normal">Compte</h1>
        <div className="mt-8 grid gap-10 lg:grid-cols-[220px_1fr]">
          <nav aria-label="Account">
            <ul className="space-y-1">
              {tabs.map((t) => (
                <li key={t.key}>
                  <button aria-label={`Account ${t.label}`} aria-current={acctTab === t.key || undefined} className={`w-full px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.22em] ${acctTab === t.key ? "bg-black text-white" : "hover:bg-black/5"}`} onClick={() => { setAcctTab(t.key); setAcctNote(""); }}>{t.label}</button>
                </li>
              ))}
            </ul>
            <button aria-label="Se déconnecter" className="mt-6 border border-black px-8 py-3 text-[11px] uppercase tracking-[0.25em]" onClick={() => { setUser(null); save("hlx-user", null); setAuthMode("login"); setEmailStep(true); setLiPw(""); setLiMsg(""); go({ t: "account", mode: "login" }); }}>Se déconnecter</button>
          </nav>
          <div>
            {acctTab === "orders" && (
              <>
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">Historique des commandes</h2>
                {(ordersQ.data?.orders.length ?? 0) === 0 ? (
                  <>
                    <p className="mt-4 text-sm text-neutral-700">Rien ne vous a encore fait craquer ?</p>
                    <button aria-label="Continue shopping from account" className="mt-6 bg-black px-8 py-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => go({ t: "home" })}>Continuez vos achats</button>
                  </>
                ) : (
                  ordersQ.data?.orders.map((o) => {
                    let items: { name: string; qty: number; price: number }[] = [];
                    try { items = JSON.parse(o.items) as typeof items; } catch { items = []; }
                    return (
                      <div key={o.id} className="mt-3 border border-black/10 bg-[#fffcf7] p-4">
                        <p className="text-sm font-medium">Commande n°{o.id} — {fmt(o.total)} — <span className="uppercase tracking-wider">{o.status}</span></p>
                        <p className="text-xs text-neutral-500">{new Date(o.createdAt).toLocaleString("fr-FR")}</p>
                        {items.map((it, i) => <p key={i} className="mt-1 text-sm text-neutral-700">{it.qty} × {it.name} — {fmt(it.price * it.qty)}</p>)}
                      </div>
                    );
                  })
                )}
              </>
            )}
            {acctTab === "profile" && (
              <>
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">Informations du profil</h2>
                  <button aria-label="Modifier les informations du profil" className="flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] underline" onClick={() => setAcctNote("La modification du profil n’est pas disponible — veuillez contacter le service client pour mettre à jour vos informations.")}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3Z" /></svg>
                    Edit
                  </button>
                </div>
                <dl className="mt-6 space-y-4 text-sm">
                  <div><dt className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">Nom</dt><dd className="mt-1">{savedProfile.title ? `${savedProfile.title}. ${user.name}` : user.name}</dd></div>
                  <div><dt className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">E-mail</dt><dd className="mt-1">{user.email}</dd></div>
                  <div><dt className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">Numéro de téléphone</dt><dd className="mt-1">{savedProfile.phone || ""}</dd></div>
                  <div><dt className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">Date de naissance</dt><dd className="mt-1">{savedProfile.dob || ""}</dd></div>
                  <div><dt className="text-[11px] uppercase tracking-[0.2em] text-neutral-500">Mot de passe</dt><dd className="mt-1">*********</dd></div>
                </dl>
                <p className="mt-6 text-sm text-neutral-700">Vous n’êtes pas inscrit(e) à la newsletter Hermès.</p>
                {acctNote && <p className="mt-4 text-sm text-neutral-600" role="status">{acctNote}</p>}
              </>
            )}
            {acctTab === "addresses" && (
              <>
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">Carnet d’adresses</h2>
                {savedAddresses.length === 0 ? (
                  <p className="mt-4 text-sm text-neutral-700">Aucune adresse enregistrée pour le moment.</p>
                ) : (
                  savedAddresses.map((a, i) => <p key={i} className="mt-4 text-sm text-neutral-700">{a}</p>)
                )}
                <button aria-label="Ajouter une adresse" className="mt-6 bg-black px-8 py-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => setAcctNote("Ajoutez une adresse lors du paiement — votre adresse de livraison sera enregistrée ici.")}>Ajouter une adresse</button>
                {acctNote && <p className="mt-4 text-sm text-neutral-600" role="status">{acctNote}</p>}
              </>
            )}
            {acctTab === "payments" && (
              <>
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">Paiements</h2>
                <p className="mt-4 text-sm text-neutral-700">Vous n’avez enregistré aucune information de carte.</p>
              </>
            )}
            {acctTab === "reservations" && (
              <>
                <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">E-réservations</h2>
                <p className="mt-4 text-sm text-neutral-700">Vous n’avez aucune e-réservation sur votre compte.</p>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }
  // Password criteria for the create-account form (live-checked).
  const crit = {
    len: suPw.length >= 10,
    upper: /[A-Z]/.test(suPw),
    lower: /[a-z]/.test(suPw),
    digit: /[0-9]/.test(suPw),
    special: /[^A-Za-z0-9]/.test(suPw),
  };
  const critOk = crit.len && crit.upper && crit.lower && crit.digit && crit.special;
  // SEND CODE is a demo in this standalone build: there is no email service,
  // so the code is generated here and shown to the visitor to enter below.
  // SECURITY 2026-11-18: crypto-random (not Math.random), 10-minute expiry,
  // max 5 attempts — the code proves nothing (it is displayed on the page),
  // but it is no longer guessable or reusable forever.
  const sendCode = () => {
    if (!isValidEmail(suEmail)) { setSuMsg("Veuillez saisir une adresse e-mail valide."); return; }
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    setSentCode(String(100000 + (buf[0] % 900000)));
    setSentCodeAt(Date.now());
    setCodeTries(0);
    setCodeWait(60);
    setSuMsg("");
  };
  const submitSignup = () => {
    if (!isValidEmail(suEmail)) return setSuMsg("Veuillez saisir une adresse e-mail valide.");
    // Already registered? Tell the visitor right away instead of letting
    // them fill the whole form — they should sign in, not sign up again.
    const existingUsers = load<{ email?: string }[]>("hv-users", []);
    if (existingUsers.some((u) => (u.email ?? "").toLowerCase() === suEmail.trim().toLowerCase())) return setSuMsg("Un compte existe déjà avec cette adresse e-mail. Veuillez vous connecter.");
    if (!sentCode) return setSuMsg("Veuillez d’abord appuyer sur ENVOYER LE CODE — un code vous sera affiché à saisir.");
    if (Date.now() - sentCodeAt > 10 * 60 * 1000) return setSuMsg("Ce code a expiré. Veuillez appuyer de nouveau sur ENVOYER LE CODE pour en obtenir un nouveau.");
    if (codeTries >= 5) return setSuMsg("Trop de tentatives incorrectes. Veuillez appuyer de nouveau sur ENVOYER LE CODE pour obtenir un nouveau code.");
    if (suCode.trim() !== sentCode) { setCodeTries((v) => v + 1); return setSuMsg("Le code de vérification ne correspond pas au code affiché ci-dessus."); }
    if (!critOk) return setSuMsg("Veuillez choisir un mot de passe qui respecte tous les critères ci-dessous.");
    if (!suTitle) return setSuMsg("Veuillez choisir une civilité.");
    if (!suFirst.trim() || !suLast.trim()) return setSuMsg("Veuillez saisir votre prénom et votre nom.");
    const digits = suPhone.replace(/\D/g, "");
    if (!/^\d{8,}$/.test(digits)) return setSuMsg("Veuillez saisir un numéro de téléphone d’au moins 8 chiffres.");
    // Date of birth comes from the calendar picker (YYYY-MM-DD), so it is
    // always complete — month, day and year together. Age is checked by
    // calendar: the visitor is 18+ when their 18th birthday is today or earlier.
    const dobParts = suDob.split("-");
    const dobDate = dobParts.length === 3 ? new Date(Number(dobParts[0]), Number(dobParts[1]) - 1, Number(dobParts[2])) : null;
    const dobValid = !!dobDate && dobDate.getFullYear() === Number(dobParts[0]) && dobDate.getMonth() === Number(dobParts[1]) - 1 && dobDate.getDate() === Number(dobParts[2]);
    if (!dobValid) return setSuMsg("Veuillez saisir votre date de naissance complète.");
    const today = new Date(); const eighteenth = new Date(dobDate.getFullYear() + 18, dobDate.getMonth(), dobDate.getDate());
    if (eighteenth > today) return setSuMsg("Veuillez saisir une date de naissance valide pour confirmer que vous avez au moins 18 ans.");
    setSuMsg("");
    reg.mutate();
  };
  const underline = "mt-1 w-full border-0 border-b border-black/40 bg-transparent px-0 py-2.5 text-[15px] text-black outline-none focus:border-black";
  const lab = "block text-left text-[13px] text-neutral-500";
  const hint = "mt-1 block text-xs text-neutral-500";
  if (authMode === "login") {
    return (
      <div className="mx-4 my-10 max-w-md bg-[#fffcf7] px-6 py-10 sm:mx-auto sm:px-8">
        <h1 className="font-mono-d text-center text-xs font-medium uppercase tracking-normal">Votre compte</h1>
        <p className="mt-4 text-center text-sm leading-6 text-neutral-700">Veuillez ajouter votre e-mail ci-dessous pour accéder à votre compte ou créer un compte</p>
        <p className="mt-2 text-center text-sm leading-6 text-neutral-700">Merci d’indiquer l’adresse e-mail sur laquelle vous souhaitez recevoir votre confirmation de commande. Si vous avez déjà créé un compte, vous serez également invité à introduire votre mot de passe.</p>
        <div className="mt-6 space-y-4">
          <label className={lab}>E-mail *
            <input aria-label="Sign in email" type="email" className={underline} value={liEmail} disabled={!emailStep} onChange={(e) => setLiEmail(e.target.value)} />
            <span className={hint}>Format attendu: nomprenom@domaine.com</span>
          </label>
          {!emailStep && (
            <>
              <button aria-label="Utiliser une autre adresse e-mail" className="block text-xs uppercase tracking-[0.2em] underline" onClick={() => { setEmailStep(true); setLiPw(""); setLiMsg(""); }}>Utiliser une autre adresse e-mail</button>
              <label className={lab}>Mot de passe *
                <input aria-label="Sign in password" type="password" className={underline} value={liPw} onChange={(e) => setLiPw(e.target.value)} />
              </label>
            </>
          )}
        </div>
        {liMsg && <p className="mt-3 text-sm text-red-700" role="status">{liMsg}</p>}
        {emailStep ? (
          <button aria-label="Continue with email" className="font-mono-d mt-5 flex h-12 w-full items-center justify-center bg-black text-xs font-medium uppercase tracking-normal text-white" onClick={() => { if (!isValidEmail(liEmail)) { setLiMsg("Veuillez saisir une adresse e-mail valide."); return; } setLiMsg(""); setEmailStep(false); }}>Continuer</button>
        ) : (
          <button aria-label="Se connecter" className="font-mono-d mt-5 flex h-12 w-full items-center justify-center bg-black text-xs font-medium uppercase tracking-normal text-white" onClick={() => login.mutate()}>Se connecter</button>
        )}
        <button aria-label="Mot de passe oublié" className="mt-4 w-full text-center text-xs uppercase tracking-[0.2em] underline" onClick={() => setForgotMsg("Ce site autonome n’a pas de service e-mail, la réinitialisation du mot de passe n’est donc pas disponible — veuillez créer un nouveau compte ou contacter le service client.")}>Mot de passe oublié ?</button>
        {forgotMsg && <p className="mt-3 text-center text-xs leading-5 text-neutral-600" role="status">{forgotMsg}</p>}
        <p className="mt-6 text-center text-sm text-neutral-700">Nouveau ici ? <button aria-label="Aller à la création de compte" className="underline" onClick={() => { setAuthMode("signup"); setLiMsg(""); setEmailStep(true); setSuEmail(liEmail); }}>Créer un compte</button></p>
      </div>
    );
  }
  // Create account — laid out like hermes.com/us/en/account/create/:
  // intro + "* Informations requises", then two columns (Login information |
  // Personal information), then the create button.
  return (
    <div className="mx-4 my-10 max-w-4xl bg-[#fffcf7] px-6 py-10 sm:mx-auto sm:px-8">
      <h1 className="font-mono-d mb-6 text-center text-xs font-medium uppercase tracking-normal">Créer un compte</h1>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p className="max-w-2xl text-sm leading-6 text-neutral-700">En créant un compte, vous acceptez les <button aria-label="Conditions Générales d’Utilisation" className="underline" onClick={() => go({ t: "page", page: "terms" })}>Conditions Générales d’Utilisation</button> et que vos données seront traitées conformément à la <button aria-label="Politique de confidentialité" className="underline" onClick={() => go({ t: "page", page: "privacy" })}>Politique de confidentialité</button> d’Hermès.</p>
        <p className="shrink-0 text-xs text-neutral-500">* Informations requises</p>
      </div>
      <div className="mt-8 grid gap-10 md:grid-cols-2">
        <div>
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">Informations de connexion</h2>
          <label className={`${lab} mt-5`}>E-mail *
            <span className="mt-1 flex items-end gap-3">
              <input aria-label="Create account email" type="email" maxLength={254} className={`${underline} min-w-0 flex-1`} value={suEmail} onChange={(e) => setSuEmail(e.target.value)} />
              <button aria-label="Send verification code" type="button" disabled={codeWait > 0} className="shrink-0 bg-black px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-50" onClick={sendCode}>Envoyer le code</button>
            </span>
            {sentCode && <span className="mt-1 block text-xs text-neutral-500">{codeWait} SECONDES RESTANTES AVANT DE POUVOIR DEMANDER UN NOUVEAU CODE</span>}
            <span className={hint}>Format attendu: nomprenom@domaine.com</span>
          </label>
          {sentCode && <p className="mt-3 border border-black/15 bg-[#f6f1eb] px-3 py-2 text-xs leading-5 text-neutral-800" role="status">Votre code est <strong>{sentCode}</strong> ; saisissez-le dans le champ Code de vérification ci-dessous.</p>}
          <label className={`${lab} mt-5`}>Code de vérification *
            <input aria-label="Verification code" type={suShowCode ? "text" : "password"} inputMode="numeric" className={underline} value={suCode} onChange={(e) => setSuCode(e.target.value)} disabled={!sentCode} />
            <span className={hint}>Format attendu : 123456</span>
          </label>
          <button aria-label={suShowCode ? "Masquer le code de vérification" : "Afficher le code de vérification"} type="button" className="mt-1 block w-full text-right text-xs uppercase tracking-[0.15em] underline" onClick={() => setSuShowCode(!suShowCode)}>{suShowCode ? "Masquer" : "Afficher"}</button>
          <label className={`${lab} mt-5`}>Mot de passe *
            <input aria-label="Create account password" type={suShowPw ? "text" : "password"} className={underline} value={suPw} onChange={(e) => setSuPw(e.target.value)} />
          </label>
          <button aria-label={suShowPw ? "Masquer le mot de passe" : "Afficher le mot de passe"} type="button" className="mt-1 block w-full text-right text-xs uppercase tracking-[0.15em] underline" onClick={() => setSuShowPw(!suShowPw)}>{suShowPw ? "Masquer" : "Afficher"}</button>
          <div className="mt-3 bg-[#f6f1eb] px-4 py-3">
            <p className="text-xs leading-5 text-neutral-700">Pour votre sécurité, nous vous invitons à choisir un mot de passe respectant les critères suivants :</p>
            <ul className="mt-2 space-y-1 text-xs text-neutral-700">
              <li><span className={crit.len ? "font-bold text-green-700" : "text-neutral-400"}>{crit.len ? "✓" : "•"}</span> Au moins 10 caractères</li>
              <li><span className={crit.upper ? "font-bold text-green-700" : "text-neutral-400"}>{crit.upper ? "✓" : "•"}</span> Au moins 1 lettre majuscule</li>
              <li><span className={crit.lower ? "font-bold text-green-700" : "text-neutral-400"}>{crit.lower ? "✓" : "•"}</span> Au moins 1 lettre minuscule</li>
              <li><span className={crit.digit ? "font-bold text-green-700" : "text-neutral-400"}>{crit.digit ? "✓" : "•"}</span> Au moins 1 chiffre</li>
              <li><span className={crit.special ? "font-bold text-green-700" : "text-neutral-400"}>{crit.special ? "✓" : "•"}</span> Au moins 1 caractère spécial</li>
            </ul>
          </div>
        </div>
        <div>
          <h2 className="text-[13px] font-semibold uppercase tracking-[0.25em]">Informations personnelles</h2>
          <label className={`${lab} mt-5`}>Civilité *
            <select aria-label="Civilité" className={underline} value={suTitle} onChange={(e) => setSuTitle(e.target.value)}>
              <option value="">Sélectionner</option><option value="Mr">M.</option><option value="Mrs">Mme</option><option value="Miss">Mlle</option><option value="Ms">Mme</option><option value="Dr">Dr</option>
            </select>
          </label>
          <label className={`${lab} mt-5`}>Prénom *
            <input aria-label="Prénom" type="text" maxLength={100} className={underline} value={suFirst} onChange={(e) => setSuFirst(e.target.value)} />
          </label>
          <label className={`${lab} mt-5`}>Nom *
            <input aria-label="Nom" type="text" maxLength={100} className={underline} value={suLast} onChange={(e) => setSuLast(e.target.value)} />
          </label>
          <div className="mt-5 flex items-end gap-3">
            <label className={`${lab} w-32 shrink-0`}>Indicatif *
              <select aria-label="Indicatif" className={underline} value={suArea} onChange={(e) => setSuArea(e.target.value)}>
                <option value="FR +33">🇫🇷 FR +33</option>
              </select>
            </label>
            <label className={`${lab} min-w-0 flex-1`}>Numéro de téléphone *
              <input aria-label="Numéro de téléphone" type="tel" maxLength={20} className={underline} value={suPhone} onChange={(e) => setSuPhone(e.target.value)} />
              <span className={hint}>Format attendu : numéro de téléphone avec au moins 8 chiffres</span>
              
              
            </label>
          </div>
          <div className="mt-5">
            <label className={lab}>Date de naissance *
              <input aria-label="Date of birth" type="date" className={underline} value={suDob} onChange={(e) => setSuDob(e.target.value)} />
              <span className={hint}>Choisissez votre date de naissance dans le calendrier — vous devez avoir au moins 18 ans</span>
            </label>
          </div>
        </div>
      </div>
      <label className="mt-8 flex cursor-pointer items-start gap-2.5 text-sm leading-6 text-neutral-700">
        <input type="checkbox" aria-label="Recevoir des informations commerciales de Hermès" checked={suMarketing} onChange={(e) => setSuMarketing(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-black" />
        <span>J’accepte de recevoir des informations sur les offres, services, produits et événements d’Hermès Sellier et des autres sociétés du groupe Hermès par téléphone, e-mail, messagerie instantanée et courrier, conformément à la Politique de confidentialité. Je peux mettre à jour mes préférences de communication à tout moment via mon compte client et me désinscrire des e-mails commerciaux en cliquant sur le lien « Se désinscrire » situé en bas de chaque e-mail.</span>
      </label>
      {suMsg && <p className="mt-6 text-sm text-red-700" role="status">{suMsg}</p>}
      <button aria-label="Create an account" className="mt-8 w-full bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white sm:mx-auto sm:block sm:w-80" onClick={submitSignup}>Créer un compte</button>
      <p className="mt-6 text-center text-sm text-neutral-700">Vous avez déjà un compte ? <button aria-label="Aller à la connexion" className="underline" onClick={() => { setAuthMode("login"); setSuMsg(""); setEmailStep(true); }}>Se connecter</button></p>
    </div>
  );

}


const CO_HEAD = "font-mono-d text-xs font-medium uppercase tracking-normal";
// Orange Box heading on the original: Overpass Mono 16px/24px/300
// (cart shell CSS .orange-box-title), not the 12px/500 section head.
const CO_HEAD_LG = "font-mono-d text-base font-light uppercase tracking-normal";
// Legal footer links (cart / checkout / account footers): the original's
// France cart footer lists five links (live-read 2026-11-23):
// Conditions Générales de Vente, Conditions Générales d'Utilisation,
// Données personnelles, Mentions légales, Plan du site.
// Admin-editable via settings.legalLinksJson.
const DEFAULT_LEGAL_LINKS: [string, string][] = [["Conditions Générales de Vente", "terms"], ["Conditions Générales d'Utilisation", "cgu"], ["Données personnelles", "privacy"], ["Mentions légales", "legal"], ["Plan du site", "sitemap"], ["Caractéristiques environnementales", "env"], ["Vos droits au titre de la garantie légale", "guarantee"]];
function parseLegalLinks(s: Settings): [string, string][] {
  try { const v = JSON.parse(s.legalLinksJson || "") as unknown; if (Array.isArray(v) && v.length) return v as [string, string][]; } catch { /* fall through */ }
  return DEFAULT_LEGAL_LINKS;
}

function CheckoutProgress({ step, nextStep }: { step: 1 | 2 | 3; nextStep?: boolean }) {
  const labels = ["Panier", "Livraison & Paiement", "Confirmation"];
  return (
    <div className="px-2 pb-[15px] pt-6 lg:pb-6 lg:pt-8" aria-label="Checkout progress">
      <div className="relative mx-6">
        <span className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[#919191]" aria-hidden="true" />
        <span className="absolute left-0 top-1/2 h-[2px] -translate-y-1/2 bg-black" style={{ width: step === 1 ? "0%" : step === 2 ? "50%" : "100%" }} aria-hidden="true" />
        <div className="relative flex justify-between">
          {labels.map((l, i) => {
            const n = i + 1;
            const done = n < step;
            const current = n === step;
            return (
              <span key={l} className="flex w-20 flex-col items-center gap-2">
                <span className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${done || current ? "bg-black text-white" : "border border-black/50 bg-[#fcf7f1] text-transparent"}`}>{done ? "✓" : "•"}</span>
                <span className={`font-mono-d text-[10px] font-medium uppercase tracking-normal ${current || done ? "text-black" : "text-neutral-500"}`}>{l}</span>
                {nextStep && !done && !current && <span className="text-[8px] uppercase tracking-[0.18em] text-neutral-400">ÉTAPE SUIVANTE</span>}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function CheckoutView({ cart, setCart, user, go, total, settings, products }: { cart: CartItem[]; setCart: (c: CartItem[]) => void; user: { name: string; email: string } | null; go: (v: View, opts?: { restore?: boolean }) => void; total: number; settings: Settings; products: Product[] }) {
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [email, setEmail] = useState(user?.email ?? "");
  const [accountEdit, setAccountEdit] = useState(!user);
  const [agree, setAgree] = useState(true);
  const [termsAgree, setTermsAgree] = useState(false);
  const [bankAgree, setBankAgree] = useState(false);
  const [termsErr, setTermsErr] = useState("");
  const [emailErr, setEmailErr] = useState("");
  const [tab, setTab] = useState<"ship" | "collect">("ship");
  const [f, setF] = useState({ location: "France", title: "", first: user?.name.split(" ")[0] ?? "", last: user?.name.split(" ").slice(1).join(" ") ?? "", company: "", address: "", address2: "", city: "", state: "", zip: "", zipPlus: "", area: "FR +33", phone: "" });
  const [attempted, setAttempted] = useState(false);
  const [deliverySaved, setDeliverySaved] = useState(false);
  const [storeQuery, setStoreQuery] = useState("");
  const [storeErr, setStoreErr] = useState("");
  const [storePicked, setStorePicked] = useState("");
  const [pay, setPay] = useState("Visa");
  const [placed, setPlaced] = useState(0);
  const [placedTotal, setPlacedTotal] = useState(0);
  const mountCartCount = useRef(cart.length);
  useEffect(() => { if (mountCartCount.current === 0) go({ t: "cart" }); }, []);
  // Payment methods are admin-editable (Theme & Settings); the default
  // list is the original's US methods, in the original's order.
  const payMethods = settings.paymentMethods ? settings.paymentMethods.split(",").map((m) => m.trim()).filter(Boolean) : ["MasterCard", "Visa", "American Express", "PayPal", "Apple Pay"];
  const { discount: offerDiscount, freeShipping: offerFreeShip } = cartOfferDiscount(cart, products);
  const grandTotal = Math.max(0, total - offerDiscount);
  const offerNow = ACTIVE_OFFER;
  const order = useMutation({
    mutationFn: () => api.placeOrder({ customerName: `${f.first} ${f.last}`.trim() || (user?.name ?? "Customer"), email, address: tab === "collect" ? `Collect in store — ${storePicked}` : `${f.address}${f.address2 ? ", " + f.address2 : ""}, ${f.city} ${f.zip}`, paymentMethod: pay, deliveryOption: tab === "collect" ? "Collect in store" : "Ship to an address", items: cart.map((i) => ({ productId: i.productId, name: i.name, price: offerNow && offerCodeSatisfied(offerNow) && (offerNow.scope === "all" || (products.find((x) => x.id === i.productId)?.category ?? "") === offerNow.category) ? offerUnitPrice(offerNow, i.price) : i.price, qty: i.qty, color: i.color, size: i.size })) }),
    onSuccess: (r) => { setPlacedTotal(grandTotal); setPlaced(r.orderId); setCart([]); window.scrollTo({ top: 0 }); },
  });
  const req = (v: string) => attempted && !v.trim();
  const phoneDigits = f.phone.replace(/\D/g, "");
  const phoneBad = attempted && !/^\d{8,}$/.test(phoneDigits);
  const fieldErr = (bad: boolean) => bad ? <p className="mt-1 text-xs text-[#b3261e]">Informations requises</p> : null;
  const underline = "w-full border-0 border-b border-black/40 bg-transparent px-0 py-2 text-[15px] outline-none focus:border-black";
  const labelCls = "block text-[13px] text-neutral-500";
  const footerLinks: [string, string][] = parseLegalLinks(settings);

  const shell = (children: React.ReactNode, step: 1 | 2 | 3) => (
    <div className="min-h-screen" style={{ background: "#fcf7f1" }}>
      <div className="mx-auto max-w-3xl px-4 pb-24 pt-4 sm:px-6">
        <div className="relative flex items-start">
          <button aria-label={step === 3 ? "Back to store from confirmation" : "Back to cart from checkout"} className="flex h-10 items-center justify-center gap-1 text-sm" onClick={() => go(step === 3 ? { t: "home" } : { t: "cart" })}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M20 12H4m0 0 6-6M4 12l6 6" /></svg><span className="hidden lg:inline">Retour</span>
          </button>
          <span className="absolute left-1/2 top-1 -translate-x-1/2"><HermesLogo settings={settings} variant="compact" /></span>
          <span className="w-10" />
        </div>
        <CheckoutProgress step={step} />
        {children}
      </div>
    </div>
  );

  if (placed) return shell(
    <div className="mt-8 bg-[#fffcf7] px-5 py-10 text-center sm:px-8">
      <p className="font-serif-d text-4xl italic">Merci</p>
      <h1 className="font-serif-d mt-3 text-3xl italic">Merci — commande n°{placed} confirmée</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-neutral-700">Total : {fmt2(placedTotal)}. Une confirmation sera envoyée à {email}. Votre commande sera livrée dans la boîte orange enveloppée d’un ruban Bolduc.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button aria-label="View my orders after checkout" className="bg-black px-8 py-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => go({ t: "account" })}>Mes commandes</button>
        <button aria-label="Track order after checkout" className="border border-black px-8 py-3 text-[11px] uppercase tracking-[0.25em]" onClick={() => go({ t: "page", page: "track" })}>Suivre ma commande</button>
        <button aria-label="Continue shopping after order" className="border border-black px-8 py-3 text-[11px] uppercase tracking-[0.25em]" onClick={() => go({ t: "home" })}>Continuez vos achats</button>
      </div>
    </div>, 3);

  if (cart.length === 0) return shell(
    <div className="mt-8 bg-[#fffcf7] px-5 py-16 text-center">
      <h1 className="font-serif-d text-3xl italic">Votre panier est vide</h1>
      <button aria-label="Shop from empty checkout" className="mt-6 border border-black px-10 py-3 text-[11px] font-semibold uppercase tracking-[0.25em]" onClick={() => go({ t: "home" })}>Découvrir les collections</button>
    </div>, 2);

  return shell(
    <div className="mt-6 space-y-4">
      {/* SUMMARY */}
      <section className="bg-[#fffcf7] px-4 lg:px-6" aria-label="Order summary section">
        <button aria-label="Checkout summary" aria-expanded={summaryOpen} className="flex min-h-[56px] w-full items-center border-b border-[#f6f1eb] text-left" onClick={() => setSummaryOpen(!summaryOpen)}>
          <span className={CO_HEAD}>Récapitulatif</span>
          <span className="ml-6 text-[15px] text-neutral-600">{fmt2(grandTotal)}</span>
          <span className="ml-auto text-lg" aria-hidden="true">{summaryOpen ? "⌃" : "⌄"}</span>
        </button>
        {summaryOpen && (
          <div className="pb-5">
            {cart.map((i) => (
              <div key={i.key} className="flex items-center gap-3 border-t border-[#f6f1eb] py-3">
                <span className="h-14 w-14 shrink-0 overflow-hidden" aria-hidden="true"><img src={cartImageFor(products, i.productId, i.name, i.price)} alt="" className="h-full w-full object-cover" /></span>
                <span className="min-w-0 flex-1 text-sm">{i.name}<span className="block text-xs text-neutral-500">{i.color}{i.size ? ` · ${i.size}` : ""} · Qty {i.qty}</span></span>
                <span className="text-sm">{fmt2(i.price * i.qty)}</span>
              </div>
            ))}
            {offerDiscount > 0 && <div className="flex justify-between border-t border-[#f6f1eb] pt-3 text-sm font-semibold text-[#b3261e]"><span>{offerNow?.title.trim() || "Offre spéciale"}</span><span>-{fmt2(offerDiscount)}</span></div>}
            <div className="flex justify-between border-t border-[#f6f1eb] pt-3 text-sm"><span>Livraison</span><span className="text-xs text-neutral-500">{offerFreeShip ? "Offerte" : "Calculé à l’étape de livraison"}</span></div>
            <div className="mt-1 flex justify-between text-sm font-medium"><span>Total</span><span>{fmt2(grandTotal)}</span></div>
          </div>
        )}
      </section>

      {/* ACCOUNT */}
      <section className="bg-[#fffcf7] px-4 pb-5 pt-0 lg:px-6" aria-label="Account section">
        <div className="flex min-h-[56px] items-center justify-between border-b border-[#f6f1eb]">
          <h2 className={CO_HEAD}>Compte</h2>
          {!accountEdit && (
            <button aria-label="Edit account email" className="flex h-10 w-10 items-center justify-center rounded-full" onClick={() => setAccountEdit(true)}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4.2 1.2L5 16 16.5 4.5Z" /></svg>
            </button>
          )}
        </div>
        {!accountEdit ? (
          <p className="mt-4 text-[15px]">{email}</p>
        ) : (
          <div className="mt-4">
            <p className="text-sm leading-6 text-neutral-800">Cette adresse e-mail sera associée au compte créé pour vous et recevra votre confirmation de commande.</p>
            <label className="mt-5 block">
              <span className="text-[13px] text-neutral-500">E-mail *</span>
              <input aria-label="Checkout email" type="email" className="mt-1 w-full px-3 py-3 text-[15px] outline-none" value={email} onChange={(e) => { setEmail(e.target.value); setEmailErr(""); }} />
            </label>
            {emailErr && <p className="mt-1 text-xs text-[#b3261e]" role="status">{emailErr}</p>}
            <label className="mt-4 flex cursor-pointer items-start gap-3 p-4 text-sm leading-6 text-neutral-800">
              <input type="checkbox" aria-label="Agree to receive information about offers" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-black" />
              <span>J'accepte de recevoir des informations sur les offres, services, produits et événements de <span className="underline">Hermès Sellier</span> et des autres <span className="underline">sociétés du groupe Hermès</span> par téléphone, e-mail, messagerie instantanée et courrier, conformément à la <button type="button" aria-label="Politique de confidentialité" className="underline" onClick={() => go({ t: "page", page: "privacy" })}>Politique de confidentialité</button>.</span>
            </label>
            <p className="mt-3 text-[13px] leading-5 text-neutral-400">Je peux mettre à jour mes préférences de communication à tout moment via mon compte client et me désinscrire des e-mails commerciaux en cliquant sur le lien « Se désinscrire » situé en bas de chaque e-mail.</p>
            <button aria-label="Use another email address" className="mt-3 text-sm underline underline-offset-4" onClick={() => { setEmail(""); setEmailErr(""); }}>Utiliser une autre adresse e-mail</button>
            <p className="mt-5 text-[13px] leading-5 text-neutral-600">En cliquant sur « Continuer », vous acceptez que vos informations soient traitées par Hermès International, Hermès Sellier et leurs prestataires de services, conformément à la <button type="button" aria-label="Politique de confidentialité" className="underline" onClick={() => go({ t: "page", page: "privacy" })}>Politique de confidentialité</button>.</p>
            <button aria-label="Continue from account step" className="mt-4 w-full bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => { if (!isValidEmail(email)) { setEmailErr("Veuillez saisir une adresse e-mail valide."); return; } setAccountEdit(false); }}>Continuer</button>
            <div className="mt-6 space-y-2 border-t border-[#f6f1eb] pt-4 text-[13px] text-neutral-600">
              {footerLinks.map(([l, pg]) => <button key={l} aria-label={`Account footer ${l}`} className="block hover:underline" onClick={() => go({ t: "page", page: pg })}>{l}</button>)}
              <p className="pt-1">{settings.copyrightText || "© Hermès 2026. Tous droits réservés"}</p>
            </div>
          </div>
        )}
      </section>

      {/* DELIVERY */}
      <section className="bg-[#fffcf7] px-4 pb-5 pt-0 lg:px-6" aria-label="Delivery section">
        <div className="flex min-h-[56px] items-center border-b border-[#f6f1eb]"><h2 className={CO_HEAD}>Livraison</h2></div>
        <div className="mt-4 grid grid-cols-2" role="tablist" aria-label="Delivery method">
          <button role="tab" aria-selected={tab === "ship"} aria-label="Ship to an address" className={`flex flex-col items-center gap-1.5 border-b-2 px-2 pb-3 pt-1 text-center text-[15px] ${tab === "ship" ? "border-black text-black" : "border-black/15 text-neutral-400"}`} onClick={() => { setTab("ship"); setDeliverySaved(false); }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M2.5 6h12v10h-12zM14.5 9.5h3.6l3 3.4v3.1h-6.6" /><circle cx="6.5" cy="17.8" r="1.9" /><circle cx="17.3" cy="17.8" r="1.9" /></svg>
            Livraison à<br />une adresse
          </button>
          <button role="tab" aria-selected={tab === "collect"} aria-label="Collect in store" className={`flex flex-col items-center gap-1.5 border-b-2 px-2 pb-3 pt-1 text-center text-[15px] ${tab === "collect" ? "border-black text-black" : "border-black/15 text-neutral-400"}`} onClick={() => { setTab("collect"); setDeliverySaved(false); setStorePicked(""); }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true"><path d="M4 9.5 5.5 4h13L20 9.5a2.8 2.8 0 0 1-5.5.5 2.9 2.9 0 0 1-5 0 2.8 2.8 0 0 1-5.5-.5Z" /><path d="M5.5 12.5V20h13v-7.5M9.5 20v-4.5h5V20" /></svg>
            Retrait en boutique
          </button>
        </div>
        {tab === "ship" ? (
          <div className="pt-5">
            <h3 className="text-[17px] font-bold">Adresse de livraison</h3>
            <p className="mt-3 text-right text-[13px]">* Informations requises</p>
            <div className="mt-2 space-y-6">
              <label className={labelCls}>Lieu *
                <span className="relative block">
                  <select aria-label="Location" className={`${underline} appearance-none pr-8`} value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })}>
                    {["France"].map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <span className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2" aria-hidden="true">⌄</span>
                </span>
              </label>
              <label className={labelCls}>Civilité *
                <span className="relative block">
                  <select aria-label="Civilité" className={`${underline} appearance-none pr-8`} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })}>
                    <option value=""> </option>{[["Mr", "M."], ["Mrs", "Mme"], ["Miss", "Mlle"], ["Ms", "Mme"], ["Dr", "Dr"]].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                  <span className="pointer-events-none absolute right-1 top-1/2 -translate-y-1/2" aria-hidden="true">⌄</span>
                </span>
                {fieldErr(req(f.title))}
              </label>
              <label className={labelCls}>Prénom *
                <input aria-label="Prénom" maxLength={100} className={underline} value={f.first} onChange={(e) => setF({ ...f, first: e.target.value })} />
                {fieldErr(req(f.first))}
              </label>
              <label className={labelCls}>Nom *
                <input aria-label="Nom" maxLength={100} className={underline} value={f.last} onChange={(e) => setF({ ...f, last: e.target.value })} />
                {fieldErr(req(f.last))}
              </label>
              <label className={labelCls}>Société (facultatif)
                <input aria-label="Company" maxLength={100} className={underline} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} />
              </label>
              <div>
                <label className={labelCls}>Adresse *
                  <input aria-label="Address" maxLength={200} className={underline} value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
                </label>
                {fieldErr(req(f.address))}
              </div>
              <label className={labelCls}>Complément d’adresse
                <input aria-label="Address continued" maxLength={200} className={underline} value={f.address2} onChange={(e) => setF({ ...f, address2: e.target.value })} />
              </label>
              <label className={labelCls}>Ville *
                <input aria-label="City" maxLength={100} className={underline} value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} />
                {fieldErr(req(f.city))}
              </label>
              <label className={labelCls}>Code postal *
                <input aria-label="Zip code" inputMode="numeric" maxLength={10} className={underline} value={f.zip} onChange={(e) => setF({ ...f, zip: e.target.value })} />
                {fieldErr(req(f.zip))}
                <span className="mt-1 block text-xs font-normal text-neutral-600">Format attendu : saisissez un code postal valide pour votre pays</span>
              </label>
              <label className={labelCls}>Code postal +
                <input aria-label="Zip plus" inputMode="numeric" maxLength={4} className={underline} value={f.zipPlus} onChange={(e) => setF({ ...f, zipPlus: e.target.value })} />
              </label>
              <div className="grid grid-cols-[1fr_1.2fr] gap-4">
                <label className={labelCls}>Indicatif *
                  <select aria-label="Indicatif" className={`${underline} appearance-none`} value={f.area} onChange={(e) => setF({ ...f, area: e.target.value })}>
                    <option value="FR +33">🇫🇷 FR +33</option>
                  </select>
                </label>
                <label className={labelCls}>Numéro de téléphone *
                  <input aria-label="Numéro de téléphone" inputMode="tel" maxLength={20} className={underline} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
                </label>
              </div>
              <div>
                {fieldErr(phoneBad)}
                <p className="text-xs text-neutral-600">Format attendu : numéro de téléphone avec au moins 8 chiffres</p>
              </div>
            </div>
            <button aria-label="Save delivery address" className="mt-7 w-full bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => {
              setAttempted(true);
              const ok = f.title && f.first.trim() && f.last.trim() && f.address.trim() && f.city.trim() && f.zip.trim() && /^\d{8,}$/.test(phoneDigits);
              if (ok) { setDeliverySaved(true); }
            }}>Enregistrer</button>
            {deliverySaved && <p className="mt-3 text-sm font-medium" role="status">Adresse de livraison enregistrée — le paiement est désormais disponible ci-dessous.</p>}
          </div>
        ) : (
          <div className="pt-5">
            <p className="text-sm">Veuillez trouver et sélectionner une boutique.</p>
            <div className="mt-4 flex items-center gap-2 border-b border-black/40 pb-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
              <input aria-label="Enter a location" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none" placeholder="Saisir un lieu" value={storeQuery} onChange={(e) => { setStoreQuery(e.target.value); setStoreErr(""); }} />
              <button aria-label="Use my location" className="flex h-8 w-8 shrink-0 items-center justify-center" onClick={() => setStoreErr("La géolocalisation est gérée par votre navigateur — veuillez saisir un lieu.")}>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="7.5" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" /></svg>
              </button>
            </div>
            {storeErr && <p className="mt-2 text-xs text-neutral-600" role="status">{storeErr}</p>}
            <button aria-label="Find a store to collect from" className="mt-4 w-full bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => {
              if (!storeQuery.trim()) { setStoreErr("Veuillez saisir un lieu."); return; }
              setStorePicked(settings.flagshipStore ? `Hermès — ${settings.flagshipStore}` : "Hermès"); setDeliverySaved(true);
            }}>Trouver</button>
            {storePicked && (
              <div className="mt-4 border border-[#f6f1eb] p-4" role="status">
                <p className="text-sm font-medium">{storePicked}</p>
                <p className="mt-1 text-sm text-neutral-600">Sélectionné pour le retrait — {settings.serviceHours}. Le paiement est désormais disponible ci-dessous.</p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* PAYMENT */}
      <section className="bg-[#fffcf7] px-4 pb-5 pt-0 lg:px-6" aria-label="Payment section">
        <div className="flex min-h-[56px] items-center border-b border-[#f6f1eb]"><h2 className={CO_HEAD}>Paiement</h2></div>
        {!deliverySaved ? (
          <p className="mt-3 text-sm leading-6 text-neutral-500">Le paiement sera disponible une fois vos informations de livraison ci-dessus enregistrées.</p>
        ) : (
          <div className="mt-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {payMethods.map((m) => <button key={m} aria-label={`Pay with ${m}`} className={`border px-3 py-3 text-sm ${pay === m ? "border-black bg-black text-white" : "border-black/30"}`} onClick={() => setPay(m)}>{m}</button>)}
            </div>
            <p className="mt-2 text-xs text-neutral-500">PayPal et Apple Pay sont disponibles pour certains produits.</p>
            <p className="mt-3 text-xs leading-5 text-neutral-500">La sélection d’un moyen de paiement l’enregistre sur la commande ; aucune carte n’est débitée et aucune donnée de carte n’est collectée.</p>
            <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm leading-6 text-neutral-800">
              <input type="checkbox" aria-label="Accepter les Conditions Générales d’Utilisation" checked={termsAgree} onChange={(e) => { setTermsAgree(e.target.checked); setTermsErr(""); }} className="mt-1 h-4 w-4 shrink-0 accent-black" />
              <span>J'accepte les <button type="button" aria-label="Conditions Générales d’Utilisation" className="underline" onClick={() => go({ t: "page", page: "terms" })}>Conditions Générales d’Utilisation</button> d'Hermès. J'accepte également la création d'un compte client (si je n'en ai pas encore) et le traitement de mes données conformément à la <button type="button" aria-label="Politique de confidentialité" className="underline" onClick={() => go({ t: "page", page: "privacy" })}>Politique de confidentialité</button> d'Hermès.</span>
            </label>
            <label className="mt-3 flex cursor-pointer items-start gap-3 text-sm leading-6 text-neutral-800">
              <input type="checkbox" aria-label="Accept that Hermès keeps my bank details until my account is debited" checked={bankAgree} onChange={(e) => setBankAgree(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-black" />
              <span>J’accepte qu’Hermès conserve mes coordonnées bancaires jusqu’au débit de mon compte, qui interviendra lors de l’expédition de ma commande.</span>
            </label>
            {termsErr && <p className="mt-2 text-xs text-[#b3261e]" role="status">{termsErr}</p>}
            {order.isError && <p className="mt-2 text-sm text-red-700" role="status">La commande n’a pas pu être passée. Veuillez vérifier vos informations et réessayer.</p>}
            <button aria-label="Place order" disabled={order.isPending || accountEdit} className="font-mono-d mt-4 flex h-12 w-full items-center justify-center bg-black text-xs font-medium uppercase tracking-normal text-white disabled:bg-neutral-400" onClick={() => { if (!termsAgree) { setTermsErr("Veuillez accepter nos Conditions Générales"); return; } order.mutate(); }}>{order.isPending ? "Commande en cours…" : `Passer la commande — ${fmt2(grandTotal)}`}</button>
            {accountEdit && <p className="mt-2 text-xs text-neutral-500">Confirmez votre e-mail dans la section Compte ci-dessus avant de passer la commande.</p>}
          </div>
        )}
      </section>

      {/* THE ORANGE BOX */}
      <section className="bg-[#fffcf7] px-4 pt-0 lg:px-6" aria-label="The orange box section">
        <div className="flex min-h-[56px] items-center border-b border-[#f6f1eb]"><h2 className={CO_HEAD_LG}>La Boîte Orange</h2></div>
        <div className="flex items-center gap-4 py-4">
          <img src="https://www.hermes.com/fr/fr/assets/images/orange-box.png" alt="" aria-hidden="true" className="h-[70px] w-[70px] shrink-0" style={{ boxShadow: "-6px 6px 12px #f6f1eb78" }} />
          <p className="text-xs leading-5 text-black">Toutes les commandes sont livrées dans une boîte orange enveloppée d'un ruban Bolduc à l'exception de <button aria-label="Certains objets exceptions" className="underline" onClick={() => go({ t: "page", page: "gifting" })}>certains objets</button></p>
        </div>
      </section>

      {/* CUSTOMER SERVICE */}
      <section className="bg-[#fffcf7] px-4 pb-5 pt-0 lg:px-6" aria-label="Customer service section">
        <div className="flex min-h-[56px] items-center border-b border-[#f6f1eb]"><h2 className={CO_HEAD}>Service client</h2></div>
        <p className="mt-4 text-sm text-neutral-600">Whatsapp France: +33 1 40 17 47 00. Du lundi au samedi de 9h à 18h30.</p>
        <p className="mt-1 text-sm text-neutral-600">Magasins et commandes en ligne du lundi au samedi 10h - 19h : +33 (0)1 40 17 47 00</p>
        <p className="mt-1 text-sm text-neutral-600">Pour les demandes d’information au Siège, contactez notre Standard général du lundi au vendredi 8h30 - 18h : +33 (0)1 40 17 47 17</p>
        <div className="mt-6 grid grid-cols-3 gap-4 text-center">
          <button aria-label="Livraison gratuite depuis la commande" className="flex flex-col items-center gap-2 text-sm" onClick={() => go({ t: "page", page: "shipping" })}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 8l9-4 9 4v8l-9 4-9-4V8Z" /><path d="M3 8l9 4 9-4M12 12v8" /></svg>
              Livraison gratuite
            </button>
            <button aria-label="Retours et échanges depuis la commande" className="flex flex-col items-center gap-2 text-sm" onClick={() => go({ t: "page", page: "returns" })}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M7 8h11l-3-3M17 16H6l3 3" /></svg>
            Retours &amp; échanges
          </button>
          <button aria-label="Paiement sécurisé" className="flex flex-col items-center gap-2 text-sm" onClick={() => go({ t: "page", page: "payment" })}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="1" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>
            Paiement sécurisé
          </button>
        </div>
        <div className="mt-8 space-y-2 border-t border-[#f6f1eb] pt-4 text-[13px] text-neutral-600">
          {footerLinks.map(([l, pg]) => <button key={l} aria-label={`Checkout footer ${l}`} className="block hover:underline" onClick={() => go({ t: "page", page: pg })}>{l}</button>)}
          <p className="pt-1">{settings.copyrightText || "© Hermès 2026. Tous droits réservés"}</p>
        </div>
      </section>
    </div>, 2);
}

// Admin Panel — Chat tab. Reads the localStorage thread (hv-chat).
// (The customer live chat was removed — the original has none — so this
// thread receives no new customer messages.)
// Admin edits are per-browser only (localStorage, no working backend):
// messages live in this browser only.
function AdminChat({ email, password, sessionToken, contact }: { email: string; password: string; sessionToken: string; contact: LocalContact[] }) {
  const [msgs, setMsgs] = useState<LocalChat[]>([]);
  const [reply, setReply] = useState("");
  const [note, setNote] = useState("");
  const load = async () => { const r = await api.getChatMessages({}); setMsgs(r.messages); };
  useEffect(() => { void load(); }, []);
  const sendReply = async () => {
    const text = reply.trim(); if (!text) return;
    const r = await api.sendChatMessage({ from: "admin", text, email, password, sessionToken });
    if (r.ok) { setReply(""); setNote("Reply sent."); void load(); } else setNote("Reply failed.");
  };
  return (
    <div className="mt-6 max-w-3xl">
      <p className="text-sm text-neutral-600">Customer chat messages from the floating chat bubble. Reply here and the customer sees it in the same thread. Messages are stored in this browser only.</p>
      <div className="mt-4 flex gap-2">
        <button aria-label="Refresh chat messages" className="border border-black px-4 py-2 text-[11px] uppercase tracking-[0.18em]" onClick={() => void load()}>Refresh</button>
        <button aria-label="Mark all chat messages read" className="border border-black px-4 py-2 text-[11px] uppercase tracking-[0.18em]" onClick={async () => { await api.adminMarkChatRead({ email, password, sessionToken }); setNote("Marked all read."); void load(); }}>Mark all read</button>
        <button aria-label="Clear all chat messages" className="border border-red-800 px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-red-800" onClick={async () => { const r = await api.adminClearChat({ email, password, sessionToken }); if (r.ok) { setNote("Chat cleared."); void load(); } }}>Clear all</button>
      </div>
      {note && <p className="mt-2 text-sm text-neutral-600" role="status">{note}</p>}
      {msgs.length === 0 && <p className="mt-4 text-sm text-neutral-600">No chat messages yet.</p>}
      {msgs.map((m) => (
        <div key={m.id} className="mb-2 mt-3 border border-black/10 bg-[#fffdf9] p-4">
          <p className="text-xs text-neutral-500">{m.from === "customer" ? "Customer" : "Admin"}{m.name ? ` — ${m.name}` : ""} · {new Date(m.createdAt).toLocaleString("fr-FR")}{m.readByAdmin ? "" : " · UNREAD"}</p>
          <p className="mt-1 text-sm">{m.text}</p>
          <button aria-label={`Delete chat message ${m.id}`} className="mt-2 border border-red-800 px-3 py-1 text-[11px] uppercase tracking-wider text-red-800" onClick={async () => { await api.adminDeleteChatMessage({ email, password, sessionToken, id: m.id }); void load(); }}>Delete</button>
        </div>
      ))}
      <div className="mt-4 flex gap-2">
        <input aria-label="Reply to chat" maxLength={1000} className="min-w-0 flex-1 border border-black/25 bg-white px-3 py-2.5 text-sm" placeholder="Reply as the store…" value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void sendReply(); }} />
        <button aria-label="Send chat reply" className="bg-black px-5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white" onClick={() => void sendReply()}>Send reply</button>
      </div>
      <h2 className="mt-10 text-[13px] font-semibold uppercase tracking-[0.25em]">Contact form messages</h2>
      <p className="mt-2 text-sm text-neutral-600">Messages sent from the Contact page are saved here (there is no email backend in this build, so they are stored in this browser for the admin to read).</p>
      {contact.length === 0 && <p className="mt-4 text-sm text-neutral-600">No contact messages yet.</p>}
      {contact.map((c) => (
        <div key={c.id} className="mb-2 mt-3 border border-black/10 bg-[#fffdf9] p-4">
          <p className="text-xs text-neutral-500">{c.first} {c.last} · {c.email} · {new Date(c.createdAt).toLocaleString("fr-FR")}</p>
          <p className="mt-1 text-sm font-medium">Subject: {c.subject}</p>
          <p className="mt-1 text-sm">{c.message}</p>
        </div>
      ))}
    </div>
  );
}

function AdminView({ products, settings, qc, navOverrides, setNavOverrides }: { products: Product[]; settings: Settings; qc: ReturnType<typeof useQueryClient>; navOverrides: NavOverrides; setNavOverrides: (n: NavOverrides) => void }) {
  const [pw, setPw] = useState(""); const [adminEmail, setAdminEmail] = useState(""); const [authed, setAuthed] = useState(false); const [tab, setTab] = useState("Dashboard");
  const [msg, setMsg] = useState("");
  // SECURITY 2026-11-18: the admin password is never stored. Sign-in mints
  // a session token (derived from the password hash) that is what persists
  // in hlx-admin-auth and what the admin calls prove themselves with.
  const [adminSession, setAdminSession] = useState("");
  const [setupPw, setSetupPw] = useState(""); const [setupPw2, setSetupPw2] = useState("");
  const [showChangePw, setShowChangePw] = useState(false);
  const [curPw, setCurPw] = useState(""); const [newPw, setNewPw] = useState(""); const [newPw2, setNewPw2] = useState("");
  // Auto-sign-in from the customer sign-in form: that sign-in stores a
  // session token in hlx-admin-auth, so the panel opens directly without
  // a second sign-in (user request 2026-11-13). A legacy record that still
  // holds a plaintext password is wiped on sight — the owner then sets a
  // new password in the first-run setup form below.
  useEffect(() => {
    const stored = load<{ email?: string; password?: string; token?: string } | null>("hlx-admin-auth", null);
    if (!stored?.email) return;
    if (stored.password) { save("hlx-admin-auth", null); return; }
    if (!stored.token) return;
    if (adminSessionValid({ email: stored.email, token: stored.token })) {
      setAdminEmail(stored.email); setAdminSession(stored.token); setAuthed(true); setMsg("");
    }
  }, []);
  const dataQ = useQuery({ queryKey: ["admin", adminEmail, pw, adminSession], queryFn: () => api.adminData({ email: adminEmail, password: pw, sessionToken: adminSession }), enabled: authed });
  const blank = { id: 0, name: "", category: "women", subcategory: "", theme: "Silk", price: 0, priceLabel: "", status: "available" as const, line: "", material: "", modelSize: "", metallicFinish: "", colorsJson: JSON.stringify([{ name: "Etoupe", hex: "#8a7a68", available: true }]), description: "", story: "", tone: "#e9ede8", glyph: "◆" };
  const [form, setForm] = useState(blank);
  const [logoUploading, setLogoUploading] = useState(false);
  const [stg, setStg] = useState<Settings>(settings);
  const [offer, setOffer] = useState<OfferCfg>(() => parseOffer(settings));
  const saveOffer = useMutation({ mutationFn: () => api.adminSaveSettings({ email: adminEmail, password: pw, sessionToken: adminSession, settings: { ...settings, offerJson: JSON.stringify(offer) } as Settings }), onSuccess: () => { setMsg(offer.enabled ? "Offer saved and ON — it is now live on the storefront (within its dates)." : "Offer saved and OFF — the storefront shows normal prices."); qc.invalidateQueries({ queryKey: ["storefront"] }); } });
  useEffect(() => { setStg(settings); }, [settings]);
  const saveProduct = useMutation({ mutationFn: () => api.adminSaveProduct({ email: adminEmail, password: pw, sessionToken: adminSession, ...form }), onSuccess: (r) => { setMsg(r.ok ? "Product saved — it is now live on the storefront." : "Save failed."); setForm(blank); qc.invalidateQueries({ queryKey: ["storefront"] }); dataQ.refetch(); } });
  const delProduct = useMutation({ mutationFn: (id: number) => api.adminDeleteProduct({ email: adminEmail, password: pw, sessionToken: adminSession, id }), onSuccess: () => { setMsg("Product deleted."); setConfirmProdDelete(null); qc.invalidateQueries({ queryKey: ["storefront"] }); dataQ.refetch(); } });
  const updOrder = useMutation({ mutationFn: (v: { id: number; status: string }) => api.adminUpdateOrder({ email: adminEmail, password: pw, sessionToken: adminSession, ...v }), onSuccess: () => { setMsg("Order status updated."); dataQ.refetch(); qc.invalidateQueries({ queryKey: ["myorders"] }); } });
  const saveSettings = useMutation({ mutationFn: () => api.adminSaveSettings({ email: adminEmail, password: pw, sessionToken: adminSession, settings: stg }), onSuccess: () => { setMsg("Settings saved — the storefront now shows the new values."); qc.invalidateQueries({ queryKey: ["storefront"] }); } });
  const [orderQ, setOrderQ] = useState(""); const [orderStatus, setOrderStatus] = useState("All"); const [orderDetail, setOrderDetail] = useState<number | null>(null);
  const [prodQ, setProdQ] = useState("");
  const [custQ, setCustQ] = useState(""); const [custDetail, setCustDetail] = useState<number | null>(null); const [confirmDelete, setConfirmDelete] = useState<number | null>(null);
  const [confirmProdDelete, setConfirmProdDelete] = useState<number | null>(null);
  const markViewed = useMutation({ mutationFn: (v: { kind: "order" | "user"; id: number }) => api.adminMarkViewed({ email: adminEmail, password: pw, sessionToken: adminSession, ...v }), onSuccess: () => dataQ.refetch() });
  const setDisabled = useMutation({ mutationFn: (v: { id: number; disabled: boolean }) => api.adminSetUserDisabled({ email: adminEmail, password: pw, sessionToken: adminSession, ...v }), onSuccess: () => { setMsg("Account updated."); dataQ.refetch(); } });
  const delUser = useMutation({ mutationFn: (id: number) => api.adminDeleteUser({ email: adminEmail, password: pw, sessionToken: adminSession, id }), onSuccess: () => { setMsg("Account deleted."); setConfirmDelete(null); setCustDetail(null); dataQ.refetch(); } });

  if (!authed) {
    // First run (SECURITY 2026-11-18): no admin password exists yet — the
    // owner sets one here. Only its hash is stored, never the password.
    if (!adminPasswordIsSet()) return (
      <div className="mx-auto max-w-md px-4 py-14">
        <h1 className="font-serif-d text-center text-3xl italic">Admin Panel</h1>
        <p className="mt-2 text-center text-sm text-neutral-600">Set your admin password to start managing the store. It is stored only in this browser, as a hash — never in plain text, and never in the site's code.</p>
        <input aria-label="New admin password" type="password" maxLength={128} className="mt-6 w-full border border-black/30 px-3 py-3 text-sm" placeholder="New admin password" value={setupPw} onChange={(e) => setSetupPw(e.target.value)} />
        <input aria-label="Confirm new admin password" type="password" maxLength={128} className="mt-3 w-full border border-black/30 px-3 py-3 text-sm" placeholder="Confirm new admin password" value={setupPw2} onChange={(e) => setSetupPw2(e.target.value)} />
        <p className="mt-2 text-xs text-neutral-500">At least 10 characters, with an upper-case letter, a lower-case letter, a digit and a special character.</p>
        {msg && <p className="mt-2 text-sm text-red-700" role="status">{msg}</p>}
        <button aria-label="Set admin password" className="mt-4 w-full bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={() => {
          if (setupPw !== setupPw2) { setMsg("Passwords do not match."); return; }
          const r = adminSetupPassword(setupPw);
          if (!r.ok) { setMsg(r.message); return; }
          setSetupPw(""); setSetupPw2(""); setMsg("Admin password set. Please sign in.");
        }}>Set admin password</button>
      </div>
    );
    return (
      <div className="mx-auto max-w-md px-4 py-14">
        <h1 className="font-serif-d text-center text-3xl italic">Admin Panel</h1>
        <p className="mt-2 text-center text-sm text-neutral-600">Sign in to manage products, orders, customers, theme and settings.</p>
        <input aria-label="Admin email" type="email" maxLength={254} className="mt-6 w-full border border-black/30 px-3 py-3 text-sm" placeholder="Admin email (Gmail)" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} />
        <input aria-label="Admin password" type="password" maxLength={128} className="mt-3 w-full border border-black/30 px-3 py-3 text-sm" placeholder="Admin password" value={pw} onChange={(e) => setPw(e.target.value)} />
        {msg && <p className="mt-2 text-sm text-red-700" role="status">{msg}</p>}
        <button aria-label="Admin sign in" className="mt-4 w-full bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white" onClick={async () => {
          const th = loginThrottleStatus();
          if (th.locked) { setMsg(`Too many sign-in attempts. Please try again in ${th.waitSec} seconds.`); return; }
          const r = await api.adminData({ email: adminEmail, password: pw, sessionToken: adminSession });
          if (r.ok) { const s = await adminCreateSession({ email: adminEmail, password: pw }); if (s.ok) { setAdminSession(s.token); save("hlx-admin-auth", { email: adminEmail, token: s.token }); } setAuthed(true); setMsg(""); qc.invalidateQueries({ queryKey: ["admin"] }); } else setMsg("Incorrect admin email or password.");
        }}>Sign in to Admin</button>
      </div>
    );
  }
  const d = dataQ.data;
  const tabs = ["Dashboard", "Products", "Orders", "Customers", "Sales", "Navigation", "Newsletter", "Chat", "Offers", "Theme & Settings"];
  const inputCls = "w-full border border-black/25 px-3 py-2.5 text-sm bg-white";
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif-d text-3xl italic">Admin Panel</h1>
        <div className="flex gap-2">
          <button aria-label="Change admin password" className="border border-black px-5 py-2 text-[11px] uppercase tracking-[0.2em]" onClick={() => setShowChangePw((v) => !v)}>Change password</button>
          <button aria-label="Admin sign out" className="border border-black px-5 py-2 text-[11px] uppercase tracking-[0.2em]" onClick={() => { setAuthed(false); setPw(""); setAdminEmail(""); setAdminSession(""); save("hlx-admin-auth", null); }}>Se déconnecter</button>
        </div>
      </div>
      {showChangePw && (
        <div className="mt-4 max-w-md border border-black/15 bg-[#fffdf9] p-4">
          <p className="text-sm font-medium">Change admin password</p>
          <input aria-label="Current admin password" type="password" maxLength={128} className="mt-3 w-full border border-black/25 bg-white px-3 py-2.5 text-sm" placeholder="Current password" value={curPw} onChange={(e) => setCurPw(e.target.value)} />
          <input aria-label="New admin password" type="password" maxLength={128} className="mt-2 w-full border border-black/25 bg-white px-3 py-2.5 text-sm" placeholder="New password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
          <input aria-label="Confirm new admin password" type="password" maxLength={128} className="mt-2 w-full border border-black/25 bg-white px-3 py-2.5 text-sm" placeholder="Confirm new password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} />
          <p className="mt-2 text-xs text-neutral-500">At least 10 characters, with an upper-case letter, a lower-case letter, a digit and a special character.</p>
          <button aria-label="Save new admin password" className="mt-3 bg-black px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white" onClick={() => {
            if (newPw !== newPw2) { setMsg("New passwords do not match."); return; }
            const r = adminChangePassword({ email: adminEmail, password: curPw, newPassword: newPw });
            if (!r.ok) { setMsg(r.message); return; }
            setAdminSession(r.token); save("hlx-admin-auth", { email: adminEmail, token: r.token }); setPw(""); setCurPw(""); setNewPw(""); setNewPw2(""); setShowChangePw(false); setMsg(r.message);
          }}>Save new password</button>
        </div>
      )}
      <div className="no-scrollbar mt-5 flex gap-2 overflow-x-auto">
        {tabs.map((t) => <button key={t} aria-label={`Admin tab ${t}`} className={`shrink-0 border px-4 py-2.5 text-[11px] uppercase tracking-[0.15em] ${tab === t ? "border-black bg-black text-white" : "border-black/30"}`} onClick={() => { setTab(t); dataQ.refetch(); }}>{t}</button>)}
      </div>
      {msg && <p className="mt-4 border border-black/15 bg-[#fffdf9] px-4 py-3 text-sm" role="status">{msg}</p>}

      {tab === "Dashboard" && d && (
        <div className="mt-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[["Total Store Visits", d.stats.visitsTotal], ["Visits today", d.stats.visitsToday], ["Total orders", d.stats.orders], ["Pending orders", d.stats.pendingOrders], ["Total Sales / Revenue (EUR)", fmt(d.stats.revenue)], ["Registered accounts", d.stats.users], ["New accounts today", d.stats.newAccountsToday], ["Newsletter subscribers", d.stats.newsletter], ["Notify-Me requests", d.stats.notify], ["Return requests", d.stats.returns], ["Total products", d.stats.products], ["Unviewed (NEW) orders", d.stats.newOrders]].map(([l, v]) => (
              <div key={String(l)} className="border border-black/10 bg-[#fffdf9] p-5"><p className="text-[11px] uppercase tracking-[0.22em] text-neutral-500">{l}</p><p className="mt-2 text-3xl">{v}</p></div>
            ))}
          </div>
          <p className="mt-4 text-sm text-neutral-600">Note: Hermès' real internal admin is not public — this Admin is built to manage this store the way a real luxury store admin does: sales, views, orders and accounts in one place. All numbers below are computed from real visits, orders and accounts in this store.</p>
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="border border-black/10 bg-[#fffdf9] p-5"><h3 className="text-xs font-semibold uppercase tracking-[0.25em]">Store visits by day</h3>{d.visitsByDay.length === 0 && <p className="mt-2 text-sm text-neutral-600">No visits recorded yet.</p>}{d.visitsByDay.map(v => <p key={v.day} className="mt-1.5 flex justify-between text-sm"><span>{v.day}</span><span>{v.count} visit{v.count === 1 ? "" : "s"}</span></p>)}</div>
            <div className="border border-black/10 bg-[#fffdf9] p-5"><h3 className="text-xs font-semibold uppercase tracking-[0.25em]">Most viewed products</h3>{d.mostViewed.length === 0 && <p className="mt-2 text-sm text-neutral-600">No product views yet — open a product page and its count will appear.</p>}{d.mostViewed.map(v => <p key={v.productId} className="mt-1.5 flex justify-between text-sm"><span>{v.productName}</span><span>{v.views} views</span></p>)}</div>
            <div className="border border-black/10 bg-[#fffdf9] p-5"><h3 className="text-xs font-semibold uppercase tracking-[0.25em]">Top-selling products</h3>{d.topSelling.length === 0 && <p className="mt-2 text-sm text-neutral-600">No sales yet.</p>}{d.topSelling.map(v => <p key={v.name} className="mt-1.5 flex justify-between text-sm"><span>{v.name} × {v.qty}</span><span>{fmt(v.total)}</span></p>)}</div>
            <div className="border border-black/10 bg-[#fffdf9] p-5"><h3 className="text-xs font-semibold uppercase tracking-[0.25em]">Recent orders</h3>{d.orders.slice(0, 6).map(o => <button key={o.id} aria-label={`Recent order ${o.id}`} className="mt-1.5 flex w-full justify-between text-left text-sm hover:underline" onClick={() => { setTab("Orders"); setOrderDetail(o.id); markViewed.mutate({ kind: "order", id: o.id }); }}><span>#{o.id} — {o.customerName} {!o.viewedByAdmin && <span className="bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">NEW</span>}</span><span>{fmt(o.total)} · {o.status}</span></button>)}</div>
          </div>
        </div>
      )}

      {tab === "Products" && (
        <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
          <div>
            <input aria-label="Search products" className="mb-3 w-full border border-black/25 bg-white px-3 py-2.5 text-sm" placeholder={`Search all ${products.length} products by name, category, line or material…`} value={prodQ} onChange={(e) => setProdQ(e.target.value)} />
            {products.filter((p) => !prodQ || [p.name, p.category, p.subcategory, p.line, p.material, p.theme].join(" ").toLowerCase().includes(prodQ.toLowerCase())).length === 0 && <p className="text-sm text-neutral-600">No products match “{prodQ}”.</p>}
            {products.filter((p) => !prodQ || [p.name, p.category, p.subcategory, p.line, p.material, p.theme].join(" ").toLowerCase().includes(prodQ.toLowerCase())).map((p) => (
              <div key={p.id} className="mb-2 flex items-center gap-3 border border-black/10 bg-[#fffdf9] p-3">
                <span className="h-11 w-11 shrink-0 overflow-hidden"><img src={productImageFor(p)} alt="" className="h-full w-full object-cover" /></span>
                <div className="min-w-0 flex-1"><p className="truncate text-sm">{p.name}</p><p className="text-xs text-neutral-500">{p.category} · {p.subcategory} · {p.status.replaceAll("_", " ")}</p></div>
                <p className="text-sm">{priceText(p)}</p>
                <span className="whitespace-nowrap text-xs text-neutral-500">{(dataQ.data?.productViews.find(v => v.productId === p.id)?.views ?? 0)} views</span>
                <button aria-label={`Edit ${p.name}`} className="border border-black px-3 py-1.5 text-[11px] uppercase tracking-wider" onClick={() => setForm({ id: p.id, name: p.name, category: p.category, subcategory: p.subcategory, theme: p.theme, price: p.price, priceLabel: p.priceLabel, status: p.status as typeof blank.status, line: p.line, material: p.material, modelSize: p.modelSize, metallicFinish: p.metallicFinish, colorsJson: JSON.stringify(p.colors), description: p.description, story: p.story, tone: p.tone, glyph: p.glyph })}>Edit</button>
                {confirmProdDelete === p.id ? <><span className="text-xs">Delete?</span><button aria-label={`Confirm delete ${p.name}`} className="border border-red-800 px-3 py-1.5 text-[11px] uppercase tracking-wider text-red-800" onClick={() => delProduct.mutate(p.id)}>Confirm</button><button aria-label="Cancel delete product" className="border border-black px-3 py-1.5 text-[11px] uppercase tracking-wider" onClick={() => setConfirmProdDelete(null)}>Cancel</button></> : <button aria-label={`Delete ${p.name}`} className="border border-red-800 px-3 py-1.5 text-[11px] uppercase tracking-wider text-red-800" onClick={() => setConfirmProdDelete(p.id)}>Delete</button>}
              </div>
            ))}
          </div>
          <form className="h-fit border border-black/15 bg-[#fffdf9] p-5" onSubmit={(e) => { e.preventDefault(); saveProduct.mutate(); }}>
            <h2 className="text-xs font-semibold uppercase tracking-[0.25em]">{form.id ? "Edit product" : "Add product"}</h2>
            <div className="mt-4 space-y-3">
              <input aria-label="Product name" className={inputCls} placeholder="Name *" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <select aria-label="Product category" className={inputCls} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>{Object.values(NAV).map((n) => <option key={n.cat} value={n.cat}>{catLabel(n.cat)}</option>)}<option value="maroquinerie">MAROQUINERIE (shared)</option></select>
                <input aria-label="Product subcategory" className={inputCls} placeholder="Subcategory" value={form.subcategory} onChange={(e) => setForm({ ...form, subcategory: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select aria-label="Product theme" className={inputCls} value={form.theme} onChange={(e) => setForm({ ...form, theme: e.target.value })}>{THEMES.map((t) => <option key={t} value={t}>{t}</option>)}</select>
                <select aria-label="Product stock status" className={inputCls} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as typeof blank.status })}><option value="available">Available</option><option value="available_soon">Available soon</option><option value="out_of_stock">Out of stock</option><option value="in_store_only">In store only</option></select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Product price EUR" type="number" min={0} className={inputCls} placeholder="Price EUR *" required value={form.price || ""} onChange={(e) => setForm({ ...form, price: Number(e.target.value) })} />
                <input aria-label="Product price label" className={inputCls} placeholder="Price label (e.g. 385 € and up)" value={form.priceLabel} onChange={(e) => setForm({ ...form, priceLabel: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Product line" className={inputCls} placeholder="Line" value={form.line} onChange={(e) => setForm({ ...form, line: e.target.value })} />
                <input aria-label="Product material" className={inputCls} placeholder="Material" value={form.material} onChange={(e) => setForm({ ...form, material: e.target.value })} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Product model size" className={inputCls} placeholder="Model size" value={form.modelSize} onChange={(e) => setForm({ ...form, modelSize: e.target.value })} />
                <input aria-label="Product metallic finish" className={inputCls} placeholder="Metallic finish" value={form.metallicFinish} onChange={(e) => setForm({ ...form, metallicFinish: e.target.value })} />
              </div>
              <textarea aria-label="Product colours JSON" className={inputCls} rows={2} placeholder='Colours JSON [{"name":"Noir","hex":"#1c1c1e","available":true}]' value={form.colorsJson} onChange={(e) => setForm({ ...form, colorsJson: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input aria-label="Product card colour tone" className={inputCls} placeholder="Card tone #e9ede8" value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value })} />
                <input aria-label="Product symbol" className={inputCls} placeholder="Symbol (emoji)" value={form.glyph} onChange={(e) => setForm({ ...form, glyph: e.target.value })} />
              </div>
              <textarea aria-label="Product description" className={inputCls} rows={3} placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <textarea aria-label="Product story" className={inputCls} rows={2} placeholder="The story behind" value={form.story} onChange={(e) => setForm({ ...form, story: e.target.value })} />
              <button aria-label="Save product" type="submit" className="w-full bg-black py-3 text-[11px] font-semibold uppercase tracking-[0.25em] text-white">{saveProduct.isPending ? "Saving…" : form.id ? "Save changes" : "Add product"}</button>
              {form.id > 0 && <button aria-label="Cancel editing product" type="button" className="w-full border border-black py-2.5 text-[11px] uppercase tracking-[0.2em]" onClick={() => setForm(blank)}>Cancel edit</button>}
            </div>
          </form>
        </div>
      )}

      {tab === "Orders" && d && (
        <div className="mt-6">
          <div className="flex flex-wrap gap-2">
            <input aria-label="Search orders" className="min-w-52 flex-1 border border-black/25 bg-white px-3 py-2.5 text-sm" placeholder="Search by order #, customer, email or date…" value={orderQ} onChange={(e) => setOrderQ(e.target.value)} />
            <select aria-label="Filter orders by status" className="border border-black/25 bg-white px-3 py-2.5 text-sm" value={orderStatus} onChange={(e) => setOrderStatus(e.target.value)}>{["All", "Pending", "Processing", "Shipped", "Delivered", "Cancelled"].map(st => <option key={st} value={st}>{st}</option>)}</select>
          </div>
          {d.orders.filter(o => (orderStatus === "All" || o.status === orderStatus) && (!orderQ || `#${o.id} ${o.customerName} ${o.email} ${o.createdAt}`.toLowerCase().includes(orderQ.toLowerCase()))).length === 0 && <p className="mt-4 text-sm text-neutral-600">No orders match.</p>}
          {d.orders.filter(o => (orderStatus === "All" || o.status === orderStatus) && (!orderQ || `#${o.id} ${o.customerName} ${o.email} ${o.createdAt}`.toLowerCase().includes(orderQ.toLowerCase()))).map((o) => {
            let items: { name: string; qty: number; price: number; color?: string; size?: string }[] = []; try { items = JSON.parse(o.items) as typeof items; } catch { items = []; }
            const open = orderDetail === o.id;
            return (
            <div key={o.id} className="mb-2 border border-black/10 bg-[#fffdf9] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <button aria-label={`Order ${o.id} detail`} className="min-w-0 flex-1 text-left" onClick={() => { setOrderDetail(open ? null : o.id); if (!o.viewedByAdmin) markViewed.mutate({ kind: "order", id: o.id }); }}>
                  <p className="text-sm font-medium">#{o.id} — {o.customerName} ({o.email}) {!o.viewedByAdmin && <span className="bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">NEW</span>}</p>
                  <p className="text-xs text-neutral-500">{new Date(o.createdAt).toLocaleString("fr-FR")} · {o.paymentMethod || "—"} · {o.deliveryOption || "—"}</p>
                </button>
                <p className="text-sm">{fmt(o.total)}</p>
                <select aria-label={`Order ${o.id} status`} className="border border-black/30 px-2 py-2 text-sm" value={["Pending", "Processing", "Shipped", "Delivered", "Cancelled"].includes(o.status) ? o.status : "Pending"} onChange={(e) => updOrder.mutate({ id: o.id, status: e.target.value })}>
                  {["Pending", "Processing", "Shipped", "Delivered", "Cancelled"].map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              {open && <div className="mt-3 border-t border-black/10 pt-3 text-sm">
                {items.map((it, i) => <p key={i} className="py-0.5">{it.qty} × {it.name}{it.color ? ` — ${it.color}` : ""}{it.size ? ` · ${it.size}` : ""} — {fmt(it.price * it.qty)}</p>)}
                <p className="mt-2 text-neutral-600">Address: {o.address || "—"}</p>
                <p className="text-neutral-600">Payment: {o.paymentMethod || "—"} (demo) · Delivery: {o.deliveryOption || "—"} · Status timeline: Pending → Processing → Shipped → Delivered (current: {o.status})</p>
              </div>}
            </div> );
          })}
        </div>
      )}

      {tab === "Customers" && d && (
        <div className="mt-6">
          <input aria-label="Search customers" className="w-full max-w-md border border-black/25 bg-white px-3 py-2.5 text-sm" placeholder="Search by name or email…" value={custQ} onChange={(e) => setCustQ(e.target.value)} />
          <div className="mt-4">
          {d.users.filter(u => !custQ || `${u.name} ${u.email}`.toLowerCase().includes(custQ.toLowerCase())).length === 0 && <p className="text-sm text-neutral-600">No registered customers match.</p>}
          {d.users.filter(u => !custQ || `${u.name} ${u.email}`.toLowerCase().includes(custQ.toLowerCase())).map((u) => {
            const open = custDetail === u.id; const uOrders = d.orders.filter(o => o.email.toLowerCase() === u.email.toLowerCase());
            return (
            <div key={u.id} className="mb-2 border border-black/10 bg-[#fffdf9] p-4">
              <div className="flex flex-wrap items-center gap-3">
                <button aria-label={`Customer ${u.email} detail`} className="min-w-0 flex-1 text-left text-sm" onClick={() => { setCustDetail(open ? null : u.id); if (!u.viewedByAdmin) markViewed.mutate({ kind: "user", id: u.id }); }}>
                  {u.name} — {u.email} {!u.viewedByAdmin && <span className="bg-black px-1.5 py-0.5 text-[10px] font-bold text-white">NEW</span>} {u.disabled ? <span className="border border-red-800 px-1.5 py-0.5 text-[10px] font-bold text-red-800">DISABLED</span> : null}
                  <span className="block text-xs text-neutral-500">Joined {new Date(u.createdAt).toLocaleDateString("fr-FR")} · {u.totalOrders} orders · {fmt(u.totalSpent)} spent</span>
                </button>
                <button aria-label={`${u.disabled ? "Enable" : "Disable"} account ${u.email}`} className="border border-black px-3 py-1.5 text-[11px] uppercase tracking-wider" onClick={() => setDisabled.mutate({ id: u.id, disabled: !u.disabled })}>{u.disabled ? "Enable" : "Disable"}</button>
                {confirmDelete === u.id ? <>
                  <span className="text-xs">Delete this account?</span>
                  <button aria-label={`Confirm delete account ${u.email}`} className="border border-red-800 px-3 py-1.5 text-[11px] uppercase tracking-wider text-red-800" onClick={() => delUser.mutate(u.id)}>Confirm delete</button>
                  <button aria-label="Cancel delete account" className="border border-black px-3 py-1.5 text-[11px] uppercase tracking-wider" onClick={() => setConfirmDelete(null)}>Cancel</button>
                </> : <button aria-label={`Delete account ${u.email}`} className="border border-red-800 px-3 py-1.5 text-[11px] uppercase tracking-wider text-red-800" onClick={() => setConfirmDelete(u.id)}>Delete</button>}
              </div>
              {open && <div className="mt-3 border-t border-black/10 pt-3 text-sm">
                {uOrders.length === 0 && <p className="text-neutral-600">No orders yet.</p>}
                {uOrders.map(o => <p key={o.id} className="py-0.5">#{o.id} — {fmt(o.total)} — {o.status} · {o.address || "No address recorded"}</p>)}
              </div>}
            </div> );
          })}
          </div>
          {d.notify.length > 0 && <h3 className="mt-8 text-xs font-semibold uppercase tracking-[0.25em]">Notify-Me requests</h3>}
          {d.notify.map((n) => <div key={n.id} className="mt-2 border border-black/10 bg-[#fffdf9] p-4 text-sm">{n.productName} — {n.email}</div>)}
          {d.returns.length > 0 && <h3 className="mt-8 text-xs font-semibold uppercase tracking-[0.25em]">Return requests</h3>}
          {d.returns.map((r) => <div key={r.id} className="mt-2 border border-black/10 bg-[#fffdf9] p-4 text-sm">Order #{r.orderId} — {r.email} — {r.status} — {r.reason}</div>)}
        </div>
      )}

      {tab === "Sales" && d && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="border border-black/10 bg-[#fffdf9] p-5"><h3 className="text-xs font-semibold uppercase tracking-[0.25em]">Sales by day</h3><p className="mt-2 text-sm font-medium">Total revenue (excl. cancelled): {fmt(d.stats.revenue)}</p>{d.salesByDay.length === 0 && <p className="mt-2 text-sm text-neutral-600">No sales yet.</p>}{d.salesByDay.map(v => <p key={v.day} className="mt-1.5 flex justify-between text-sm"><span>{v.day} · {v.orders} order{v.orders === 1 ? "" : "s"}</span><span>{fmt(v.total)}</span></p>)}<p className="mt-3 text-xs text-neutral-500">Weekly total (last 7 days): {fmt(d.salesByDay.filter(v => Date.now() - new Date(v.day).getTime() < 7 * 24 * 3600 * 1000).reduce((sum, v) => sum + v.total, 0))}</p></div>
          <div className="border border-black/10 bg-[#fffdf9] p-5"><h3 className="text-xs font-semibold uppercase tracking-[0.25em]">Sales by category</h3>{d.salesByCategory.length === 0 && <p className="mt-2 text-sm text-neutral-600">No sales yet.</p>}{d.salesByCategory.map(v => <p key={v.category} className="mt-1.5 flex justify-between text-sm"><span>{v.category} · {v.qty} items</span><span>{fmt(v.total)}</span></p>)}</div>
          <div className="border border-black/10 bg-[#fffdf9] p-5 lg:col-span-2"><h3 className="text-xs font-semibold uppercase tracking-[0.25em]">Sales by product</h3>{d.salesByProduct.length === 0 && <p className="mt-2 text-sm text-neutral-600">No sales yet.</p>}{d.salesByProduct.map(v => <p key={v.name} className="mt-1.5 flex justify-between text-sm"><span>{v.name} × {v.qty}</span><span>{fmt(v.total)}</span></p>)}</div>
        </div>
      )}

      {tab === "Navigation" && (
        <div className="mt-6 max-w-3xl">
          <p className="text-sm text-neutral-600">Edit the mega-menu: change a top label or its left-image caption, set where it leads (destination category key), or hide it. Changes apply to the desktop mega menu and the mobile drawer immediately on this device.</p>
          {MEGA_RAW.map(e => { const ov = navOverrides[e.key] ?? {}; return (
            <div key={e.key} className="mt-3 grid gap-2 border border-black/10 bg-[#fffdf9] p-4 sm:grid-cols-2">
              <label className="text-xs uppercase tracking-[0.18em]">Label ({e.key})<input aria-label={`Nav label ${e.key}`} className={inputCls + " mt-1"} value={ov.label ?? e.label} onChange={(ev) => setNavOverrides({ ...navOverrides, [e.key]: { ...ov, label: ev.target.value } })} /></label>
              <label className="text-xs uppercase tracking-[0.18em]">Image caption<input aria-label={`Nav caption ${e.key}`} className={inputCls + " mt-1"} value={ov.caption ?? e.caption} onChange={(ev) => setNavOverrides({ ...navOverrides, [e.key]: { ...ov, caption: ev.target.value } })} /></label>
              <label className="text-xs uppercase tracking-[0.18em]">Destination (category key)<input aria-label={`Nav destination ${e.key}`} className={inputCls + " mt-1"} value={ov.dest ?? e.key} onChange={(ev) => setNavOverrides({ ...navOverrides, [e.key]: { ...ov, dest: ev.target.value } })} /></label>
              <label className="flex items-end gap-2 pb-1 text-sm"><input type="checkbox" aria-label={`Hide nav ${e.key}`} checked={!!ov.hidden} onChange={(ev) => setNavOverrides({ ...navOverrides, [e.key]: { ...ov, hidden: ev.target.checked } })} className="h-5 w-5 accent-black" /> Hide from navigation</label>
            </div> ); })}
          <button aria-label="Reset navigation" className="mt-4 border border-black px-6 py-2.5 text-[11px] uppercase tracking-[0.2em]" onClick={() => setNavOverrides({})}>Reset navigation to Hermès defaults</button>
        </div>
      )}

      {tab === "Newsletter" && d && (
        <div className="mt-6">
          {d.newsletter.length === 0 && <p className="text-sm text-neutral-600">No subscribers yet. Emails collected from the footer newsletter form appear here.</p>}
          {d.newsletter.map((n) => <div key={n.id} className="mb-2 border border-black/10 bg-[#fffdf9] p-4 text-sm">{n.email}</div>)}
        </div>
      )}

      {tab === "Chat" && (
        <AdminChat email={adminEmail} password={pw} sessionToken={adminSession} contact={d?.contact ?? []} />
      )}

      {tab === "Offers" && (() => {
        const cats = Array.from(new Set(products.map((x) => x.category))).sort();
        const now = Date.now();
        const status = !offer.enabled ? "OFF" : offer.startsAt && now < new Date(offer.startsAt).getTime() ? "Scheduled — starts " + new Date(offer.startsAt).toLocaleString() : offer.endsAt && now > new Date(offer.endsAt).getTime() ? "Expired — ended " + new Date(offer.endsAt).toLocaleString() : "LIVE on the storefront now";
        const example = products.find((x) => offer.scope === "all" || x.category === offer.category);
        return (
        <form className="mt-6 grid max-w-3xl gap-3" onSubmit={(e) => { e.preventDefault(); saveOffer.mutate(); }}>
          <div className="border border-black/15 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.22em]">Offer / Discount</p>
                <p className="mt-1 text-sm text-neutral-600">Status: <span className="font-semibold">{status}</span>. Turn it on, set the discount, save — prices, badges, banner, cart and checkout update on the storefront.</p>
              </div>
              <button type="button" aria-label="Toggle offer on or off" aria-pressed={offer.enabled} onClick={() => setOffer({ ...offer, enabled: !offer.enabled })} className={`relative h-8 w-16 shrink-0 rounded-full transition-colors ${offer.enabled ? "bg-[#14532d]" : "bg-neutral-300"}`}>
                <span className={`absolute top-1 h-6 w-6 rounded-full bg-white shadow transition-all ${offer.enabled ? "left-9" : "left-1"}`} />
                <span className={`absolute inset-y-0 flex items-center text-[10px] font-bold uppercase ${offer.enabled ? "left-2 text-white" : "right-2 text-neutral-600"}`}>{offer.enabled ? "On" : "Off"}</span>
              </button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" aria-label="Christmas offer preset" className="border border-[#14532d] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#14532d]" onClick={() => { const y = new Date().getFullYear(); setOffer({ ...offer, enabled: true, title: "Offre de Noël", message: "-20% sur tout le site", type: "percent", value: 20, scope: "all", category: "", code: "NOEL20", startsAt: `${y}-12-01T00:00`, endsAt: `${y}-12-26T23:59`, banner: true, bannerColor: "#14532d", countdown: true }); setMsg("Christmas preset filled — check the dates and value, then press Save offer."); }}>Christmas preset</button>
              <button type="button" aria-label="Sale offer preset" className="border border-black px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em]" onClick={() => setOffer({ ...offer, enabled: true, title: "Soldes", message: "-30% sur une sélection", type: "percent", value: 30, code: "", banner: true, bannerColor: "#7f1d1d", countdown: false })}>Sale preset</button>
              <button type="button" aria-label="Free shipping preset" className="border border-black px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.18em]" onClick={() => setOffer({ ...offer, enabled: true, title: "Livraison offerte", message: "Sur toutes les commandes", type: "freeShipping", code: "", banner: true, bannerColor: "#191919", countdown: false })}>Free shipping preset</button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.2em]">Offer title (shown to customers)<input aria-label="Offer title" className={inputCls + " mt-1"} placeholder="Offre de Noël" value={offer.title} onChange={(e) => setOffer({ ...offer, title: e.target.value })} /></label>
            <label className="text-xs uppercase tracking-[0.2em]">Banner message<input aria-label="Offer banner message" className={inputCls + " mt-1"} placeholder="-20% sur tout le site" value={offer.message} onChange={(e) => setOffer({ ...offer, message: e.target.value })} /></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs uppercase tracking-[0.2em]">Discount type
              <select aria-label="Offer discount type" className={inputCls + " mt-1"} value={offer.type} onChange={(e) => setOffer({ ...offer, type: e.target.value as OfferCfg["type"] })}>
                <option value="percent">Percentage off (%)</option>
                <option value="fixed">Fixed amount off (€ per product)</option>
                <option value="freeShipping">Free shipping</option>
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.2em]">{offer.type === "percent" ? "Percent off" : "Amount off (€)"}<input aria-label="Offer value" type="number" min={0} max={offer.type === "percent" ? 90 : undefined} className={inputCls + " mt-1"} value={offer.value} disabled={offer.type === "freeShipping"} onChange={(e) => setOffer({ ...offer, value: Math.max(0, Number(e.target.value) || 0) })} /></label>
            <label className="text-xs uppercase tracking-[0.2em]">Promo code (empty = automatic)<input aria-label="Offer promo code" className={inputCls + " mt-1 uppercase"} placeholder="NOEL20" value={offer.code} onChange={(e) => setOffer({ ...offer, code: e.target.value.toUpperCase().replace(/\s+/g, "") })} /></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.2em]">Applies to
              <select aria-label="Offer scope" className={inputCls + " mt-1"} value={offer.scope} onChange={(e) => setOffer({ ...offer, scope: e.target.value as OfferCfg["scope"] })}>
                <option value="all">All products</option>
                <option value="category">One category only</option>
              </select>
            </label>
            <label className="text-xs uppercase tracking-[0.2em]">Category
              <select aria-label="Offer category" className={inputCls + " mt-1"} value={offer.category} disabled={offer.scope !== "category"} onChange={(e) => setOffer({ ...offer, category: e.target.value })}>
                <option value="">Select category…</option>
                {cats.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.2em]">Starts (empty = immediately)<input aria-label="Offer start date" type="datetime-local" className={inputCls + " mt-1"} value={offer.startsAt} onChange={(e) => setOffer({ ...offer, startsAt: e.target.value })} /></label>
            <label className="text-xs uppercase tracking-[0.2em]">Ends (empty = no end date)<input aria-label="Offer end date" type="datetime-local" className={inputCls + " mt-1"} value={offer.endsAt} onChange={(e) => setOffer({ ...offer, endsAt: e.target.value })} /></label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.2em]">Banner colour
              <select aria-label="Offer banner colour" className={inputCls + " mt-1"} value={offer.bannerColor} onChange={(e) => setOffer({ ...offer, bannerColor: e.target.value })}>
                <option value="#191919">Black</option>
                <option value="#14532d">Christmas green</option>
                <option value="#7f1d1d">Bordeaux red</option>
                <option value="#b45309">Hermès orange (dark)</option>
                <option value="#1e3a5f">Midnight blue</option>
              </select>
            </label>
            <div className="flex flex-col justify-end gap-2 pb-1">
              <label className="flex items-center gap-2 text-xs uppercase tracking-[0.2em]"><input aria-label="Offer banner enabled" type="checkbox" checked={offer.banner} onChange={(e) => setOffer({ ...offer, banner: e.target.checked })} /> Show top banner</label>
              <label className="flex items-center gap-2 text-xs uppercase tracking-[0.2em]"><input aria-label="Offer countdown enabled" type="checkbox" checked={offer.countdown} onChange={(e) => setOffer({ ...offer, countdown: e.target.checked })} /> Countdown timer in banner</label>
            </div>
          </div>
          <div className="border border-black/15 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em]">Preview</p>
            <div className="mt-3 overflow-hidden border border-black/10">
              {offer.banner && <OfferBanner offer={offer} onClose={() => {}} />}
              <div className="bg-[#fcf7f1] px-4 py-3 text-sm">
                {example ? <>{example.name} — {offer.type === "freeShipping" ? <>{fmt(example.price)} <span className="font-semibold text-[#b3261e]">+ livraison offerte</span></> : <><span className="font-semibold text-[#b3261e]">{fmt(offerUnitPrice(offer, example.price))}</span> <span className="text-neutral-500 line-through">{fmt(example.price)}</span> <span className="font-semibold text-[#b3261e]">{offerBadgeText(offer)}</span></>}</> : "No product in the selected category."}
              </div>
            </div>
            <p className="mt-2 text-xs leading-5 text-neutral-500">With a promo code, customers see the badge and banner, and the discount applies after they enter the code in the cart. Without a code it applies automatically everywhere. Dates switch the offer on/off by themselves.</p>
          </div>
          <p className="text-xs leading-5 text-neutral-500">Admin changes are saved in this browser only (localStorage) — there is no working backend, so they do not carry to another device or browser, and clearing browser data wipes them.</p>
          <button aria-label="Save offer" type="submit" className="bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white">{saveOffer.isPending ? "Saving…" : offer.enabled ? "Save offer (ON)" : "Save offer (OFF)"}</button>
        </form>
        );
      })()}
      {tab === "Theme & Settings" && (
        <form className="mt-6 grid max-w-3xl gap-3" onSubmit={(e) => { e.preventDefault(); saveSettings.mutate(); }}>
          <div className="border border-black/15 bg-white p-4">
            <p className="text-xs font-semibold uppercase tracking-[0.22em]">Logo</p>
            <p className="mt-1 text-sm text-neutral-600">The header shows the carriage emblem + store name by default. Upload your own logo image to replace the emblem, and choose what the header displays. Changes go live on the storefront as soon as you save.</p>
            <div className="mt-3 flex flex-wrap items-center gap-4">
              <div className="flex h-20 min-w-36 items-center justify-center border border-black/15 bg-[#fcf7f1] px-3">
                {stg.logoUrl ? <img src={stg.logoUrl} alt="Current store logo" className="max-h-16 w-auto object-contain" /> : <HermesLogo settings={stg} variant="compact" />}
              </div>
              <div className="space-y-2">
                <label className="block text-xs uppercase tracking-[0.18em]">Display
                  <select aria-label="Logo display mode" className={inputCls + " mt-1"} value={stg.logoMode} onChange={(e) => setStg({ ...stg, logoMode: e.target.value })}>
                    <option value="both">Logo + Name</option>
                    <option value="logo">Logo only</option>
                    <option value="name">Name only</option>
                  </select>
                </label>
                <label className="inline-block cursor-pointer border border-black px-4 py-2 text-[11px] uppercase tracking-[0.18em]">
                  {logoUploading ? "Uploading…" : "Upload / replace logo image"}
                  <input aria-label="Upload logo image" type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="hidden" onChange={async (e) => {
                    const f = e.target.files?.[0]; e.target.value = "";
                    if (!f) return;
                    setLogoUploading(true);
                    try { const f64 = await fileToBase64(f); const r = await api.adminUploadLogo({ email: adminEmail, password: pw, sessionToken: adminSession, dataBase64: f64.dataBase64, mimeType: f64.mimeType || f.type || "image/png", clear: false }); if (r.ok) { setStg(s => ({ ...s, logoUrl: r.logoUrl })); setMsg("Logo image uploaded — press “Save settings & theme” to keep the display mode, the image itself is already live."); qc.invalidateQueries({ queryKey: ["storefront"] }); } else setMsg("Logo upload failed — please use a PNG, JPG, WebP or SVG under 5 MB."); } catch { setMsg("Logo upload failed."); }
                    setLogoUploading(false);
                  }} />
                </label>
                {stg.logoUrl && <button aria-label="Remove logo image" type="button" className="ml-2 border border-red-800 px-4 py-2 text-[11px] uppercase tracking-[0.18em] text-red-800" onClick={async () => { const r = await api.adminUploadLogo({ email: adminEmail, password: pw, sessionToken: adminSession, dataBase64: "", mimeType: "image/png", clear: true }); if (r.ok) { setStg(s => ({ ...s, logoUrl: "" })); setMsg("Logo image removed — the default carriage emblem is shown again."); qc.invalidateQueries({ queryKey: ["storefront"] }); } }}>Remove logo image</button>}
              </div>
            </div>
          </div>
          <label className="text-xs uppercase tracking-[0.2em]">Store name<input aria-label="Setting store name" className={inputCls + " mt-1"} value={stg.storeName} onChange={(e) => setStg({ ...stg, storeName: e.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.2em]">Phone<input aria-label="Setting phone" className={inputCls + " mt-1"} value={stg.phone} onChange={(e) => setStg({ ...stg, phone: e.target.value })} /></label>
            <label className="text-xs uppercase tracking-[0.2em]">Service hours<input aria-label="Setting service hours" className={inputCls + " mt-1"} value={stg.serviceHours} onChange={(e) => setStg({ ...stg, serviceHours: e.target.value })} /></label>
          </div>
          <label className="text-xs uppercase tracking-[0.2em]">Homepage hero headline<input aria-label="Setting hero title" className={inputCls + " mt-1"} value={stg.heroTitle} onChange={(e) => setStg({ ...stg, heroTitle: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Homepage hero text<textarea aria-label="Setting hero text" className={inputCls + " mt-1"} rows={3} value={stg.heroText} onChange={(e) => setStg({ ...stg, heroText: e.target.value })} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs uppercase tracking-[0.2em]">Theme background colour<input aria-label="Setting background colour" className={inputCls + " mt-1"} value={stg.bgColor} onChange={(e) => setStg({ ...stg, bgColor: e.target.value })} /></label>
            <label className="text-xs uppercase tracking-[0.2em]">Default ship-to country<input aria-label="Setting ship to" className={inputCls + " mt-1"} value={stg.shipTo} onChange={(e) => setStg({ ...stg, shipTo: e.target.value })} /></label>
          </div>
          <label className="text-xs uppercase tracking-[0.2em]">Delivery text<textarea aria-label="Setting delivery text" className={inputCls + " mt-1"} rows={3} value={stg.deliveryText} onChange={(e) => setStg({ ...stg, deliveryText: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Returns text<textarea aria-label="Setting returns text" className={inputCls + " mt-1"} rows={2} value={stg.returnsText} onChange={(e) => setStg({ ...stg, returnsText: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Payment methods<input aria-label="Setting payment methods" className={inputCls + " mt-1"} value={stg.paymentMethods} onChange={(e) => setStg({ ...stg, paymentMethods: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Flagship store address<input aria-label="Setting flagship store" className={inputCls + " mt-1"} value={stg.flagshipStore} onChange={(e) => setStg({ ...stg, flagshipStore: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Ship-to countries (comma separated)<input aria-label="Setting ship-to countries" className={inputCls + " mt-1"} value={stg.shipToCountries} onChange={(e) => setStg({ ...stg, shipToCountries: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Newsletter text<textarea aria-label="Setting newsletter text" className={inputCls + " mt-1"} rows={2} value={stg.newsletterText} onChange={(e) => setStg({ ...stg, newsletterText: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Newsletter success message<input aria-label="Setting newsletter success" className={inputCls + " mt-1"} value={stg.newsletterSuccess} onChange={(e) => setStg({ ...stg, newsletterSuccess: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Copyright line<input aria-label="Setting copyright text" className={inputCls + " mt-1"} value={stg.copyrightText} onChange={(e) => setStg({ ...stg, copyrightText: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Service strip — delivery text<textarea aria-label="Setting service delivery body" className={inputCls + " mt-1"} rows={2} value={stg.serviceDeliveryBody} onChange={(e) => setStg({ ...stg, serviceDeliveryBody: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Service strip — returns text<textarea aria-label="Setting service returns body" className={inputCls + " mt-1"} rows={2} value={stg.serviceReturnsBody} onChange={(e) => setStg({ ...stg, serviceReturnsBody: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Service strip — payment text<textarea aria-label="Setting service payment body" className={inputCls + " mt-1"} rows={2} value={stg.servicePaymentBody} onChange={(e) => setStg({ ...stg, servicePaymentBody: e.target.value })} /></label>
          <label className="text-xs uppercase tracking-[0.2em]">Chat welcome message<textarea aria-label="Setting chat welcome" className={inputCls + " mt-1"} rows={2} value={stg.chatWelcome} onChange={(e) => setStg({ ...stg, chatWelcome: e.target.value })} /></label>
          <label className="flex items-center gap-2 text-xs uppercase tracking-[0.2em]"><input aria-label="Setting chat enabled" type="checkbox" checked={stg.chatEnabled} onChange={(e) => setStg({ ...stg, chatEnabled: e.target.checked })} /> Chat bubble enabled</label>
          {(() => {
            let mode = "fr";
            try { mode = localStorage.getItem("hlx-locale") || "fr"; } catch { mode = "fr"; }
            const isUS = mode === "us";
            return (
              <div className="border border-black/15 bg-white p-4">
                <p className="text-xs uppercase tracking-[0.2em]">Language &amp; Region</p>
                <p className="mt-1 text-sm text-neutral-600">Current language: {isUS ? "United States" : "France"}</p>
                <div className="mt-3 flex gap-3">
                  <button type="button" aria-label="Switch language to France" disabled={!isUS} onClick={() => (window as any).__hermesSetLocale("fr")} className={isUS ? "border border-black px-6 py-2.5 text-[11px] uppercase tracking-[0.2em]" : "bg-black px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60"}>France</button>
                  <button type="button" aria-label="Switch language to United States" disabled={isUS} onClick={() => (window as any).__hermesSetLocale("us")} className={isUS ? "bg-black px-6 py-2.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-white disabled:opacity-60" : "border border-black px-6 py-2.5 text-[11px] uppercase tracking-[0.2em]"}>United States</button>
                </div>
                <p className="mt-3 text-xs leading-5 text-neutral-500">Switching the language changes this store in your browser only — other visitors still see the default language (Français). Switching empties the cart, because products and prices differ between the two catalogues. To change the default language for everyone, ask the assistant — it needs a code update, the panel cannot do it.</p>
              </div>
            );
          })()}
          <p className="text-xs leading-5 text-neutral-500">Admin changes are saved in this browser only (localStorage) — there is no working backend, so they do not carry to another device or browser, and clearing browser data wipes them.</p>
          <button aria-label="Save settings" type="submit" className="bg-black py-3.5 text-[11px] font-semibold uppercase tracking-[0.25em] text-white">{saveSettings.isPending ? "Saving…" : "Save settings & theme"}</button>
        </form>
      )}
    </div>
  );
}

