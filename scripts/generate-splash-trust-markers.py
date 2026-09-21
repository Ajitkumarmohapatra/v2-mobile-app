from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

root = Path(__file__).resolve().parents[1]
FONTS = root / 'assets/fonts'
OUTPUT_SCALE = 4
ANTIALIAS_SCALE = 4
DRAW_SCALE = OUTPUT_SCALE * ANTIALIAS_SCALE
WIDTH_DP, HEIGHT_DP = 200, 80

THEMES = {
    'light': dict(title='#0E100D', sub='#5A5D58', icon='#3E9900',
                  shield='#3E9900', ribbon='#1A3300', on_shield='#FFFFFF'),
    'dark': dict(title='#F3F3F3', sub='#9A9A9A', icon='#9FE870',
                 shield='#9FE870', ribbon='#296600', on_shield='#0E100D'),
}
SIDE_BADGES = [('amfi', 'AMFI', 'REGISTERED'), ('globe', 'ISO 27001', 'CERTIFIED')]


def font(name, size):
    return ImageFont.truetype(str(FONTS / f'Mulish-{name}.ttf'), round(size * DRAW_SCALE))


def px(v):
    return v * DRAW_SCALE


def bezier(p0, p1, p2, n=16):
    return [((1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0],
             (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1])
            for t in (i / n for i in range(n + 1))]


def spaced(d, xy, text, f, fill, tracking, anchor_mid=True):
    widths = [d.textlength(ch, font=f) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    x, y = xy
    if anchor_mid:
        x -= total / 2
    for ch, w in zip(text, widths):
        d.text((x, y), ch, font=f, fill=fill, anchor='lm')
        x += w + tracking
    return total


AMFI_LOGO = Image.open(root / 'assets/images/splash/amfi-logo.png').convert('RGBA')


def icon_amfi(d, cx, cy, r, color):
    h = int(r * 2.3)
    w = int(h * AMFI_LOGO.width / AMFI_LOGO.height)
    alpha = AMFI_LOGO.resize((w, h), Image.LANCZOS).getchannel('A')
    logo = Image.new('RGBA', (w, h), color)
    logo.putalpha(alpha)
    d._image.alpha_composite(logo, (int(cx - w / 2), int(cy - h / 2)))


def icon_globe(d, cx, cy, r, color):
    lw = round(px(1.4))
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=color, width=lw)
    d.ellipse((cx - r * 0.42, cy - r, cx + r * 0.42, cy + r), outline=color, width=lw)
    d.line([(cx - r, cy), (cx + r, cy)], fill=color, width=lw)
    d.line([(cx - r * 0.93, cy - r * 0.4), (cx + r * 0.93, cy - r * 0.4)], fill=color, width=lw)
    d.line([(cx - r * 0.93, cy + r * 0.4), (cx + r * 0.93, cy + r * 0.4)], fill=color, width=lw)


ICONS = {'amfi': icon_amfi, 'globe': icon_globe}


def shield_points(cx, cy, w, h):
    hw, top, bot = w / 2, cy - h / 2, cy + h / 2
    sh, dip = top + h * 0.05, top + h * 0.13
    pts = bezier((cx - hw, sh), (cx - hw / 2, dip), (cx, top))
    pts += bezier((cx, top), (cx + hw / 2, dip), (cx + hw, sh))
    pts += [(cx + hw, cy + h * 0.02)]
    pts += bezier((cx + hw, cy + h * 0.02), (cx + hw, bot - h * 0.2), (cx, bot))
    pts += bezier((cx, bot), (cx - hw, bot - h * 0.2), (cx - hw, cy + h * 0.02))
    return pts


def draw_shield(d, cx, cy, c):
    w, h = px(34), px(42)
    d.polygon(shield_points(cx, cy, w, h), fill=c['shield'])

    d.text((cx, cy - h * 0.12), '100%', font=font('ExtraBold', 9.5), fill=c['on_shield'], anchor='mm')

    ry, rh, rw, notch = cy + h * 0.22, px(9), w + px(12), px(3.5)
    x0, x1 = cx - rw / 2, cx + rw / 2
    d.polygon([(x0, ry - rh / 2), (x1, ry - rh / 2), (x1 - notch, ry), (x1, ry + rh / 2),
               (x0, ry + rh / 2), (x0 + notch, ry)], fill=c['ribbon'])
    spaced(d, (cx, ry), 'SECURED', font('Bold', 5.4), '#FFFFFF', px(0.5))


def side_badge(d, x, cy, kind, title, sub, c, align):
    r, gap = px(6.5), px(4)
    tf, sf = font('ExtraBold', 9), font('SemiBold', 4.8)
    tracking = px(0.7)
    tw = max(d.textlength(title, font=tf),
             sum(d.textlength(ch, font=sf) for ch in sub) + tracking * (len(sub) - 1))
    total = r * 2 + gap + tw
    if align == 'right':
        x -= total
    ICONS[kind](d, x + r, cy, r, c['icon'])
    tx = x + r * 2 + gap
    d.text((tx, cy - px(3.6)), title, font=tf, fill=c['title'], anchor='lm')
    spaced(d, (tx, cy + px(4.6)), sub, sf, c['sub'], tracking, anchor_mid=False)
    return total


for theme, c in THEMES.items():
    im = Image.new('RGBA', (px(WIDTH_DP), px(HEIGHT_DP)))
    d = ImageDraw.Draw(im)
    cx, cy = px(WIDTH_DP) / 2, px(HEIGHT_DP) / 2 + px(1)
    gap = px(7)

    draw_shield(d, cx, cy, c)
    left_edge, right_edge = cx - px(23) - gap, cx + px(23) + gap
    side_badge(d, left_edge, cy, *SIDE_BADGES[0], c, align='right')
    side_badge(d, right_edge, cy, *SIDE_BADGES[1], c, align='left')

    im = im.resize((WIDTH_DP * OUTPUT_SCALE, HEIGHT_DP * OUTPUT_SCALE), Image.LANCZOS)
    im.save(root / f'assets/images/splash/trust-markers-{theme}.png')
