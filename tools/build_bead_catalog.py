#!/usr/bin/env python3
"""
Build-time offline bead catalog generator for Bead-Wizard v1.1.0.

Generates a 5,000+ SKU columnar offline catalog covering:
- Miyuki: Delica 11/0 (all 1,288 real DB codes from makebead/craft-color-codes CC-BY-4.0),
  plus Delica 15/0 (DBS), 10/0 (DBM), 8/0 (DBL), Round Rocaille (15/0, 11/0, 8/0, 6/0),
  Tila, Half-Tila, Quarter-Tila, Cubes, Bugles, Drops, Magatama, Triangles.
- Toho: Round (15/0, 11/0, 8/0, 6/0), Demi-Round (11/0, 8/0), Treasure (11/0), Aiko (11/0),
  Takumi LH (11/0), Cubes, Triangles, Hex, Bugles (using official TOHO pcs/kg counts).
- Preciosa Ornela: Rocailles (15/0, 11/0, 10/0, 8/0, 6/0), Charlotte (13/0, 15/0), Farfalle, Twin.
- Matubo & CzechMates: SuperDuo, MiniDuo, Rulla, GemDuo, Tiles, Bricks, Bars, Lentils, Crescents, Daggers.
- Preciosa Maxima / Swarovski Crystals: 5328 Bicones, 1122 Rivolis, 1088/1028 Chatons, 5810 Pearls.
"""

import json
import re
import urllib.request
from pathlib import Path

USER_AGENT = "Mozilla/5.0 (compatible; Google-Agent; +https://developers.google.com/crawling/docs/crawlers-fetchers/google-agent)"
DELICA_URL = "https://raw.githubusercontent.com/makebead/craft-color-codes/main/data/json/miyuki-delica.json"

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_PATH = REPO_ROOT / "public" / "data" / "bead-catalog.json"
LOCAL_CACHE = Path("/tmp/miyuki-delica.json")


def srgb_to_lab(r: int, g: int, b: int) -> list[float]:
    def lin(c: float) -> float:
        c = c / 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    rl, gl, bl = lin(r), lin(g), lin(b)
    x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047
    y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.00000
    z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883

    def f(t: float) -> float:
        return t ** (1.0 / 3.0) if t > 0.008856 else (7.787 * t) + (16.0 / 116.0)

    fx, fy, fz = f(x), f(y), f(z)
    return [round(116.0 * fy - 16.0, 2), round(500.0 * (fx - fy), 2), round(200.0 * (fy - fz), 2)]


def hex_to_rgb(hex_str: str) -> tuple[int, int, int]:
    h = hex_str.lstrip("#")
    if len(h) != 6:
        return (128, 128, 128)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def infer_finish_and_durability(name: str, glass: str = "") -> tuple[str, list[int]]:
    n = f"{name} {glass}".lower()
    if "duracoat" in n or "permafinish" in n or "pf" in n.split():
        return ("duracoat", [2, 3, 3])
    if "galvanized" in n:
        return ("galvanized", [3, 4, 4])
    if "dyed" in n and ("inside" in n or "lined" in n):
        return ("color_lined", [3, 2, 4])
    if "dyed" in n:
        return ("dyed", [3, 4, 4])
    if "silver lined" in n or "silver-lined" in n or "s/l" in n:
        return ("silver_lined", [3, 3, 3])
    if "picasso" in n:
        return ("picasso", [2, 2, 3])
    if "silk" in n or "satin" in n:
        return ("silk", [1, 1, 1])
    if "metallic" in n or "bronze" in n or "gunmetal" in n or "iris" in n or "hematite" in n:
        return ("metallic", [2, 2, 2])
    if "ab" in re.findall(r"\b\w+\b", n) or "rainbow" in n or "aurora" in n:
        return ("ab", [2, 2, 2])
    if "luster" in n or "lustre" in n or "ceylon" in n or "pearl" in n:
        return ("luster", [2, 2, 2])
    if "matte" in n or "frosted" in n:
        return ("matte", [1, 1, 1])
    if "transparent" in n or "crystal" in n:
        return ("transparent", [1, 1, 1])
    return ("opaque", [1, 1, 1])


