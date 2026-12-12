#!/usr/bin/env python3
"""
Goofy Licenses — Blueprint Card Template Stamper
------------------------------------------------
Takes a single AI-generated base card image (resized/cropped cleanly to
1010×638 CR80) + a mascot portrait for the Standard variant, and stamps
pixel-locked variants so `standard`, `custom-giver`, and `custom-anon`
share 100.00% identical geometry with `public/goofy/card-render.js`.

Outputs into <out_dir>:
  - bg-custom-anon.png        (blank photo box, single signature rule, no QR)
  - bg-custom-giver.png       (blank photo box, 2 signature rules, no QR)
  - product-standard.png      (mascot photo + mascot name/sig + baked QR)
  - product-custom-giver.png  (showcase card with sample name + giver + QR)
  - product-custom-anon.png   (showcase card with sample name, anon + QR)
  - product-template-giver.png (bg-custom-giver + QR + "YOUR PHOTO HERE")
  - product-template-anon.png  (bg-custom-anon + QR + "YOUR PHOTO HERE")
  - optional homepage JPG thumbnail (--home-thumb)
"""
import argparse
import json
import os
import subprocess
import sys
from PIL import Image, ImageDraw, ImageFont


def load_font(candidates, size):
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                continue
    return ImageFont.load_default()


SANS_BOLD = [
    "/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
]
LABEL_FONT = [
    "/System/Library/Fonts/Supplemental/Arial Narrow Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
]
SCRIPT_FONT = [
    "/System/Library/Fonts/Supplemental/SnellRoundhand.ttc",
    "/System/Library/Fonts/Supplemental/Brush Script.ttf",
    "/System/Library/Fonts/Supplemental/ChalkboardSE.ttc",
]


def qr_matrix(url, qr_js_path):
    """Use Node + qrcode-generator to compute exact QR dark-module matrix."""
    if not qr_js_path or not os.path.exists(qr_js_path):
        return None
    code = (
        f"const qrcode = require({json.dumps(qr_js_path)});"
        f"const qr = qrcode(0, 'M');"
        f"qr.addData({json.dumps(url)}); qr.make();"
        f"const n = qr.getModuleCount(), out = [];"
        f"for (let r = 0; r < n; r++) {{ const row = []; for (let c = 0; c < n; c++) row.push(qr.isDark(r, c) ? 1 : 0); out.push(row); }}"
        f"process.stdout.write(JSON.stringify(out));"
    )
    res = subprocess.run(["node", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(res.stdout)


def draw_qr_badge(im, box, matrix):
    """Draw a crisp rounded white backing badge + dark QR modules."""
    if not matrix:
        return
    draw = ImageDraw.Draw(im)
    x, y, w, h = box["x"], box["y"], box["w"], box["h"]
    pad = box.get("pad", 6)
    r = box.get("r", 10)
    # Soft subtle border + pure white backing so QR scans cleanly over any art
    draw.rounded_rectangle([x, y, x + w, y + h], radius=r, fill=(255, 255, 255), outline=(210, 224, 240), width=2)
    n = len(matrix)
    inner = w - 2 * pad
    cell = inner / n
    bx, by = x + pad, y + pad
    for row_i, row in enumerate(matrix):
        for col_i, dark in enumerate(row):
            if not dark:
                continue
            x0 = round(bx + col_i * cell)
            x1 = round(bx + (col_i + 1) * cell)
            y0 = round(by + row_i * cell)
            y1 = round(by + (row_i + 1) * cell)
            draw.rectangle([x0, y0, x1 - 1, y1 - 1], fill=(20, 24, 38))


def paste_photo_rounded(im, photo_path, box, crop_rect=None):
    """Cover-fit photo into rounded PHOTO_BOX."""
    ph = Image.open(photo_path).convert("RGBA")
    if crop_rect:
        ph = ph.crop(crop_rect)
    bw, bh = box["w"], box["h"]
    scale = max(bw / ph.width, bh / ph.height)
    nw, nh = round(ph.width * scale), round(ph.height * scale)
    ph = ph.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - bw) // 2
    top = (nh - bh) // 2
    ph = ph.crop((left, top, left + bw, top + bh))

    mask = Image.new("L", (bw, bh), 0)
    mdraw = ImageDraw.Draw(mask)
    mdraw.rounded_rectangle([0, 0, bw - 1, bh - 1], radius=box.get("r", 12), fill=255)
    im.paste(ph, (box["x"], box["y"]), mask)


def draw_sig_rule(im, x0, x1, y, label, color=(20, 35, 92)):
    draw = ImageDraw.Draw(im)
    draw.line([(x0, y), (x1, y)], fill=color, width=3)
    f = load_font(LABEL_FONT, 15)
    bbox = draw.textbbox((0, 0), label, font=f)
    tw = bbox[2] - bbox[0]
    cx = (x0 + x1) / 2
    draw.text((cx - tw / 2, y + 6), label, font=f, fill=color)


def draw_centered_script(im, text, x0, x1, base_y, max_size=46, color=(20, 28, 52)):
    draw = ImageDraw.Draw(im)
    max_w = (x1 - x0) - 10
    size = max_size
    while size > 18:
        f = load_font(SCRIPT_FONT, size)
        bb = draw.textbbox((0, 0), text, font=f)
        if (bb[2] - bb[0]) <= max_w:
            break
        size -= 2
    f = load_font(SCRIPT_FONT, size)
    cx = (x0 + x1) / 2
    draw.text((cx, base_y), text, font=f, fill=color, anchor="ms")


def draw_left_name(im, text, x, base_y, max_w, max_size=28, color=(20, 23, 36)):
    draw = ImageDraw.Draw(im)
    size = max_size
    while size > 14:
        f = load_font(SANS_BOLD, size)
        bb = draw.textbbox((0, 0), text, font=f)
        if (bb[2] - bb[0]) <= max_w:
            break
        size -= 1
    f = load_font(SANS_BOLD, size)
    draw.text((x, base_y), text, font=f, fill=color, anchor="ls")


def draw_photo_placeholder(im, box, color=(40, 86, 175)):
    draw = ImageDraw.Draw(im)
    f = load_font(SANS_BOLD, 22)
    lines = ["YOUR PHOTO", "HERE"]
    cx = box["x"] + box["w"] / 2
    cy = box["y"] + box["h"] / 2
    y = cy - 26
    for line in lines:
        bb = draw.textbbox((0, 0), line, font=f)
        tw = bb[2] - bb[0]
        draw.text((cx - tw / 2, y), line, font=f, fill=color)
        y += 30


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--base", required=True, help="Path to 1010x638 base PNG")
    p.add_argument("--mascot", required=True, help="Path to mascot portrait image")
    p.add_argument("--mascot-crop", default="", help="Optional x0,y0,x1,y1 crop inside --mascot")
    p.add_argument("--out-dir", required=True, help="Output directory for stamped PNGs")
    p.add_argument("--home-thumb", default="", help="Optional path for homepage JPG card preview")
    p.add_argument("--qr-js", required=True, help="Path to qrcode.min.js")
    p.add_argument("--qr-url", required=True, help="Default license QR URL")
    p.add_argument("--mascot-name", default="Bobo J. Giggles")
    p.add_argument("--sample-giver-photo", default="", help="Real-person portrait for product-custom-giver.png (defaults to --mascot)")
    p.add_argument("--sample-anon-photo", default="", help="Real-person portrait for product-custom-anon.png (defaults to --mascot)")
    p.add_argument("--sample-recipient", default="Tyler Honks")
    p.add_argument("--sample-giver", default="Jake Brewster")
    p.add_argument("--sample-anon-recipient", default="Chloe Giggles")
    p.add_argument("--photo-box", default="55,164,238,285,14", help="x,y,w,h,r")
    p.add_argument("--name-x", type=int, default=452)
    p.add_argument("--name-base", type=int, default=199)
    p.add_argument("--sig-anon-label", default="OFFICIAL CLOWN SIGNATURE")
    p.add_argument("--sig-left-label", default="CLOWN SIGNATURE")
    p.add_argument("--ink-rgb", default="20,35,92", help="r,g,b for signature rule & label")
    p.add_argument("--placeholder-rgb", default="40,86,175", help="r,g,b for YOUR PHOTO HERE")
    args = p.parse_args()

    os.makedirs(args.out_dir, exist_ok=True)
    base = Image.open(args.base).convert("RGB")
    assert base.size == (1010, 638), f"Expected 1010x638, got {base.size}"

    crop_rect = tuple(map(int, args.mascot_crop.split(","))) if args.mascot_crop else None
    matrix = qr_matrix(args.qr_url, args.qr_js)

    pb = list(map(int, args.photo_box.split(",")))
    PHOTO_BOX = {"x": pb[0], "y": pb[1], "w": pb[2], "h": pb[3], "r": pb[4]}
    QR_BOX = {"x": 862, "y": 18, "w": 122, "h": 122, "pad": 6, "r": 10}
    NAME_FIELD = {"x": args.name_x, "w": 295, "base": args.name_base, "max": 28}
    SIG_ANON = (545, 945, 582)         # x0, x1, rule_y
    SIG_GIVER_L = (488, 724, 582)      # Left signature
    SIG_GIVER_R = (748, 984, 582)      # PRESENTED BY
    ink_col = tuple(map(int, args.ink_rgb.split(",")))
    ph_col = tuple(map(int, args.placeholder_rgb.split(",")))

    # 1. bg-custom-anon.png (blank template for custom anonymous orders)
    bg_anon = base.copy()
    draw_sig_rule(bg_anon, SIG_ANON[0], SIG_ANON[1], SIG_ANON[2], args.sig_anon_label, ink_col)
    bg_anon.save(os.path.join(args.out_dir, "bg-custom-anon.png"), optimize=True)

    # 2. bg-custom-giver.png (blank template for custom with-giver orders)
    bg_giver = base.copy()
    draw_sig_rule(bg_giver, SIG_GIVER_L[0], SIG_GIVER_L[1], SIG_GIVER_L[2], args.sig_left_label, ink_col)
    draw_sig_rule(bg_giver, SIG_GIVER_R[0], SIG_GIVER_R[1], SIG_GIVER_R[2], "PRESENTED BY", ink_col)
    bg_giver.save(os.path.join(args.out_dir, "bg-custom-giver.png"), optimize=True)

    # 3. product-standard.png (Standard Clown kit — Bobo portrait + name + sig + QR)
    std = bg_anon.copy()
    paste_photo_rounded(std, args.mascot, PHOTO_BOX, crop_rect)
    draw_left_name(std, args.mascot_name, NAME_FIELD["x"], NAME_FIELD["base"], NAME_FIELD["w"], NAME_FIELD["max"])
    draw_centered_script(std, args.mascot_name, SIG_ANON[0], SIG_ANON[1], SIG_ANON[2] - 8, 48)
    draw_qr_badge(std, QR_BOX, matrix)
    std.save(os.path.join(args.out_dir, "product-standard.png"), optimize=True)

    # 4. product-custom-giver.png (Carousel showcase: custom with real person + giver credit)
    cust_giver = bg_giver.copy()
    if args.sample_giver_photo:
        paste_photo_rounded(cust_giver, args.sample_giver_photo, PHOTO_BOX)
    else:
        paste_photo_rounded(cust_giver, args.mascot, PHOTO_BOX, crop_rect)
    draw_left_name(cust_giver, args.sample_recipient, NAME_FIELD["x"], NAME_FIELD["base"], NAME_FIELD["w"], NAME_FIELD["max"])
    draw_centered_script(cust_giver, args.sample_recipient, SIG_GIVER_L[0], SIG_GIVER_L[1], SIG_GIVER_L[2] - 8, 42)
    draw_centered_script(cust_giver, args.sample_giver, SIG_GIVER_R[0], SIG_GIVER_R[1], SIG_GIVER_R[2] - 8, 42)
    draw_qr_badge(cust_giver, QR_BOX, matrix)
    cust_giver.save(os.path.join(args.out_dir, "product-custom-giver.png"), optimize=True)

    # 5. product-custom-anon.png (Carousel showcase: custom anonymous with real person)
    cust_anon = bg_anon.copy()
    if args.sample_anon_photo:
        paste_photo_rounded(cust_anon, args.sample_anon_photo, PHOTO_BOX)
    else:
        paste_photo_rounded(cust_anon, args.mascot, PHOTO_BOX, crop_rect)
    draw_left_name(cust_anon, args.sample_anon_recipient, NAME_FIELD["x"], NAME_FIELD["base"], NAME_FIELD["w"], NAME_FIELD["max"])
    draw_centered_script(cust_anon, args.sample_anon_recipient, SIG_ANON[0], SIG_ANON[1], SIG_ANON[2] - 8, 48)
    draw_qr_badge(cust_anon, QR_BOX, matrix)
    cust_anon.save(os.path.join(args.out_dir, "product-custom-anon.png"), optimize=True)

    # 6. product-template-giver.png & product-template-anon.png (Carousel templates)
    tpl_giver = bg_giver.copy()
    draw_photo_placeholder(tpl_giver, PHOTO_BOX, ph_col)
    draw_qr_badge(tpl_giver, QR_BOX, matrix)
    tpl_giver.save(os.path.join(args.out_dir, "product-template-giver.png"), optimize=True)

    tpl_anon = bg_anon.copy()
    draw_photo_placeholder(tpl_anon, PHOTO_BOX, ph_col)
    draw_qr_badge(tpl_anon, QR_BOX, matrix)
    tpl_anon.save(os.path.join(args.out_dir, "product-template-anon.png"), optimize=True)

    if args.home_thumb:
        os.makedirs(os.path.dirname(args.home_thumb), exist_ok=True)
        # Showcase the real-person custom card on the homepage tile (matches goat-card-custom.jpg)
        cust_giver.save(args.home_thumb, "JPEG", quality=90, optimize=True)

    print("Stamped all templates into:", args.out_dir)


if __name__ == "__main__":
    main()