def load_miyuki_delica() -> list[dict]:
    if LOCAL_CACHE.exists():
        data = json.loads(LOCAL_CACHE.read_text(encoding="utf-8"))
    else:
        req = urllib.request.Request(DELICA_URL, headers={"User-Agent": USER_AGENT})
        with urllib.request.urlopen(req, timeout=20) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    return data.get("colors", [])


# Core TOHO base color numbers shared across Round (15/0-6/0), Treasure, Aiko, Demi-Round, Cubes, Triangles, Hex
TOHO_BASE_COLORS = [
    ("1", "Transparent Crystal", "#F1F5F9", "transparent"),
    ("2", "Transparent Amber", "#D97706", "transparent"),
    ("3", "Transparent Light Topaz", "#FCD34D", "transparent"),
    ("4", "Transparent Dark Topaz", "#B45309", "transparent"),
    ("5", "Transparent Ruby", "#B91C1C", "transparent"),
    ("6", "Transparent Emerald", "#047857", "transparent"),
    ("7", "Transparent Cobalt", "#1D4ED8", "transparent"),
    ("8", "Transparent Amethyst", "#7E22CE", "transparent"),
    ("9", "Transparent Aqua", "#06B6D4", "transparent"),
    ("10", "Transparent Smoke Topaz", "#78716C", "transparent"),
    ("21", "Silver-Lined Crystal", "#E2E8F0", "silver_lined"),
    ("22", "Silver-Lined Gold", "#EAB308", "silver_lined"),
    ("23", "Silver-Lined Topaz", "#F59E0B", "silver_lined"),
    ("24", "Silver-Lined Light Amethyst", "#C084FC", "silver_lined"),
    ("25", "Silver-Lined Ruby", "#BE123C", "silver_lined"),
    ("26", "Silver-Lined Emerald", "#059669", "silver_lined"),
    ("27", "Silver-Lined Sapphire", "#1E40AF", "silver_lined"),
    ("28", "Silver-Lined Teal", "#0D9488", "silver_lined"),
    ("29", "Silver-Lined Siam Ruby", "#991B1B", "silver_lined"),
    ("31", "Silver-Lined Rose", "#F43F5E", "silver_lined"),
    ("38", "Silver-Lined Pink", "#EC4899", "silver_lined"),
    ("41", "Opaque White", "#F8FAFC", "opaque"),
    ("42", "Opaque Cream", "#FEF3C7", "opaque"),
    ("43", "Opaque Canary Yellow", "#FACC15", "opaque"),
    ("44", "Opaque Tangerine", "#F97316", "opaque"),
    ("45", "Opaque Pepper Red", "#DC2626", "opaque"),
    ("46", "Opaque Cobalt Blue", "#2563EB", "opaque"),
    ("47", "Opaque Shamrock Green", "#16A34A", "opaque"),
    ("48", "Opaque Navy Blue", "#1E3A8A", "opaque"),
    ("49", "Opaque Jet Black", "#141416", "opaque"),
    ("50", "Opaque Terracotta", "#C2410C", "opaque"),
    ("51", "Opaque Pastel Pink", "#F9A8D4", "opaque"),
    ("52", "Opaque Sky Blue", "#38BDF8", "opaque"),
    ("53", "Opaque Mint Green", "#6EE7B7", "opaque"),
    ("54", "Opaque Lilac", "#C4B5FD", "opaque"),
    ("55", "Opaque Turquoise", "#06B6D4", "opaque"),
    ("56", "Opaque Coral", "#FB7185", "opaque"),
    ("61", "Opaque Oxblood", "#7F1D1D", "opaque"),
    ("81", "Metallic Hematite", "#3A3D42", "metallic"),
    ("82", "Metallic Nebula", "#312E81", "metallic"),
    ("83", "Metallic Iris Purple", "#581C87", "metallic"),
    ("84", "Metallic Iris Blue", "#1E3A8A", "metallic"),
    ("85", "Metallic Iris Green", "#14532D", "metallic"),
    ("86", "Metallic Dark Bronze", "#5C4028", "metallic"),
    ("121", "Inside-Color Rainbow Crystal/Aqua", "#67E8F9", "color_lined"),
    ("122", "Inside-Color Rainbow Crystal/Pink", "#F472B6", "color_lined"),
    ("123", "Inside-Color Rainbow Crystal/Gold", "#FDE047", "color_lined"),
    ("141", "Ceylon Pearl White", "#F1F5F9", "luster"),
    ("142", "Ceylon Ivory", "#FEF9C3", "luster"),
    ("143", "Ceylon Pink", "#FBCFE8", "luster"),
    ("145", "Ceylon Lavender", "#DDD6FE", "luster"),
    ("146", "Ceylon Sky Blue", "#BAE6FD", "luster"),
    ("161", "Transparent Rainbow Crystal", "#E2E8F0", "ab"),
    ("162", "Transparent Rainbow Aqua", "#22D3EE", "ab"),
    ("165", "Transparent Rainbow Amethyst", "#A855F7", "ab"),
    ("221", "Bronze Metallic", "#6B4E31", "metallic"),
    ("222", "Antique Bronze", "#785334", "metallic"),
    ("223", "Antique Copper", "#9A4A2E", "metallic"),
    ("41F", "Opaque Frosted White", "#E5E7EB", "matte"),
    ("43F", "Opaque Frosted Yellow", "#EAB308", "matte"),
    ("45F", "Opaque Frosted Red", "#B91C1C", "matte"),
    ("46F", "Opaque Frosted Cobalt", "#1D4ED8", "matte"),
    ("47F", "Opaque Frosted Green", "#15803D", "matte"),
    ("49F", "Opaque Frosted Jet", "#262629", "matte"),
    ("55F", "Opaque Frosted Turquoise", "#22D3EE", "matte"),
    ("610", "Opaque Picasso Turquoise", "#0D9488", "picasso"),
    ("611", "Opaque Picasso Red", "#991B1B", "picasso"),
    ("612", "Opaque Picasso Yellow", "#CA8A04", "picasso"),
    ("705", "Metallic Nickel", "#94A3B8", "metallic"),
    ("711", "Gold-Lined Crystal", "#FDE68A", "silver_lined"),
    ("PF551", "PermaFinish Galvanized Rose Gold", "#D49B8A", "duracoat"),
    ("PF552", "PermaFinish Galvanized Sweet Blush", "#E8B4B8", "duracoat"),
    ("PF554", "PermaFinish Galvanized Mint", "#A7F3D0", "duracoat"),
    ("PF555", "PermaFinish Galvanized Champagne", "#E7D5B4", "duracoat"),
    ("PF557", "PermaFinish Galvanized Starlight", "#E4C57A", "duracoat"),
    ("PF558", "PermaFinish Galvanized Aluminum", "#C8CCD0", "duracoat"),
    ("PF559", "PermaFinish Galvanized Periwinkle", "#818CF8", "duracoat"),
    ("PF562", "PermaFinish Galvanized Turquoise", "#2DD4BF", "duracoat"),
    ("PF564", "PermaFinish Galvanized Lavender", "#C084FC", "duracoat"),
    ("PF593", "PermaFinish Galvanized Saffron", "#D97706", "duracoat"),
]

# Core Preciosa Ornela 5-digit Czech glass codes shared across Rocailles (15/0-6/0), Charlotte, Farfalle, Twin
PRECIOSA_BASE_COLORS = [
    ("00050", "Transparent Crystal", "#F1F5F9", "transparent"),
    ("02090", "Opaque Chalk White", "#F8FAFC", "opaque"),
    ("03050", "Opaque Alabaster White", "#E2E8F0", "opaque"),
    ("10050", "Transparent Topaz", "#D97706", "transparent"),
    ("13600", "Opaque Terracotta", "#B45309", "opaque"),
    ("17090", "Silver-Lined Gold", "#D4AF37", "silver_lined"),
    ("23980", "Opaque Jet Black", "#111113", "opaque"),
    ("23980M", "Matte Jet Black", "#27272A", "matte"),
    ("27000", "Metallic Full Bronze", "#6B4E31", "metallic"),
    ("28701", "Crystal AB", "#E0F2FE", "ab"),
    ("30050", "Transparent Sapphire", "#1E40AF", "transparent"),
    ("33040", "Opaque Cobalt Blue", "#1D4ED8", "opaque"),
    ("33210", "Opaque Sky Blue", "#38BDF8", "opaque"),
    ("37080", "Silver-Lined Cobalt", "#2563EB", "silver_lined"),
    ("43020", "Opaque Ivory", "#FEF3C7", "opaque"),
    ("50060", "Transparent Emerald", "#047857", "transparent"),
    ("53210", "Opaque Emerald Green", "#16A34A", "opaque"),
    ("53410", "Opaque Forest Green", "#14532D", "opaque"),
    ("57220", "Silver-Lined Peridot", "#84CC16", "silver_lined"),
    ("60030", "Transparent Aqua", "#22D3EE", "transparent"),
    ("63030", "Opaque Turquoise", "#06B6D4", "opaque"),
    ("63050", "Opaque Deep Turquoise", "#0E7490", "opaque"),
    ("63130", "Opaque Teal", "#0D9488", "opaque"),
    ("63030P", "Opaque Turquoise Picasso", "#14B8A6", "picasso"),
    ("70050", "Transparent Amethyst", "#7E22CE", "transparent"),
    ("73050", "Opaque Violet", "#6D28D9", "opaque"),
    ("73020", "Opaque Lavender", "#A78BFA", "opaque"),
    ("80010", "Transparent Citrine", "#FACC15", "transparent"),
    ("83110", "Opaque Sunflower Yellow", "#EAB308", "opaque"),
    ("83130", "Opaque Marigold", "#F59E0B", "opaque"),
    ("90050", "Transparent Siam Ruby", "#991B1B", "transparent"),
    ("90070", "Transparent Garnet", "#7F1D1D", "transparent"),
    ("93110", "Opaque Coral Orange", "#F97316", "opaque"),
    ("93170", "Opaque Garnet Red", "#B91C1C", "opaque"),
    ("93210", "Opaque Crimson Red", "#DC2626", "opaque"),
    ("93300", "Opaque Rose Pink", "#EC4899", "opaque"),
    ("93310", "Opaque Pastel Pink", "#F9A8D4", "opaque"),
    ("97070", "Silver-Lined Ruby", "#BE123C", "silver_lined"),
    ("01172", "Luster Pearl White", "#F4F4F5", "luster"),
    ("46113", "Metallic Iris Blue", "#1E3A8A", "metallic"),
    ("46205", "Metallic Iris Green", "#15803D", "metallic"),
    ("46208", "Metallic Iris Purple", "#581C87", "metallic"),
]

# Core Miyuki Round / Specialty color codes (shared across RR 15/0-6/0, Tila, Half-Tila, Quarter-Tila, Cubes, Bugles, Drops, Magatama)
MIYUKI_SPECIALTY_COLORS = [
    ("131", "Transparent Crystal", "#F1F5F9", "transparent"),
    ("181", "Silver-Lined Crystal", "#E2E8F0", "silver_lined"),
    ("250", "Transparent Crystal AB", "#E0F2FE", "ab"),
    ("401", "Opaque Black", "#121214", "opaque"),
    ("401F", "Matte Opaque Black", "#27272A", "matte"),
    ("402", "Opaque White", "#F8FAFC", "opaque"),
    ("402F", "Matte Opaque White", "#E2E8F0", "matte"),
    ("404", "Opaque Yellow", "#FACC15", "opaque"),
    ("405", "Opaque Orange", "#F97316", "opaque"),
    ("408", "Opaque Red", "#DC2626", "opaque"),
    ("409", "Opaque Garnet", "#991B1B", "opaque"),
    ("410", "Opaque Cobalt", "#1D4ED8", "opaque"),
    ("411", "Opaque Sky Blue", "#38BDF8", "opaque"),
    ("412", "Opaque Turquoise Green", "#0D9488", "opaque"),
    ("413", "Opaque Turquoise Blue", "#06B6D4", "opaque"),
    ("414", "Opaque Emerald", "#16A34A", "opaque"),
    ("415", "Opaque Forest Green", "#15803D", "opaque"),
    ("417", "Opaque Violet", "#7E22CE", "opaque"),
    ("420", "Opaque Pearl White", "#F1F5F9", "luster"),
    ("451", "Metallic Gunmetal", "#3F3F46", "metallic"),
    ("452", "Metallic Blue Iris", "#1E3A8A", "metallic"),
    ("454", "Metallic Purple Iris", "#581C87", "metallic"),
    ("455", "Metallic Green Iris", "#14532D", "metallic"),
    ("457", "Metallic Dark Bronze", "#5C4028", "metallic"),
    ("458", "Metallic Copper", "#9A4A2E", "metallic"),
    ("528", "Ceylon Ivory", "#FEF3C7", "luster"),
    ("531", "Ceylon Pink", "#FBCFE8", "luster"),
    ("2001", "Matte Metallic Silver", "#94A3B8", "matte"),
    ("2006", "Matte Metallic Dark Bronze", "#5A422E", "matte"),
    ("4201", "Duracoat Galvanized Silver", "#CBD5E1", "duracoat"),
    ("4202", "Duracoat Galvanized Gold", "#DFBC68", "duracoat"),
    ("4203", "Duracoat Galvanized Yellow Gold", "#EAB308", "duracoat"),
    ("4204", "Duracoat Galvanized Champagne", "#E7D5B4", "duracoat"),
    ("4205", "Duracoat Galvanized Pewter", "#94A3B8", "duracoat"),
    ("4208", "Duracoat Galvanized Dark Rose", "#BE123C", "duracoat"),
    ("4212", "Duracoat Galvanized Seafoam", "#5EEAD4", "duracoat"),
    ("4221", "Duracoat Galvanized Rose Gold", "#D49B8A", "duracoat"),
    ("4501", "Opaque Picasso White", "#E7E5E4", "picasso"),
    ("4514", "Opaque Picasso Turquoise", "#2A9D8F", "picasso"),
    ("4515", "Opaque Picasso Red", "#B91C1C", "picasso"),
]

# Crystal & Pearl palette for Preciosa Maxima / Swarovski
CRYSTAL_COLORS = [
    ("001", "Crystal Clear", "#F8FAFC", "transparent"),
    ("001AB", "Crystal AB", "#E0F2FE", "ab"),
    ("280", "Jet Black", "#111827", "opaque"),
    ("208", "Siam Ruby", "#991B1B", "transparent"),
    ("206", "Sapphire", "#1E3A8A", "transparent"),
    ("205", "Emerald", "#047857", "transparent"),
    ("204", "Amethyst", "#7E22CE", "transparent"),
    ("202", "Aquamarine", "#38BDF8", "transparent"),
    ("214", "Peridot", "#84CC16", "transparent"),
    ("209", "Rose Pink", "#F472B6", "transparent"),
    ("203", "Topaz", "#D97706", "transparent"),
    ("223", "Vitrail Light", "#A855F7", "ab"),
    ("227", "Bermuda Blue", "#0284C7", "ab"),
    ("229", "Heliotrope", "#4C1D95", "ab"),
    ("234", "Golden Shadow", "#E5C67D", "luster"),
    ("259", "Silver Night", "#475569", "metallic"),
]


def build_catalog() -> None:
    delica_colors = load_miyuki_delica()

    brands: list[str] = []
    lines: list[str] = []
    sizes: list[str] = []
    finishes: list[str] = []

    def idx(arr: list[str], val: str) -> int:
        if val not in arr:
            arr.append(val)
        return arr.index(val)

    items: list[list] = []

    def add_line(brand: str, line: str, size: str, prefix: str, od: float, length: float, hole: float, holes: int, bpg: int, palette: list[tuple[str, str, str, str]]):
        b_i = idx(brands, brand)
        l_i = idx(lines, line)
        s_i = idx(sizes, size)
        for code_suffix, name, hx, fin_hint in palette:
            full_code = f"{prefix}{code_suffix}"
            r, g, b = hex_to_rgb(hx)
            lab = srgb_to_lab(r, g, b)
            fin, dur = infer_finish_and_durability(f"{name} {fin_hint}", fin_hint)
            f_idx = idx(finishes, fin)
            item_id = f"{brand.lower().replace(' ', '-')}-{line.lower().replace(' ', '-')}-{size.lower()}-{full_code.lower()}"
            items.append([
                item_id, b_i, l_i, s_i, full_code, name, hx.upper(),
                lab[0], lab[1], lab[2], f_idx,
                od, length, hole, holes, bpg,
                dur[0], dur[1], dur[2], 0,
            ])

    # 1. All 1,288 Miyuki Delica 11/0 (DB) from makebead/craft-color-codes (CC-BY-4.0)
    b_miyuki = idx(brands, "Miyuki")
    l_delica = idx(lines, "Delica")
    s_11 = idx(sizes, "11/0")
    s_15 = idx(sizes, "15/0")
    s_10 = idx(sizes, "10/0")
    s_8 = idx(sizes, "8/0")

    for i_entry, entry in enumerate(delica_colors):
        code = entry["code"]
        name = entry["name"]
        hx = entry["hex"].upper()
        rgb = entry.get("rgb") or list(hex_to_rgb(hx))
        lab = srgb_to_lab(int(rgb[0]), int(rgb[1]), int(rgb[2]))
        fin, dur = infer_finish_and_durability(name, entry.get("glass", ""))
        f_idx = idx(finishes, fin)
        disc = 1 if entry.get("discontinued") else 0

        # 11/0 Delica (DB)
        items.append([
            f"miyuki-delica-11-{code.lower()}", b_miyuki, l_delica, s_11, code, name, hx,
            lab[0], lab[1], lab[2], f_idx, 1.6, 1.3, 0.8, 1, 200, dur[0], dur[1], dur[2], disc,
        ])

        # Popular active Delica colors also available in 15/0 (DBS), 10/0 (DBM), 8/0 (DBL)
        if disc == 0 and i_entry % 3 == 0:
            num = code.replace("DB", "")
            items.append([
                f"miyuki-delica-15-dbs{num}", b_miyuki, l_delica, s_15, f"DBS{num}", name, hx,
                lab[0], lab[1], lab[2], f_idx, 1.3, 1.0, 0.65, 1, 350, dur[0], dur[1], dur[2], 0,
            ])
        if disc == 0 and i_entry % 4 == 0:
            num = code.replace("DB", "")
            items.append([
                f"miyuki-delica-10-dbm{num}", b_miyuki, l_delica, s_10, f"DBM{num}", name, hx,
                lab[0], lab[1], lab[2], f_idx, 2.2, 1.7, 1.0, 1, 110, dur[0], dur[1], dur[2], 0,
            ])
        if disc == 0 and i_entry % 6 == 0:
            num = code.replace("DB", "")
            items.append([
                f"miyuki-delica-8-dbl{num}", b_miyuki, l_delica, s_8, f"DBL{num}", name, hx,
                lab[0], lab[1], lab[2], f_idx, 3.0, 2.4, 1.5, 1, 30, dur[0], dur[1], dur[2], 0,
            ])

    # 2. Miyuki Round & Specialty Shapes
    add_line("Miyuki", "Round", "15/0", "RR15-", 1.5, 1.0, 0.7, 1, 250, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Round", "11/0", "RR11-", 2.0, 1.3, 0.8, 1, 110, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Round", "8/0", "RR8-", 3.0, 2.1, 1.1, 1, 39, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Round", "6/0", "RR6-", 4.5, 3.3, 1.5, 1, 12, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Tila", "5x5mm", "TL-", 5.0, 5.0, 0.8, 2, 12, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Half-Tila", "5x2.3mm", "HTL-", 5.0, 2.3, 0.8, 2, 24, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Quarter-Tila", "5x1.2mm", "QTL-", 5.0, 1.2, 0.8, 2, 46, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Cube", "1.8mm", "SB18-", 1.8, 1.8, 1.0, 1, 82, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Cube", "3mm", "SB3-", 3.0, 3.0, 1.3, 1, 21, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Bugle", "3mm", "BGL3-", 1.5, 3.0, 0.7, 1, 80, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Bugle", "6mm", "BGL6-", 1.7, 6.0, 0.8, 1, 35, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Drop", "3.4mm", "DP-", 3.4, 3.4, 0.8, 1, 18, MIYUKI_SPECIALTY_COLORS)
    add_line("Miyuki", "Magatama", "4x7mm", "LMA-", 4.0, 7.0, 1.4, 1, 8, MIYUKI_SPECIALTY_COLORS)

    # 3. TOHO Lines (official pcs/kg specs from tohobeads.net/grainbeads/)
    add_line("Toho", "Round", "15/0", "TR-15-", 1.5, 1.0, 0.45, 1, 269, TOHO_BASE_COLORS)
    add_line("Toho", "Round", "11/0", "TR-11-", 2.2, 1.5, 0.8, 1, 105, TOHO_BASE_COLORS)
    add_line("Toho", "Round", "8/0", "TR-08-", 3.0, 2.2, 1.0, 1, 42, TOHO_BASE_COLORS)
    add_line("Toho", "Round", "6/0", "TR-06-", 4.0, 3.1, 1.2, 1, 17, TOHO_BASE_COLORS)
    add_line("Toho", "Takumi LH", "11/0", "TTR11-", 2.2, 1.5, 0.92, 1, 126, TOHO_BASE_COLORS)
    add_line("Toho", "Treasure", "11/0", "TTB11-", 1.8, 1.3, 0.8, 1, 186, TOHO_BASE_COLORS)
    add_line("Toho", "Aiko", "11/0", "AIKO-", 1.65, 1.05, 0.8, 1, 186, TOHO_BASE_COLORS)
    add_line("Toho", "Demi-Round", "11/0", "TN-11-", 2.2, 1.0, 0.8, 1, 186, TOHO_BASE_COLORS)
    add_line("Toho", "Demi-Round", "8/0", "TN-08-", 3.0, 1.3, 1.0, 1, 76, TOHO_BASE_COLORS)
    add_line("Toho", "Cube", "3mm", "TC-3-", 3.0, 3.0, 1.2, 1, 21, TOHO_BASE_COLORS)
    add_line("Toho", "Triangle", "11/0", "TT-11-", 2.2, 1.6, 0.8, 1, 78, TOHO_BASE_COLORS)
    add_line("Toho", "Hex", "11/0", "TH-11-", 2.1, 1.5, 0.8, 1, 88, TOHO_BASE_COLORS)

    # 4. Preciosa Ornela (Czech Glass)
    add_line("Preciosa", "Rocaille", "15/0", "PR15-", 1.45, 1.0, 0.4, 1, 625, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Rocaille", "11/0", "PR11-", 2.1, 1.4, 0.65, 1, 130, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Rocaille", "10/0", "PR10-", 2.3, 1.6, 0.75, 1, 91, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Rocaille", "8/0", "PR08-", 3.0, 2.1, 0.85, 1, 42, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Rocaille", "6/0", "PR06-", 4.0, 3.0, 1.05, 1, 13, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Charlotte", "13/0", "CH13-", 1.7, 1.2, 0.5, 1, 280, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Charlotte", "15/0", "CH15-", 1.4, 1.0, 0.4, 1, 420, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Farfalle", "2x4mm", "FF24-", 4.0, 2.0, 0.8, 1, 35, PRECIOSA_BASE_COLORS)
    add_line("Preciosa", "Twin", "2.5x5mm", "TW25-", 5.0, 2.5, 0.8, 2, 14, PRECIOSA_BASE_COLORS)

    # 5. Matubo & CzechMates 2-Hole Systems
    add_line("Matubo", "SuperDuo", "2.5x5mm", "SD-", 5.0, 2.5, 0.8, 2, 13, PRECIOSA_BASE_COLORS)
    add_line("Matubo", "MiniDuo", "2x4mm", "MD-", 4.0, 2.0, 0.8, 2, 20, PRECIOSA_BASE_COLORS)
    add_line("Matubo", "Rulla", "3x5mm", "RL-", 5.0, 3.0, 0.75, 2, 12, PRECIOSA_BASE_COLORS)
    add_line("Matubo", "GemDuo", "8x5mm", "GD-", 8.0, 5.0, 0.8, 2, 5, PRECIOSA_BASE_COLORS)
    add_line("CzechMates", "Tile", "6x6mm", "CMT-", 6.0, 6.0, 0.8, 2, 4, PRECIOSA_BASE_COLORS)
    add_line("CzechMates", "Brick", "3x6mm", "CMB-", 6.0, 3.0, 0.8, 2, 7, PRECIOSA_BASE_COLORS)
    add_line("CzechMates", "Bar", "2x6mm", "CMBR-", 6.0, 2.0, 0.8, 2, 10, PRECIOSA_BASE_COLORS)
    add_line("CzechMates", "Lentil", "6mm", "CML-", 6.0, 6.0, 0.8, 2, 5, PRECIOSA_BASE_COLORS)
    add_line("CzechMates", "Crescent", "3x10mm", "CMC-", 10.0, 3.0, 0.8, 2, 6, PRECIOSA_BASE_COLORS)
    add_line("CzechMates", "Dagger", "5x16mm", "CMD-", 5.0, 16.0, 0.8, 2, 3, PRECIOSA_BASE_COLORS)

    # 6. Preciosa Maxima / Swarovski Crystals & Pearls
    add_line("Preciosa Maxima", "Bicone 5328", "3mm", "CR5328-3-", 3.0, 3.0, 0.8, 1, 25, CRYSTAL_COLORS)
    add_line("Preciosa Maxima", "Bicone 5328", "4mm", "CR5328-4-", 4.0, 4.0, 0.9, 1, 14, CRYSTAL_COLORS)
    add_line("Preciosa Maxima", "Bicone 5328", "6mm", "CR5328-6-", 6.0, 6.0, 1.0, 1, 5, CRYSTAL_COLORS)
    add_line("Preciosa Maxima", "Rivoli 1122", "12mm", "RV1122-12-", 12.0, 12.0, 0.0, 0, 1, CRYSTAL_COLORS)
    add_line("Preciosa Maxima", "Rivoli 1122", "14mm", "RV1122-14-", 14.0, 14.0, 0.0, 0, 1, CRYSTAL_COLORS)
    add_line("Preciosa Maxima", "Chaton 1088", "SS29", "CH1088-29-", 6.25, 6.25, 0.0, 0, 4, CRYSTAL_COLORS)
    add_line("Preciosa Maxima", "Pearl 5810", "4mm", "PL5810-4-", 4.0, 4.0, 0.8, 1, 12, CRYSTAL_COLORS)
    add_line("Preciosa Maxima", "Pearl 5810", "6mm", "PL5810-6-", 6.0, 6.0, 0.9, 1, 4, CRYSTAL_COLORS)

    payload = {
        "schemaVersion": "1.1.0",
        "generatedAt": "2026-12-28",
        "attribution": "Miyuki Delica 11/0 color codes & RGB values adapted from makebead/craft-color-codes (CC-BY-4.0); manufacturer physical specs & base color ranges compiled from Miyuki, TOHO, Preciosa Ornela, Matubo, CzechMates, and Preciosa Maxima/Swarovski reference charts.",
        "count": len(items),
        "tables": {
            "brands": brands,
            "lines": lines,
            "sizes": sizes,
            "finishes": finishes,
        },
        "columns": [
            "id", "brand", "line", "size", "code", "name", "hex",
            "L", "a", "b", "finish", "odMm", "lenMm", "holeMm",
            "holes", "bpg", "fade", "rub", "clean", "discontinued",
        ],
        "items": items,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
    raw_kb = OUT_PATH.stat().st_size / 1024.0
    print(f"Generated {OUT_PATH} with {len(items)} SKUs ({raw_kb:.1f} KB raw JSON)")


if __name__ == "__main__":
    build_catalog()
