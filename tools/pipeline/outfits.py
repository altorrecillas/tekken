"""Outfit definitions per fighter, recreated from their photos."""
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont
from garments import cover_top, cover_bottom, cover_socks, socks_offset, Decal, smoothstep
from headtex import fbm

FONT_DIR = '/usr/share/fonts/truetype/noto/'
# where a top's neckline sits (the smoothed neck-weight field's value along it, garments.cover_top): a crew neck at the
# base of the neck, a zip jacket a little higher up it. (The first builds cut 0.42 - 0.55: a wide, low scoop that bared
# the collarbones and read as a shirt two sizes too big; together with the cloth standing off the skin at the
# shirt's own distance it looked like a thick ring. make_shell's neck_snug lays the band on the neck)
CREW = 0.62
ZIP_NECK = 0.7


def font(name, size):
    for n in (name, 'NotoSans-Black.ttf', 'NotoSans-Bold.ttf'):
        try:
            return ImageFont.truetype(FONT_DIR + n, size)
        except OSError:
            continue
    return ImageFont.load_default()


def pil_to_bgra(im):
    a = np.array(im.convert('RGBA'))
    return cv2.cvtColor(a, cv2.COLOR_RGBA2BGRA)


def text_img(text, w, h, fnt, fill=(255, 255, 255, 255), bg=(0, 0, 0, 0), stroke=0, stroke_fill=None, italic=0.0):
    im = Image.new('RGBA', (w, h), bg)
    d = ImageDraw.Draw(im)
    bb = d.textbbox((0, 0), text, font=fnt, stroke_width=stroke)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((w - tw) / 2 - bb[0], (h - th) / 2 - bb[1]), text, font=fnt, fill=fill, stroke_width=stroke, stroke_fill=stroke_fill)
    if italic:
        im = im.transform(im.size, Image.AFFINE, (1, italic, -italic * h / 2, 0, 1, 0), Image.BICUBIC)
    return im


def bib_img(number, name, sponsor='CURSA', color=(214, 30, 40)):
    W, H = 600, 420
    im = Image.new('RGBA', (W, H), (250, 250, 248, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([0, 0, W, 92], fill=color + (255,))
    f1 = font('NotoSans-CondensedBlack.ttf', 64)
    d.text((W / 2, 46), sponsor, font=f1, fill=(255, 255, 255, 255), anchor='mm')
    f2 = font('NotoSans-CondensedBlack.ttf', 200)
    d.text((W / 2, 225), str(number), font=f2, fill=(15, 15, 18, 255), anchor='mm')
    f3 = font('NotoSans-CondensedBold.ttf', 50)
    d.text((W / 2, 360), name, font=f3, fill=(30, 30, 30, 255), anchor='mm')
    d.rectangle([0, H - 14, W, H], fill=color + (255,))
    for (x, y) in ((22, 22), (W - 22, 22), (22, H - 22), (W - 22, H - 22)):  # safety pins
        d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(170, 170, 175, 255), outline=(90, 90, 95, 255), width=3)
    return pil_to_bgra(im)


def flames_img(W=1024, H=1024, seed=3):
    """Stylised red/orange/yellow flames rising from the bottom (sports-shirt print)."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32) / np.float32(H)
    n = fbm((H, W), (160, 60, 20), seed) * 0.8
    tongues = np.sin(xx * 23 + n * 5) * 0.5 + 0.5
    height = 0.35 + 0.45 * tongues ** 2 + n * 0.25
    v = (1 - yy) / np.maximum(height, 0.05)  # 0 at bottom, 1 at flame tip
    m = np.clip((1 - v) * 3, 0, 1)
    inner = np.clip((0.6 - v) * 3, 0, 1)
    core = np.clip((0.3 - v) * 4, 0, 1)
    col = np.zeros((H, W, 4), np.float32)
    col[..., 2] = 220  # R (BGR order)
    col[..., 1] = 30 + inner * 120 + core * 90
    col[..., 0] = 20 + core * 40
    col[..., 3] = m * 255
    # dark outline for a printed look
    edge = (m > 0.05) & (m < 0.35)
    col[edge, :3] = col[edge, :3] * 0.35
    return np.clip(col, 0, 255).astype(np.uint8)


def logo_polo(color=(20, 160, 150)):
    im = Image.new('RGBA', (200, 120), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([40, 40, 150, 80], fill=color + (255,))
    d.polygon([(150, 55), (185, 35), (175, 62)], fill=color + (255,))
    d.rectangle([60, 78, 70, 100], fill=color + (255,)); d.rectangle([120, 78, 130, 100], fill=color + (255,))
    return pil_to_bgra(im)


def swoosh(color=(255, 255, 255)):
    im = Image.new('RGBA', (300, 140), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(10, 90), (60, 125), (290, 30), (70, 95)], fill=color + (255,))
    return pil_to_bgra(im)


class Gear:
    """Hard-surface / strap gear built on the body surface (not a clothing shell)."""

    def __init__(self, name, build, mat):
        self.name = name; self.build = build; self.mat = mat


def vest_gear(ctx):
    from garments import surface_point, patch, strap
    yN, yC, yNav = ctx.y_neck, ctx.y_chest, ctx.y_navel

    def sp(x, y, side):
        k, p, n = surface_point(ctx, x, y, side)
        return p

    def build(ctx, snapper, W):
        parts = []
        # padded back panel
        outline = [(-1.2, yNav + 0.5), (1.2, yNav + 0.5), (1.25, yN - 0.9), (0.9, yN - 0.35), (-0.9, yN - 0.35), (-1.25, yN - 0.9)]
        parts.append(('vest', patch(ctx, snapper, W, outline, 0.28, res=26, zsign=-1.0, puff=0.12)))
        for sx in (1, -1):
            g = [sp(sx * 0.8, yN - 0.45, -1), sp(sx * 0.95, yN - 0.05, -1) + np.array([0, 0.25, 0]),
                 sp(sx * 0.95, yN - 0.05, 1) + np.array([0, 0.25, 0]), sp(sx * 0.9, yC + 0.9, 1), sp(sx * 0.88, yC + 0.2, 1), sp(sx * 0.85, yC - 0.45, 1)]
            parts.append(('vest', strap(ctx, snapper, W, g, 0.5, 0.26, n=44, thick=0.035)))
            parts.append(('vestrefl', strap(ctx, snapper, W, g[2:5], 0.1, 0.305, n=24, thick=0.008)))
            # front bottle / pocket
            pk = [(sx * 0.45, yC - 0.35), (sx * 1.3, yC - 0.35), (sx * 1.3, yC + 0.5), (sx * 0.45, yC + 0.5)]
            pk = [(min(a, b), c) if False else (a, c) for (a, c), b in zip(pk, [0] * 4)]
            parts.append(('vest', patch(ctx, snapper, W, pk, 0.3, res=12, zsign=1.0, puff=0.22)))
            # side strap around the ribs
            g2 = [sp(sx * 1.15, yC - 0.4, 1), sp(sx * 1.6, yC - 0.45, 1) + np.array([sx * 0.15, 0, -0.3]),
                  sp(sx * 1.6, yC - 0.45, -1) + np.array([sx * 0.15, 0, 0.3]), sp(sx * 1.2, yC - 0.4, -1)]
            parts.append(('vest', strap(ctx, snapper, W, g2, 0.3, 0.27, n=30, thick=0.02)))
        return parts
    return Gear('vest', build, dict(type='cloth', color=[0.012, 0.012, 0.014], roughness=0.5, sheen=0.35, sheenColor=[0.25, 0.25, 0.3]))


class G:
    def __init__(self, name, covered, offset, color, rough=0.85, knit=1.0, fold=1.0, decals=(), sheen=0.6,
                 sheen_color=None, hem_depth=0.7, extra=None, normal_scale=1.0, snap=None, collar=None, buttons=None,
                 pique=0.0, rib_cuffs=0.0):
        self.name = name; self.covered = covered; self.offset = offset; self.color = color
        self.rough = rough; self.knit = knit; self.fold = fold; self.decals = list(decals)
        self.sheen = sheen; self.sheen_color = sheen_color or color; self.hem_depth = hem_depth
        self.extra = extra; self.normal_scale = normal_scale; self.snap = snap
        self.collar = collar; self.buttons = buttons; self.pique = pique; self.rib_cuffs = rib_cuffs


def loose(ctx, base, lower_extra=0.0, leg_extra=0.0):
    """Per-vertex offset: tighter on shoulders/chest, looser lower down / on legs."""
    y = ctx.y
    off = base + lower_extra * smoothstep(ctx.y_chest, ctx.y_hip, y)
    off = off + leg_extra * np.clip(ctx.leg, 0, 2) * (ctx.legness > 0.5)
    return off


def front_decal(ctx, img, cx, cy, w, h, facing=(0, 0, 1), **kw):
    return Decal(img, (cx, cy, 0), (w / 2, 0, 0), (0, h / 2, 0), facing, **kw)


def back_decal(ctx, img, cx, cy, w, h, **kw):
    return Decal(img, (cx, cy, 0), (-w / 2, 0, 0), (0, h / 2, 0), (0, 0, -1), **kw)


# ------------------------------------------------------------------------ per fighter
def placket_img(color_bgr):
    W, H = 120, 520
    im = np.zeros((H, W, 4), np.uint8)
    base = np.array(color_bgr, np.float32) * 0.93
    im[:, :, :3] = base.astype(np.uint8); im[:, :, 3] = 255
    s = (np.array(color_bgr) * 0.62).astype(np.uint8).tolist()
    for x in (8, W - 9):
        for y in range(0, H - 10, 10):
            cv2.line(im, (x, y), (x, y + 6), s + [255], 2)
    for x in range(8, W - 8, 10):
        cv2.line(im, (x, H - 12), (x + 6, H - 12), s + [255], 2)
    # soft edge so the placket blends into the knit
    im[:, :3, 3] = 120; im[:, -3:, 3] = 120
    return im


def emblem_img():
    # small generic embroidered emblem (not a real brand): a stylised wave inside a shield
    im = Image.new('RGBA', (220, 240), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(20, 20), (200, 20), (200, 130), (110, 225), (20, 130)], fill=(18, 110, 104, 255))
    d.polygon([(34, 32), (186, 32), (186, 124), (110, 205), (34, 124)], outline=(235, 240, 230, 255), width=6)
    for k in range(3):
        y = 70 + k * 30
        d.arc([50, y - 18, 110, y + 18], 200, 340, fill=(240, 220, 90, 255), width=7)
        d.arc([110, y - 18, 170, y + 18], 20, 160, fill=(240, 220, 90, 255), width=7)
    return pil_to_bgra(im)


def outfit_alejandro(ctx, P):
    """Yellow two-button polo (as in his photo) + raspberry chino shorts."""
    top = cover_top(ctx, sleeve=0.4, hem=ctx.y_hip - 0.22, neck=CREW)
    yellow = (0.97, 0.73, 0.02)
    ybgr = [int(yellow[2] * 255), int(yellow[1] * 255), int(yellow[0] * 255)]
    decals = [front_decal(ctx, placket_img(ybgr), 0.0, ctx.y_neck - 0.72, 0.3, 1.3, min_facing=0.35, bump=0.9),
              front_decal(ctx, emblem_img(), 0.78, ctx.y_neck - 1.55, 0.2, 0.22, min_facing=0.3, bump=0.5)]
    shorts = cover_bottom(ctx, length=0.58, waist=ctx.y_navel - 0.3)
    return [G('shirt', top, loose(ctx, 0.11, 0.12), yellow, rough=0.86, knit=1.0, fold=1.1, decals=decals, sheen=0.55,
              sheen_color=(1.0, 0.85, 0.4), snap=dict(arm=0.4, y_low=ctx.y_hip - 0.22), pique=1.0, rib_cuffs=1.0,
              # (a polo's collar: a 2.5 cm stand, a leaf falling 3.5 - 4.5 cm with short points; the first one, 4.4 cm on a
              # wide neckline, read as a sweater's band)
              collar=dict(stand=0.25, leaf=0.36, gap=0.17, tip=0.2),
              buttons=[dict(y=ctx.y_neck - 0.45), dict(y=ctx.y_neck - 0.95)]),
            G('shorts', shorts, loose(ctx, 0.15, 0, 0.3), (0.72, 0.2, 0.3), rough=0.82, knit=0.6, fold=1.2, sheen=0.35,
              sheen_color=(0.9, 0.5, 0.6), snap=dict(leg=0.58, y_high=ctx.y_navel - 0.3))]


def outfit_alejandro_pool(ctx, P):
    """Shirtless with navy swim shorts (white drawstring) - as in his pool photo."""
    shorts = cover_bottom(ctx, length=0.52, waist=ctx.y_navel - 0.55)
    draw = Image.new('RGBA', (400, 300), (0, 0, 0, 0))
    d = ImageDraw.Draw(draw)
    d.line([(200, 10), (150, 60), (120, 250)], fill=(245, 245, 245, 255), width=14)
    d.line([(200, 10), (250, 60), (290, 240)], fill=(245, 245, 245, 255), width=14)
    d.ellipse([185, 0, 215, 25], fill=(235, 235, 235, 255))
    decals = [front_decal(ctx, pil_to_bgra(draw), 0, ctx.y_navel - 1.0, 1.0, 0.8, bump=0.8)]
    return [G('shorts', shorts, loose(ctx, 0.14, 0, 0.35), (0.06, 0.09, 0.22), rough=0.62, knit=0.4, fold=1.3,
              decals=decals, sheen=0.3, sheen_color=(0.3, 0.35, 0.6), snap=dict(leg=0.52, y_high=ctx.y_navel - 0.55))]


def outfit_alejandro_alt(ctx, P):
    """Yellow polo + red chino shorts."""
    top = cover_top(ctx, sleeve=0.42, hem=ctx.y_hip - 0.3)
    decals = [front_decal(ctx, logo_polo(), 0.75, ctx.y_chest + 0.25, 0.28, 0.17)]
    shorts = cover_bottom(ctx, length=0.55)
    return [G('shirt', top, loose(ctx, 0.12, 0.12), (0.93, 0.72, 0.05), rough=0.85, knit=1.2, decals=decals,
              snap=dict(arm=0.42, y_low=ctx.y_hip - 0.3)),
            G('shorts', shorts, loose(ctx, 0.14, 0, 0.3), (0.75, 0.22, 0.3), rough=0.8, knit=0.6,
              snap=dict(leg=0.55, y_high=ctx.y_navel - 0.25))]


def shield_img():
    # a small generic embroidered crest (not a real brand): a white shield with a tiny chevron, as on Aleix's polos
    im = Image.new('RGBA', (200, 230), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.polygon([(22, 18), (178, 18), (178, 120), (100, 212), (22, 120)], outline=(232, 236, 240, 255), width=12)
    d.line([(52, 120), (100, 72), (148, 120)], fill=(232, 236, 240, 255), width=12)
    return pil_to_bgra(im)


def tipped_cuffs(color_a, color_b):
    """Twin tipping round the sleeves' edges (a polo's cuffs): two thin stripes near the hem."""
    def paint(ctx, col, height, A):
        e = A.get('edge')
        if e is None:
            return
        arm = (A['armness'] > 0.45) & A['valid']
        for (e0, e1, c) in ((0.035, 0.06, color_a), (0.085, 0.105, color_b)):
            band = arm & (e > e0) & (e < e1)
            col[band] = np.array(c, np.float32)[::-1] * 255 if col.max() > 2 else np.array(c, np.float32)[::-1]
    return paint


def outfit_aleix(ctx, P):
    """Navy piqué polo (as in most of his photos): twin-tipped collar and cuffs, light blue and white, a small white
    crest on the chest, three buttons; dark jeans."""
    top = cover_top(ctx, sleeve=0.42, hem=ctx.y_hip - 0.28, neck=CREW)
    navy = (0.085, 0.11, 0.24)
    nbgr = [int(navy[2] * 255), int(navy[1] * 255), int(navy[0] * 255)]
    tip_a, tip_b = (0.62, 0.74, 0.86), (0.93, 0.94, 0.95)
    decals = [front_decal(ctx, placket_img(nbgr), 0.0, ctx.y_neck - 0.82, 0.3, 1.55, min_facing=0.35, bump=0.9),
              front_decal(ctx, shield_img(), 0.8, ctx.y_neck - 1.6, 0.17, 0.19, min_facing=0.3, bump=0.6)]
    pants = cover_bottom(ctx, length=1.93)
    return [G('shirt', top, loose(ctx, 0.12, 0.12), navy, rough=0.86, knit=1.0, fold=1.1, decals=decals, sheen=0.55,
              sheen_color=(0.35, 0.42, 0.7), snap=dict(arm=0.42, y_low=ctx.y_hip - 0.28), pique=1.0, rib_cuffs=1.0,
              extra=tipped_cuffs(tip_a, tip_b),
              collar=dict(stand=0.25, leaf=0.36, gap=0.17, tip=0.2, stripes=[(0.84, 0.9, tip_a), (0.93, 0.97, tip_b)]),
              buttons=[dict(y=ctx.y_neck - 0.4), dict(y=ctx.y_neck - 0.85), dict(y=ctx.y_neck - 1.3)]),
            G('pants', pants, loose(ctx, 0.15, 0, 0.12), (0.075, 0.085, 0.12), rough=0.9, knit=0.35, fold=1.6, sheen=0.35,
              sheen_color=(0.2, 0.22, 0.3), snap=dict(leg=1.93, y_high=ctx.y_navel - 0.25))]


def outfit_arnau(ctx, P):
    """Black zip jacket (long sleeves) + black cargo pants."""
    top = cover_top(ctx, sleeve=1.93, hem=ctx.y_hip - 0.45, neck=ZIP_NECK)
    zip_img = np.zeros((600, 40, 4), np.uint8)
    zip_img[:, 14:26] = (70, 70, 72, 255)
    zip_img[::6, 10:30] = (140, 140, 145, 255)
    logo = text_img('BARRIO', 220, 60, font('NotoSans-Bold.ttf', 30), fill=(170, 20, 25, 255))  # generic mark, no real brands
    decals = [front_decal(ctx, zip_img, 0, (ctx.y_neck + ctx.y_hip) / 2 - 0.05, 0.12, ctx.y_neck - ctx.y_hip + 0.2, bump=1.0),
              front_decal(ctx, pil_to_bgra(logo), -0.7, ctx.y_chest + 0.3, 0.55, 0.15)]
    pants = cover_bottom(ctx, length=1.93)
    pocket = Image.new('RGBA', (200, 240), (0, 0, 0, 0))
    d = ImageDraw.Draw(pocket)
    d.rectangle([10, 30, 190, 230], fill=(26, 27, 25, 255), outline=(12, 12, 12, 255), width=8)
    d.rectangle([4, 10, 196, 70], fill=(30, 31, 29, 255), outline=(12, 12, 12, 255), width=8)
    pk = pil_to_bgra(pocket)
    pdec = [Decal(pk, (sgn * 1.45, ctx.J['lowerleg01.L']['head'][1] + 1.7, 0), (0, 0, 0.45 * sgn), (0, 0.55, 0), (sgn, 0, 0), bump=2.5)
            for sgn in (1, -1)]
    return [G('jacket', top, loose(ctx, 0.2, 0.12), (0.03, 0.03, 0.035), rough=0.72, knit=0.5, fold=1.6,
              decals=decals, sheen=0.5, sheen_color=(0.25, 0.25, 0.28), snap=dict(arm=1.93, y_low=ctx.y_hip - 0.45)),
            G('pants', pants, loose(ctx, 0.16, 0, 0.12), (0.16, 0.17, 0.12), rough=0.9, knit=0.3, fold=1.8,
              decals=pdec, sheen=0.4, sheen_color=(0.2, 0.2, 0.2), snap=dict(leg=1.93, y_high=ctx.y_navel - 0.25))]


def outfit_camilo(ctx, P):
    """Red running tee with race bib + black running shorts + white socks."""
    top = cover_top(ctx, sleeve=0.4, hem=ctx.y_hip - 0.1, neck=CREW)
    bib = bib_img(1127, 'CAMILO', sponsor='10K VALENCIA', color=(25, 90, 200))
    decals = [front_decal(ctx, bib, 0.05, ctx.y_navel + 0.9, 1.5, 1.05, min_facing=0.3, bump=0.3)]
    shorts = cover_bottom(ctx, length=0.3)
    socks = cover_socks(ctx, top=1.62)
    return [G('shirt', top, loose(ctx, 0.12, 0.14), (0.8, 0.05, 0.06), rough=0.7, knit=1.4, fold=1.6, decals=decals, sheen=0.7,
              sheen_color=(1, 0.4, 0.4), snap=dict(arm=0.4, y_low=ctx.y_hip - 0.1)),
            G('shorts', shorts, loose(ctx, 0.12, 0, 0.35), (0.03, 0.03, 0.035), rough=0.82, knit=0.3, fold=1.2, sheen=0.18,
              snap=dict(leg=0.3, y_high=ctx.y_navel - 0.25)),
            G('socks', socks, socks_offset(ctx), (0.93, 0.93, 0.92), rough=0.95, knit=1.5, fold=0.4, hem_depth=0.5, snap=dict(leg=1.62))]


def outfit_rafa(ctx, P):
    """Neon green running tee (VISTA ALEGRE) + black shorts."""
    top = cover_top(ctx, sleeve=0.45, hem=ctx.y_hip - 0.25, neck=CREW)
    txt = text_img('VISTA ALEGRE', 700, 140, font('NotoSans-CondensedBlack.ttf', 110), fill=(20, 40, 30, 255), italic=0.2)
    runner = Image.new('RGBA', (400, 400), (0, 0, 0, 0))
    d = ImageDraw.Draw(runner)
    d.ellipse([60, 60, 340, 340], outline=(20, 60, 45, 255), width=22)
    d.line([(120, 280), (200, 150), (290, 120)], fill=(20, 60, 45, 255), width=26)
    d.line([(200, 150), (170, 90)], fill=(20, 60, 45, 255), width=26)
    d.ellipse([175, 50, 225, 100], fill=(20, 60, 45, 255))
    decals = [front_decal(ctx, pil_to_bgra(txt), 0.2, ctx.y_chest + 0.25, 1.9, 0.38),
              front_decal(ctx, pil_to_bgra(runner), 0.2, ctx.y_chest - 0.8, 1.2, 1.2)]
    shorts = cover_bottom(ctx, length=0.45)
    return [G('shirt', top, loose(ctx, 0.12, 0.2), (0.55, 0.95, 0.12), rough=0.7, knit=1.3, fold=1.6, decals=decals, sheen=0.6,
              sheen_color=(0.8, 1, 0.5), snap=dict(arm=0.45, y_low=ctx.y_hip - 0.25)),
            G('shorts', shorts, loose(ctx, 0.14, 0, 0.3), (0.03, 0.03, 0.035), rough=0.82, knit=0.3, fold=1.2, sheen=0.18,
              snap=dict(leg=0.45, y_high=ctx.y_navel - 0.25))]


def vest_cover(ctx):
    V = ctx.V[:ctx.n]
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    torso = (ctx.armness < 0.35) & (ctx.legness < 0.5) & (ctx.neckness < 0.2)
    back = (z < -0.2) & (y > ctx.y_navel + 0.1) & (y < ctx.y_neck - 0.25) & (np.abs(x) < 1.35)
    straps = (np.abs(np.abs(x) - 0.95) < 0.38) & (y > ctx.y_chest - 1.1) & (y < ctx.y_neck + 0.1)
    band = (np.abs(y - (ctx.y_chest - 0.9)) < 0.22)
    pockets = (z > 0.2) & (np.abs(np.abs(x) - 0.95) < 0.5) & (y > ctx.y_chest - 1.2) & (y < ctx.y_chest + 0.2)
    return torso & (back | straps | band | pockets), pockets & torso


def outfit_zapponi(ctx, P):
    """Navy tee with flame print + black trail running vest + race bib + black shorts."""
    top = cover_top(ctx, sleeve=0.45, hem=ctx.y_hip - 0.2, neck=CREW)
    fl = flames_img()
    bib = bib_img(6264, 'J. ANTONIO', sponsor='TRAIL', color=(20, 20, 24))
    red = np.zeros((64, 64, 4), np.uint8); red[:] = (40, 30, 200, 255)
    decals = [front_decal(ctx, fl, 0, ctx.y_chest + 0.3, 3.4, 2.4, min_facing=-0.2),
              back_decal(ctx, fl, 0, ctx.y_chest + 0.1, 3.4, 2.4, min_facing=-0.2),
              Decal(red, (0, ctx.y_neck + 0.1, 0), (2.6, 0, 0), (0, 0.55, 0), (0, 1, 0), min_facing=0.25),
              front_decal(ctx, bib, 0.0, ctx.y_navel + 0.45, 1.25, 0.9, min_facing=0.3, bump=0.3)]
    shorts = cover_bottom(ctx, length=0.5)
    vest, pockets = vest_cover(ctx)
    vdec = []
    voff = 0.22 + pockets[:ctx.n] * 0.12
    return [G('shirt', top, loose(ctx, 0.12, 0.18), (0.08, 0.12, 0.42), rough=0.72, knit=1.3, fold=1.6, decals=decals, sheen=0.6,
              sheen_color=(0.4, 0.5, 1.0), snap=dict(arm=0.45, y_low=ctx.y_hip - 0.2)),
            G('shorts', shorts, loose(ctx, 0.14, 0, 0.3), (0.025, 0.025, 0.03), rough=0.82, knit=0.3, fold=1.2, sheen=0.18,
              snap=dict(leg=0.5, y_high=ctx.y_navel - 0.25)),
            vest_gear(ctx)]


def run_print_img():
    """Club running-tee print (generic, after the one in his photo): an arch of rays over two runners, CORRE FELIZ, a smile."""
    W, H = 700, 760
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    white = (246, 246, 244, 255)
    cx, cy, r0, r1 = W / 2, 300, 150, 205
    import math
    for k in range(13):
        a0 = math.radians(180 + k * (180 / 13) + 2.5); a1 = math.radians(180 + (k + 1) * (180 / 13) - 2.5)
        pts = [(cx + r0 * math.cos(a0), cy + r0 * math.sin(a0)), (cx + r1 * math.cos(a0), cy + r1 * math.sin(a0)),
               (cx + r1 * math.cos(a1), cy + r1 * math.sin(a1)), (cx + r0 * math.cos(a1), cy + r0 * math.sin(a1))]
        d.polygon(pts, fill=white)
    # two runners inside the arch
    for ox, sc in ((-45, 1.0), (40, 0.92)):
        x0, y0 = cx + ox, cy - 20
        d.ellipse([x0 - 16 * sc, y0 - 105 * sc, x0 + 16 * sc, y0 - 73 * sc], fill=white)
        wdt = int(13 * sc)
        d.line([(x0 + 4 * sc, y0 - 70 * sc), (x0 - 6 * sc, y0 - 10 * sc)], fill=white, width=wdt)          # body
        d.line([(x0 - 6 * sc, y0 - 10 * sc), (x0 - 40 * sc, y0 + 25 * sc)], fill=white, width=wdt)        # back leg
        d.line([(x0 - 6 * sc, y0 - 10 * sc), (x0 + 22 * sc, y0 + 5 * sc), (x0 + 30 * sc, y0 + 35 * sc)], fill=white, width=wdt)  # front leg
        d.line([(x0 + 2 * sc, y0 - 58 * sc), (x0 - 30 * sc, y0 - 35 * sc)], fill=white, width=int(10 * sc))   # arms
        d.line([(x0 + 2 * sc, y0 - 58 * sc), (x0 + 30 * sc, y0 - 45 * sc), (x0 + 42 * sc, y0 - 70 * sc)], fill=white, width=int(10 * sc))
    t = text_img('CORRE FELIZ', W, 150, font('NotoSans-CondensedBold.ttf', 128), fill=white)
    im.alpha_composite(t, (0, 400))
    d.arc([cx - 190, 470, cx + 190, 650], 25, 155, fill=white, width=16)
    return pil_to_bgra(im)


def denim_extra(ctx, col, height, A):
    """Washed denim: diagonal twill, paler wear on the front of the thighs, whiskers at the hips, a few worn scratches."""
    valid = A['valid'].astype(np.float32)
    size = col.shape[0]
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    tw = np.sin((xx + yy) * 1.7)
    height += 0.3 * tw * valid
    col *= (1 + 0.06 * tw[..., None])
    pos, nrm = A['pos'], A['nrm']
    front = np.clip(nrm[..., 2], 0, 1)
    thigh = np.clip(A['leg'], 0, 1) * (A['legness'] > 0.5)
    n1 = fbm((size, size), (96, 24, 6), 7)
    wear = np.clip(front * (0.4 + 0.8 * thigh) + n1 * 0.35, 0, 1)
    col += (wear * 40)[..., None] * np.array([1.0, 0.9, 0.75], np.float32)   # BGR: paler blue where worn
    # whiskers: light horizontal creases over the front of the hips
    hipz = np.exp(-((pos[..., 1] - (ctx.y_hip + 0.05)) / 0.35) ** 2) * front * (thigh < 0.35)
    wh = np.clip(np.sin(pos[..., 1] * 38 + np.sin(pos[..., 0] * 9) * 1.5), 0, 1) ** 6
    col += (hipz * wh * 45)[..., None]
    height -= hipz * wh * 0.8
    # worn scratches (short pale horizontal streaks on the front of the thighs)
    rng = np.random.default_rng(11)
    sc = np.zeros((size, size), np.float32)
    idx = np.argwhere((thigh > 0.25) & (front > 0.6) & (A['valid']))
    for k in rng.choice(len(idx), size=min(len(idx), 12), replace=False) if len(idx) else []:
        y0, x0 = idx[k]
        L = rng.integers(10, 26)
        cv2.line(sc, (int(x0 - L), int(y0)), (int(x0 + L), int(y0 + rng.integers(-2, 3))), 1.0, int(rng.integers(1, 3)))
    sc = cv2.GaussianBlur(sc, (0, 0), 0.8)
    col += (sc * 38)[..., None]
    height -= sc * 0.4


def stitch_img(points, W, H, color=(40, 150, 220)):
    """Contrast (tan) topstitching along a polyline: pairs of dashed lines."""
    im = np.zeros((H, W, 4), np.uint8)
    pts = np.array(points, np.float32)
    for off in (-5, 5):
        seg = []
        for i in range(len(pts) - 1):
            a, b = pts[i], pts[i + 1]
            n = b - a; L = np.linalg.norm(n); n = n / max(L, 1e-6); perp = np.array([-n[1], n[0]])
            for t in np.arange(0, L, 9):
                p0 = a + n * t + perp * off; p1 = a + n * min(L, t + 5) + perp * off
                cv2.line(im, tuple(int(v) for v in p0), tuple(int(v) for v in p1), tuple(color) + (255,), 2)
    return im


def outfit_dani(ctx, P):
    """Royal-blue running tee with a white club print (CORRE FELIZ) + washed denim shorts + white ankle socks."""
    top = cover_top(ctx, sleeve=0.42, hem=ctx.y_hip - 0.15, neck=CREW)
    blue = (0.018, 0.1, 0.5)  # royal blue
    half = text_img('½ BCN', 300, 90, font('NotoSans-CondensedBlack.ttf', 70), fill=(246, 246, 244, 255))
    # the print fills most of the front, from the chest down to above the navel
    decals = [front_decal(ctx, run_print_img(), 0.15, ctx.y_chest + 0.15, 2.4, 2.6, min_facing=0.3, bump=0.25),
              front_decal(ctx, pil_to_bgra(half), -0.66, ctx.y_chest + 1.25, 0.75, 0.22, min_facing=0.4, bump=0.2)]
    shorts = cover_bottom(ctx, length=0.66, waist=ctx.y_navel - 0.3)
    fly = stitch_img([(40, 10), (40, 330), (70, 390), (150, 400)], 200, 420)
    sdec = [front_decal(ctx, fly, 0.2, ctx.y_navel - 1.15, 0.36, 0.76, min_facing=0.4, bump=0.8)]
    for sgn in (1, -1):
        pocket = stitch_img([(20, 20), (60, 120), (160, 190), (280, 200)] if sgn > 0 else [(280, 20), (240, 120), (140, 190), (20, 200)], 300, 220)
        sdec.append(front_decal(ctx, pocket, sgn * 0.95, ctx.y_navel - 0.75, 0.62, 0.45, min_facing=0.35, bump=0.8))
    socks = cover_socks(ctx, top=1.94)
    return [G('shirt', top, loose(ctx, 0.11, 0.14), blue, rough=0.66, knit=1.3, fold=1.5, decals=decals, sheen=0.7,
              sheen_color=(0.3, 0.45, 1.0), snap=dict(arm=0.42, y_low=ctx.y_hip - 0.15)),
            G('shorts', shorts, loose(ctx, 0.15, 0, 0.3), (0.36, 0.49, 0.66), rough=0.92, knit=0.15, fold=1.5, decals=sdec,
              sheen=0.12, sheen_color=(0.6, 0.7, 0.85), extra=denim_extra, snap=dict(leg=0.66, y_high=ctx.y_navel - 0.3)),
            G('socks', socks, socks_offset(ctx), (0.97, 0.97, 0.96), rough=0.95, knit=1.2, fold=0.4, hem_depth=0.5, snap=dict(leg=1.94))]


def coat_v(ctx, bottom, half_w, margin=0.0):
    """Body vertices inside the V opening at the front of a coat: from the neck down to `bottom` (dm), half-width
    `half_w` at the neckline narrowing to the point; `margin` widens it (an inner layer that must reach under)."""
    V = ctx.V[:ctx.n]
    x, y, z = V[:, 0], V[:, 1], V[:, 2]
    top = ctx.y_neck + 0.2
    f = np.clip((y - bottom) / (top - bottom), 0, 1.2)
    w = half_w * f + margin
    return (z > 0.05) & (y > bottom - margin) & (np.abs(x) < w) & (ctx.armness < 0.4) & (ctx.legness < 0.5)


def pocket_img(w=360, h=300, color=(244, 244, 242), pens=False):
    """Patch pocket of a white coat: double topstitching and a folded top edge (optionally two pens clipped in)."""
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if pens:
        for x0, col, cap in ((w * 0.3, (30, 70, 170, 255), (25, 50, 130, 255)), (w * 0.52, (200, 30, 40, 255), (150, 20, 30, 255))):
            d.rounded_rectangle([x0, 0, x0 + 26, h * 0.42], 10, fill=col)
            d.rectangle([x0 + 9, 0, x0 + 17, h * 0.34], fill=(205, 205, 210, 255))  # clip
            d.ellipse([x0 + 4, -6, x0 + 22, 14], fill=cap)
    d.rectangle([8, h * 0.18, w - 8, h - 8], fill=color + (255,))
    st = tuple(int(c * 0.72) for c in color) + (255,)
    for o in (16, 26):
        for x in range(o, w - o, 14):
            d.line([(x, h - o), (x + 7, h - o)], fill=st, width=3)
        for y in range(int(h * 0.18) + 20, h - o, 14):
            d.line([(o, y), (o, y + 7)], fill=st, width=3)
            d.line([(w - o, y), (w - o, y + 7)], fill=st, width=3)
    d.line([(8, h * 0.18 + 30), (w - 8, h * 0.18 + 30)], fill=tuple(int(c * 0.8) for c in color) + (255,), width=4)
    return pil_to_bgra(im)


def name_img(text, color=(26, 60, 140)):
    """Name embroidered on the coat (thread colour, slightly raised)."""
    return pil_to_bgra(text_img(text, 420, 110, font('NotoSans-BoldItalic.ttf', 74), fill=color + (255,)))


def lapel_img(W=700, H=900, color=(244, 244, 242)):
    """Notched lapels and the edges of the V opening, painted over the coat: soft fold shadow along each edge,
    stitching, and the notch where collar and lapel meet."""
    im = np.zeros((H, W, 4), np.uint8)
    base = np.array(color[::-1], np.float32)
    for sgn in (1, -1):
        # lapel edge from the notch (top outer) down to the button point (bottom centre)
        top = (W / 2 + sgn * W * 0.36, H * 0.05)
        bot = (W / 2 + sgn * W * 0.02, H * 0.97)
        fold = (W / 2 + sgn * W * 0.47, H * 0.62)  # roll line of the lapel (outer)
        poly = np.array([top, bot, fold], np.int32)
        cv2.fillPoly(im, [poly], tuple(int(c) for c in base * 0.985) + (255,))
        cv2.line(im, (int(top[0]), int(top[1])), (int(bot[0]), int(bot[1])), tuple(int(c) for c in base * 0.8) + (255,), 6, cv2.LINE_AA)
        cv2.line(im, (int(top[0]), int(top[1])), (int(fold[0]), int(fold[1])), tuple(int(c) for c in base * 0.9) + (200,), 4, cv2.LINE_AA)
        # notch
        n0 = (int(top[0]), int(top[1])); n1 = (int(top[0] + sgn * W * 0.08), int(top[1] + H * 0.06))
        cv2.line(im, n0, n1, tuple(int(c) for c in base * 0.75) + (255,), 5, cv2.LINE_AA)
    im = cv2.GaussianBlur(im, (0, 0), 1.2)
    return im


def outfit_noemi(ctx, P):
    """White coat (hip length, as long as a coat can be on a fighter) open in a V over a pink top + dark jeans."""
    yN, yC, yH = ctx.y_neck, ctx.y_chest, ctx.y_hip
    V = ctx.V[:ctx.n]
    torso = (ctx.armness < 0.3) & (ctx.legness < 0.5) & (ctx.neckness < 0.2)
    apex_y = float(V[torso][np.argmax(V[torso][:, 2]), 1])  # height of the bust's front-most point
    v_bottom, v_half, v_top = yC - 0.75, 0.82, yN + 0.2
    coat = cover_top(ctx, sleeve=1.8, hem=yH - 0.42, neck=0.5) & ~coat_v(ctx, v_bottom, v_half)
    white = (0.93, 0.93, 0.915)
    wbgr = (int(white[2] * 255), int(white[1] * 255), int(white[0] * 255))
    decals = [front_decal(ctx, lapel_img(color=wbgr), 0.0, (yN + v_bottom) / 2 + 0.1, 2.3, yN - v_bottom + 0.55, min_facing=0.2, bump=1.2),
              front_decal(ctx, pocket_img(color=wbgr, pens=True), 0.95, yC - 0.35, 0.62, 0.55, min_facing=0.3, bump=1.4),
              front_decal(ctx, name_img('Noemí'), 0.95, yC + 0.1, 0.62, 0.17, min_facing=0.35, bump=0.6),
              front_decal(ctx, pocket_img(420, 400, color=wbgr), 1.05, yH + 0.12, 0.85, 0.8, min_facing=0.25, bump=1.4),
              front_decal(ctx, pocket_img(420, 400, color=wbgr), -1.05, yH + 0.12, 0.85, 0.8, min_facing=0.25, bump=1.4)]
    inner = coat_v(ctx, v_bottom - 0.1, v_half, margin=0.3) & cover_top(ctx, sleeve=0.2, hem=v_bottom - 0.6, neck=0.62)
    pink = (0.88, 0.5, 0.6)
    pants = cover_bottom(ctx, length=1.93, waist=ctx.y_navel - 0.15)
    jacket = G('jacket', coat, loose(ctx, 0.2, 0.16), white, rough=0.78, knit=0.35, fold=1.5, decals=decals, sheen=0.35,
               sheen_color=(1, 1, 1), snap=dict(arm=1.8, y_low=yH - 0.42, v=(v_bottom, v_half, v_top)), hem_depth=0.8)
    jacket.relax = 30
    jacket.drape = dict(y_top=apex_y + 0.35, y_bottom=yH - 0.6, slope=0.32, side=1.4, radius=1.2)
    top = G('top', inner, 0.07, pink, rough=0.85, knit=1.1, fold=0.8, sheen=0.5, sheen_color=(1.0, 0.7, 0.8), hem_depth=0.5)
    # the knit spans the cleavage instead of following it
    top.drape = dict(y_top=apex_y + 0.5, y_bottom=v_bottom - 0.7, slope=0.4, side=1.0, radius=0.9, z_min=0.0)
    return [jacket, top,
            G('pants', pants, loose(ctx, 0.15, 0, 0.1), (0.07, 0.1, 0.2), rough=0.9, knit=0.2, fold=1.6, extra=denim_extra,
              sheen=0.12, sheen_color=(0.4, 0.5, 0.7), snap=dict(leg=1.93, y_high=ctx.y_navel - 0.15))]

def outfit_olsi(ctx, P):
    """Black crewneck sweatshirt (dropped shoulders, ribbed collar, cuffs and hem), the hem of a longer black tee
    showing under it, charcoal washed skinny jeans."""
    black = (0.03, 0.03, 0.034)
    # (a sweatshirt's crew neck: higher up the neck than a tee's and snug, a ribbed band 2 cm deep: olsi_01/02.jpg)
    top = cover_top(ctx, sleeve=1.88, hem=ctx.y_hip - 0.12, neck=0.69)
    # (only the tee's lower band, from under the sweatshirt down to where it shows: the rest is never seen and would
    # poke through the sweatshirt's fleece)
    tee = cover_top(ctx, sleeve=0.2, hem=ctx.y_hip - 0.7, neck=CREW) & ~cover_top(ctx, sleeve=0.2, hem=ctx.y_hip + 0.15, neck=CREW)
    pants = cover_bottom(ctx, length=1.93, waist=ctx.y_navel - 0.3)
    yN = ctx.y_neck

    def rib_neck(ctx_, col, height, A):
        pos = A['pos']
        near = (pos[..., 1] > yN - 0.9) & (A['armness'] < 0.45) & A['valid']
        band = (A['edge'] < 0.2) & near
        rib = np.sin(np.arctan2(pos[..., 0], pos[..., 2]) * 110)
        height[band] += 0.9 * rib[band] + 0.6
        col[band] *= (0.9 + 0.05 * rib[band])[:, None]
        # (the seam under the band)
        height[(np.abs(A['edge'] - 0.21) < 0.012) & near] -= 0.7
    sweat = G('shirt', top, loose(ctx, 0.17, 0.14), black, rough=0.92, knit=0.7, fold=1.5, sheen=0.35,
              sheen_color=(0.22, 0.22, 0.25), snap=dict(arm=1.88, y_low=ctx.y_hip - 0.12), rib_cuffs=1.0, hem_depth=0.8,
              extra=rib_neck)
    sweat.neck_snug = dict(frac=0.25, band=0.8)
    under = G('tee', tee, loose(ctx, 0.12, 0.1), (0.022, 0.022, 0.026), rough=0.88, knit=1.0, fold=1.0, sheen=0.3,
              sheen_color=(0.2, 0.2, 0.22), hem_depth=0.5)
    jeans = G('pants', pants, loose(ctx, 0.08, 0, 0.06), (0.15, 0.15, 0.16), rough=0.9, knit=0.2, fold=1.5, extra=denim_extra,
              sheen=0.12, sheen_color=(0.35, 0.35, 0.38), snap=dict(leg=1.93, y_high=ctx.y_navel - 0.3))
    return [sweat, under, jeans]


# ------------------------------------------------------------------------ themed costumes (v0.89)
# Built with OUTFIT=<name> python3 buildchar.py <id> into a scratch game folder; tools/pipeline/costumepart.py then
# takes the costume's own garments and the body's triangle list out of that build into assets/chars/<id>/<costume>/
# (js/fight/costumes.js outfit). Each returns the garments the fighter keeps too, unchanged, so the body's hidden
# faces are those of the whole costume.
def stacked_text(lines, W, fill, italic=0.0):
    """Lines of condensed black type stacked into one print (each [text, height px, font size])."""
    H = sum(h for _, h, _ in lines)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    y = 0
    for t, h, fs in lines:
        im.alpha_composite(text_img(t, W, h, font('NotoSans-CondensedBlack.ttf', fs), fill=fill, italic=italic), (0, y))
        y += h
    return pil_to_bgra(im)


def outfit_alejandro_run(ctx, P):
    """RUNNER: fluorescent orange technical tee with his race bib (RECORDS ON across the back) + black running shorts;
    his socks as they are."""
    top = cover_top(ctx, sleeve=0.36, hem=ctx.y_hip - 0.18, neck=CREW)
    orange = (1.0, 0.4, 0.0)  # (a fluorescent orange; its sheen kept orange too: a pale one washed it to salmon)
    bib = bib_img(42, 'ALEJANDRO', sponsor='CURSA DEL BARRIO', color=(22, 22, 26))
    back = stacked_text([('RECORDS ON', 150, 132)], 760, (250, 250, 248, 255), italic=0.18)
    decals = [front_decal(ctx, bib, -0.05, ctx.y_navel + 1.2, 2.0, 1.4, min_facing=0.3, bump=0.3),
              back_decal(ctx, back, 0.0, ctx.y_chest + 0.5, 2.9, 0.58, min_facing=0.3, bump=0.15)]
    shorts = cover_bottom(ctx, length=0.38, waist=ctx.y_navel - 0.3)
    return [G('shirt', top, loose(ctx, 0.09, 0.15), orange, rough=0.6, knit=1.5, fold=1.3, decals=decals, sheen=0.45,
              sheen_color=(1.0, 0.36, 0.04), snap=dict(arm=0.36, y_low=ctx.y_hip - 0.18)),
            G('shorts', shorts, loose(ctx, 0.1, 0, 0.35), (0.022, 0.022, 0.026), rough=0.78, knit=0.3, fold=1.2, sheen=0.22,
              sheen_color=(0.3, 0.3, 0.34), snap=dict(leg=0.38, y_high=ctx.y_navel - 0.3))]


def tank_curve(ctx, strap=1.15, drop=0.75, wide=2.3, p=1.7):
    """A tank top's armhole as points (|x|, y): the strap's outer edge over the top of the shoulder, curving out in a U
    to the side seam `drop` below the armpit (wide: past the torso's side, nothing cut there)."""
    top = ctx.J['shoulder01.L']['head'][1] + 0.6
    bot = ctx.y_armpit - drop
    y = np.linspace(bot, top, 90)
    t = (y - bot) / (top - bot)
    return np.stack([strap + (wide - strap) * (1 - np.clip(t / 0.75, 0, 1)) ** p, y], 1)


def tank_cover(ctx, hem, curve, neck=CREW, collar_drop=0.0):
    """Torso only, cut at the armholes along `curve` (a strap left over each shoulder)."""
    c = cover_top(ctx, sleeve=0.0, hem=hem, neck=neck, collar_drop=collar_drop) & (ctx.armness < 0.45)
    V = ctx.V[:ctx.n]
    ax, y = np.abs(V[:, 0]), V[:, 1]
    lim = np.interp(y, curve[:, 1], curve[:, 0], left=9.0, right=curve[-1, 0])
    return c & ~(ax > lim)


def outfit_camilo_gym(ctx, P):
    """GIMNASIO: a black gym tank top, armholes cut deep in a U with a strap over each shoulder, DOMINADAS POWA in red
    across the chest; his shorts and socks as they are."""
    curve = tank_curve(ctx, strap=float(P.get('strap', 1.38)), drop=float(P.get('drop', 0.75)))
    top = tank_cover(ctx, ctx.y_hip - 0.12, curve)
    red = (214, 40, 34, 255)
    txt = stacked_text([('DOMINADAS', 170, 150), ('POWA', 220, 210)], 800, red, italic=0.16)
    decals = [front_decal(ctx, txt, 0.0, ctx.y_chest - 0.15, 2.2, 1.08, min_facing=0.3, bump=0.25)]
    tank = G('shirt', top, loose(ctx, 0.1, 0.16), (0.028, 0.028, 0.032), rough=0.8, knit=1.2, fold=1.4, decals=decals,
             sheen=0.4, sheen_color=(0.3, 0.3, 0.33), snap=dict(y_low=ctx.y_hip - 0.12, hole=curve))
    return [tank] + [g for g in outfit_camilo(ctx, P) if g.name != 'shirt']


def outfit_noemi_cra(ctx, P):
    """CENTRAL: the alarm centre's charcoal polo (CENTRAL DE ALARMAS embroidered in yellow on the chest, OPERADORA
    across the back) over her jeans, as they are."""
    yN, yC, yH = ctx.y_neck, ctx.y_chest, ctx.y_hip
    V = ctx.V[:ctx.n]
    torso = (ctx.armness < 0.3) & (ctx.legness < 0.5) & (ctx.neckness < 0.2)
    apex_y = float(V[torso][np.argmax(V[torso][:, 2]), 1])
    top = cover_top(ctx, sleeve=0.4, hem=yH - 0.3, neck=CREW)
    char = (0.085, 0.09, 0.105)
    cbgr = [int(char[2] * 255), int(char[1] * 255), int(char[0] * 255)]
    yellow = (240, 196, 40, 255)
    chest = stacked_text([('CENTRAL', 92, 84), ('DE ALARMAS', 92, 84)], 560, yellow)
    back = stacked_text([('OPERADORA', 160, 140)], 820, yellow)
    decals = [front_decal(ctx, placket_img(cbgr), 0.0, yN - 0.8, 0.3, 1.45, min_facing=0.35, bump=0.9),
              front_decal(ctx, shield_img(), 0.5, yC + 1.25, 0.2, 0.23, min_facing=0.3, bump=0.6),
              front_decal(ctx, chest, 1.02, yC + 1.25, 0.82, 0.28, min_facing=0.3, bump=0.5),
              back_decal(ctx, back, 0.0, yC + 0.5, 2.0, 0.39, min_facing=0.3, bump=0.3)]
    polo = G('shirt', top, loose(ctx, 0.13, 0.27), char, rough=0.86, knit=1.0, fold=1.1, decals=decals, sheen=0.5,
             sheen_color=(0.3, 0.32, 0.38), snap=dict(arm=0.4, y_low=yH - 0.3), pique=1.0, rib_cuffs=1.0,
             collar=dict(stand=0.22, leaf=0.42, gap=0.17, tip=0.22), buttons=[dict(y=yN - 0.4), dict(y=yN - 0.85)])
    # (a work polo, not a fitted one: from the bust the knit falls nearly straight and comes back to the body over the
    # last 11 cm before the hip, the side seams following the body (side). A drape down to the hem with soft sides
    # made a tent, bulging with gaps at the side seams; one ending in a step above the waist, or her top's steeper
    # one, still drew the bust's outline. Loose at the hips: her jeans' waist showed through the hem's sides)
    polo.drape = dict(y_top=apex_y + 0.5, y_bottom=yH - 0.2, fade=1.1, slope=0.14, side=1.8, radius=1.6, z_min=0.0)
    polo.relax = 30
    return [polo] + [g for g in outfit_noemi(ctx, P) if g.name == 'pants']


# ------------------------------------------------------------------------ themed costumes, batch 0.96
def sash_paint(color, p0, p1, width, after=()):
    """A sash across the front (a band between two parallel tilted planes: from p0, the right shoulder, to p1, the left
    hip), then the decals that go on top of it (a race bib pinned over)."""
    def paint(ctx, col, height, A):
        d = np.array([p1[0] - p0[0], p1[1] - p0[1]], np.float32)
        n = np.array([-d[1], d[0]], np.float32) / np.linalg.norm(d)
        pos = A['pos']
        dist = (pos[..., 0] - p0[0]) * n[0] + (pos[..., 1] - p0[1]) * n[1]
        # (on the front only, up to the side seams: across the back it would run through the club's name)
        front = smoothstep(-0.15, 0.05, A['nrm'][..., 2])
        band = smoothstep(width / 2 + 0.03, width / 2 - 0.03, np.abs(dist)) * A['valid'] * (A['armness'] < 0.45) * front
        c = np.array(color, np.float32)[::-1] * 255
        col[:] = col * (1 - band[..., None]) + c * band[..., None] * (col / np.maximum(col.max(axis=2, keepdims=True), 1)).clip(0.85, 1.0)
        for dc in after:
            dc.apply(ctx, col, height, A)
    return paint


def crest_img(color=(170, 22, 32)):
    """The running club's crest (generic): a runner in a ring."""
    im = Image.new('RGBA', (400, 400), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = color + (255,)
    d.ellipse([30, 30, 370, 370], outline=c, width=26)
    d.line([(120, 290), (200, 160), (290, 130)], fill=c, width=28)
    d.line([(200, 160), (170, 95)], fill=c, width=28)
    d.line([(200, 160), (250, 240), (300, 300)], fill=c, width=26)
    d.ellipse([178, 52, 232, 106], fill=c)
    return pil_to_bgra(im)


def outfit_rafa_club(ctx, P):
    """CLUB: the running club's white singlet (deep armholes, a strap over each shoulder) with a red sash across it, the
    club's crest on the chest, his race bib pinned over the sash and C.A. VISTA ALEGRE across the back; his shorts."""
    curve = tank_curve(ctx, strap=float(P.get('strap', 1.3)), drop=float(P.get('drop', 0.85)))
    hem = ctx.y_hip - 0.15
    top = tank_cover(ctx, hem, curve, collar_drop=0.18)
    red = (0.66, 0.05, 0.09)
    bib = bib_img(214, 'RAFA', sponsor='CROSS DEL BARRIO', color=(168, 18, 30))
    back = stacked_text([('C.A.', 96, 86), ('VISTA ALEGRE', 150, 128)], 900, (168, 18, 30, 255), italic=0.12)
    on_top = [front_decal(ctx, bib, 0.05, ctx.y_navel + 0.9, 1.75, 1.22, min_facing=0.3, bump=0.3),
              front_decal(ctx, crest_img(), 0.72, ctx.y_chest + 0.95, 0.6, 0.6, min_facing=0.35, bump=0.4)]
    decals = [back_decal(ctx, back, 0.0, ctx.y_chest + 0.15, 2.6, 0.72, min_facing=0.3, bump=0.15)]
    sash = sash_paint(red, (-1.25, ctx.y_armpit + 1.05), (1.45, hem + 0.1), 1.05, after=on_top)
    singlet = G('shirt', top, loose(ctx, 0.09, 0.14), (0.93, 0.93, 0.91), rough=0.62, knit=1.1, fold=1.2, decals=decals,
                sheen=0.4, sheen_color=(0.95, 0.95, 0.95), extra=sash, snap=dict(y_low=hem, hole=curve))
    return [singlet] + [g for g in outfit_rafa(ctx, P) if g.name != 'shirt']


def tennis_ball_img():
    """A small generic tennis emblem: a ball and its seam, no brand."""
    im = Image.new('RGBA', (240, 240), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse([20, 20, 220, 220], fill=(196, 222, 40, 255), outline=(22, 90, 60, 255), width=10)
    d.arc([-60, 40, 110, 200], -60, 60, fill=(250, 250, 246, 255), width=12)
    d.arc([130, 40, 300, 200], 120, 240, fill=(250, 250, 246, 255), width=12)
    return pil_to_bgra(im)


def outfit_dani_tenis(ctx, P):
    """TENIS: a white piqué tennis polo (green and navy tipping on the collar and the cuffs, a small tennis-ball emblem),
    white tennis shorts and white towelling wristbands; his white socks. (The headband: tools/pipeline/headband.py,
    fitted over his built hair)"""
    top = cover_top(ctx, sleeve=0.42, hem=ctx.y_hip - 0.22, neck=CREW)
    white = (0.93, 0.93, 0.91)
    # (the placket is drawn a shade darker than the colour it is given: on white that read as a grey strip)
    wbgr = [min(255, int(white[2] * 255 / 0.93)), min(255, int(white[1] * 255 / 0.93)), min(255, int(white[0] * 255 / 0.93))]
    green, navy = (0.1, 0.45, 0.25), (0.05, 0.1, 0.3)
    decals = [front_decal(ctx, placket_img(wbgr), 0.0, ctx.y_neck - 0.82, 0.3, 1.5, min_facing=0.35, bump=0.9),
              front_decal(ctx, tennis_ball_img(), 0.78, ctx.y_neck - 1.6, 0.36, 0.36, min_facing=0.3, bump=0.6)]
    polo = G('shirt', top, loose(ctx, 0.11, 0.18), white, rough=0.86, knit=1.0, fold=1.1, decals=decals, sheen=0.45,
             sheen_color=(0.92, 0.92, 0.92), snap=dict(arm=0.42, y_low=ctx.y_hip - 0.22), pique=1.0, rib_cuffs=1.0,
             extra=tipped_cuffs(green, navy),
             collar=dict(stand=0.25, leaf=0.38, gap=0.17, tip=0.2, stripes=[(0.84, 0.9, green), (0.93, 0.97, navy)]),
             buttons=[dict(y=ctx.y_neck - 0.4), dict(y=ctx.y_neck - 0.85)])
    shorts = cover_bottom(ctx, length=0.52, waist=ctx.y_navel - 0.3)
    sh = G('shorts', shorts, loose(ctx, 0.11, 0, 0.32), (0.92, 0.92, 0.9), rough=0.8, knit=0.5, fold=1.3, sheen=0.3,
           sheen_color=(0.9, 0.9, 0.9), snap=dict(leg=0.52, y_high=ctx.y_navel - 0.3))
    bands = G('bands', (ctx.armness >= 0.5) & (ctx.arm >= 1.7) & (ctx.arm <= 1.9), 0.075, (0.95, 0.95, 0.93), rough=0.97,
              knit=2.6, fold=0.15, sheen=0.5, sheen_color=(0.95, 0.95, 0.95), hem_depth=0.25)
    return [polo, sh, bands] + [g for g in outfit_dani(ctx, P) if g.name == 'socks']


def zip_img(length_px=900):
    """A jersey's front zip: the dark tape and its teeth, the pull at the top."""
    W, H = 60, length_px
    im = np.zeros((H, W, 4), np.uint8)
    im[:, 14:46] = (28, 26, 26, 255)
    for y in range(0, H, 9):
        im[y:y + 4, 22:38] = (70, 70, 74, 255)
    im[:60, 18:42] = (150, 150, 155, 255)
    im[:, 14:16, 3] = 150; im[:, 44:46, 3] = 150
    return im


def jersey_paint(yellow, black, split, stripe, after=()):
    """A road jersey's panels: the upper body in team yellow, a white stripe, black below and on the sleeves; then the
    decals over them (the zip, the lettering, the pockets)."""
    def paint(ctx, col, height, A):
        y = A['pos'][..., 1]
        v = A['valid']
        sleeve = A['armness'] > 0.5
        low = smoothstep(split + 0.03, split - 0.03, y)
        lowc = np.maximum(low, sleeve.astype(np.float32))
        cy, cb, cw = (np.array(c, np.float32)[::-1] * 255 for c in (yellow, black, (0.95, 0.95, 0.94)))
        # (the knit's light and shade so far, as a single factor: the yellow it was painted in, divided out)
        shade = (col.sum(axis=2, keepdims=True) / max(float(cy.sum()), 1.0)).clip(0.85, 1.1)
        base = cy * (1 - lowc[..., None]) + cb * lowc[..., None]
        w = smoothstep(stripe + 0.025, stripe - 0.025, np.abs(y - split)) * (~sleeve)
        out = base * (1 - w[..., None]) + cw * w[..., None]
        col[v] = (out * shade)[v]
        for dc in after:
            dc.apply(ctx, col, height, A)
    return paint


def outfit_zapponi_bici(ctx, P):
    """BICI: a road cyclist's jersey, close-fitting (team yellow above, a white stripe, black below and on the sleeves,
    a full front zip, PEÑA CICLISTA across the chest, his name and the three pockets on the back) and black bib
    shorts down to the knee, their legs' grippers; his trainers as they are."""
    hem = ctx.y_hip - 0.1
    top = cover_top(ctx, sleeve=0.42, hem=hem, neck=0.66)
    split = ctx.y_chest - 0.45
    chest = stacked_text([('PEÑA CICLISTA', 120, 104), ('DEL BARRIO', 80, 66)], 820, (16, 16, 18, 255), italic=0.1)
    name = stacked_text([('ZAPPONI', 150, 130)], 820, (250, 250, 246, 255), italic=0.1)
    pockets = Image.new('RGBA', (600, 260), (0, 0, 0, 0))
    d = ImageDraw.Draw(pockets)
    for x in (10, 200, 390):
        d.rectangle([x, 20, x + 195, 250], outline=(60, 60, 64, 255), width=8)
        d.line([(x + 10, 34), (x + 185, 34)], fill=(240, 196, 30, 255), width=10)
    decals = [front_decal(ctx, zip_img(), 0.0, (ctx.y_neck - 0.15 + hem) / 2, 0.11, ctx.y_neck - 0.15 - hem, min_facing=0.3, bump=0.9),
              front_decal(ctx, chest, 0.0, ctx.y_chest + 0.7, 2.3, 0.62, min_facing=0.3, bump=0.2),
              back_decal(ctx, name, 0.0, ctx.y_chest + 0.55, 2.1, 0.38, min_facing=0.3, bump=0.2),
              back_decal(ctx, pil_to_bgra(pockets), 0.0, hem + 0.55, 2.5, 1.0, min_facing=0.3, bump=0.8)]
    jersey = G('shirt', top, loose(ctx, 0.055, 0.05), (0.97, 0.84, 0.06), rough=0.48, knit=0.6, fold=0.7,
               sheen=0.55, sheen_color=(1.0, 0.95, 0.5), extra=jersey_paint((0.97, 0.84, 0.06), (0.03, 0.03, 0.035), split, 0.06, after=decals),
               snap=dict(arm=0.42, y_low=hem))
    jersey.relax = 10

    def grip(ctx, col, height, A):
        band = (A['edge'] < 0.28) & (A['legness'] > 0.5) & A['valid']
        col[band] = col[band] * 0.45 + 60
        height[band] += 0.5
    culotte = G('shorts', cover_bottom(ctx, length=0.82, waist=ctx.y_navel - 0.22), loose(ctx, 0.035, 0, 0.02),
                (0.025, 0.025, 0.03), rough=0.45, knit=0.4, fold=0.6, sheen=0.35, sheen_color=(0.3, 0.3, 0.35), extra=grip,
                snap=dict(leg=0.82, y_high=ctx.y_navel - 0.22))
    return [jersey, culotte]


def controller_img():
    """A generic game controller print (no console's: a plain pad, a cross, four round buttons, two sticks), neon on
    the dark hoodie, PRESS START under it."""
    W, H = 900, 640
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cyan, mag, white = (40, 230, 240, 255), (240, 50, 190, 255), (245, 245, 245, 255)
    d.rounded_rectangle([90, 60, 810, 330], radius=120, outline=cyan, width=22)
    d.pieslice([60, 170, 360, 520], 60, 200, fill=None, outline=cyan, width=22)
    d.pieslice([540, 170, 840, 520], -20, 120, fill=None, outline=cyan, width=22)
    d.rectangle([215, 150, 245, 260], fill=mag); d.rectangle([175, 190, 285, 220], fill=mag)
    for (x, y) in ((640, 150), (690, 200), (590, 200), (640, 250)):
        d.ellipse([x - 22, y - 22, x + 22, y + 22], fill=mag)
    for x in (340, 560):
        d.ellipse([x - 42, 230, x + 42, 314], outline=white, width=14)
    f = font('NotoSans-CondensedBlack.ttf', 120)
    d.text((W / 2, 560), 'PRESS START', font=f, fill=white, anchor='mm')
    return pil_to_bgra(im)


def kangaroo_img(color_bgr):
    """The hoodie's kangaroo pocket: its stitched outline and the shadow of its openings at the sides."""
    W, H = 900, 420
    im = np.zeros((H, W, 4), np.uint8)
    base = (np.array(color_bgr, np.float32) * 0.9).astype(np.uint8)
    pts = np.array([[150, 10], [750, 10], [890, 410], [10, 410]], np.int32)
    cv2.fillPoly(im, [pts], base.tolist() + [255])
    s = (np.array(color_bgr) * 0.55).astype(np.uint8).tolist() + [255]
    cv2.polylines(im, [pts], True, s, 6)
    inner = np.array([[165, 26], [735, 26], [866, 396], [34, 396]], np.int32)
    for i in range(0, 4):
        a, b = inner[i], inner[(i + 1) % 4]
        n = int(np.linalg.norm(b - a) / 14)
        for k in range(n):
            p = a + (b - a) * k / n; q = a + (b - a) * (k + 0.5) / n
            cv2.line(im, tuple(p.astype(int)), tuple(q.astype(int)), s, 3)
    for side in (0, 1):  # the openings: a dark slit down each slanted side
        a, b = (pts[0], pts[3]) if side == 0 else (pts[1], pts[2])
        cv2.line(im, tuple(a), tuple(b), (np.array(color_bgr) * 0.3).astype(np.uint8).tolist() + [255], 14)
    return im


def hoodie_gear(ctx, color):
    """The hood lying folded on the back (a padded panel and its rolled rim round the neck) and the two drawstrings."""
    from garments import surface_point, patch, strap
    yN, yC = ctx.y_neck, ctx.y_chest

    def sp(x, y, side):
        return surface_point(ctx, x, y, side)[1]

    def build(ctx, snapper, W):
        parts = []
        outline = [(-1.25, yN - 0.25), (1.25, yN - 0.25), (1.15, yN - 0.9), (0.6, yC - 0.05), (0.0, yC - 0.3),
                   (-0.6, yC - 0.05), (-1.15, yN - 0.9)]
        parts.append(('hood', patch(ctx, snapper, W, outline, 0.36, res=28, zsign=-1.0, puff=0.3)))
        rim = [sp(0.55, yN - 0.75, 1), sp(0.95, yN - 0.35, 1), sp(1.05, yN + 0.05, -1) + np.array([0, 0.05, 0]),
               sp(0.0, yN - 0.1, -1) + np.array([0, 0.02, 0]), sp(-1.05, yN + 0.05, -1) + np.array([0, 0.05, 0]),
               sp(-0.95, yN - 0.35, 1), sp(-0.55, yN - 0.75, 1)]
        parts.append(('hood', strap(ctx, snapper, W, rim, 0.42, 0.3, n=60, thick=0.12)))
        for sx in (1, -1):
            g = [sp(sx * 0.32, yN - 0.75, 1), sp(sx * 0.35, yN - 1.6, 1), sp(sx * 0.37, yN - 2.6, 1)]
            parts.append(('cords', strap(ctx, snapper, W, g, 0.05, 0.3, n=20, thick=0.04)))
        return parts
    lin = [float(c) ** 2.2 for c in color]
    return Gear('hoodie', build, dict(type='cloth', color=lin, roughness=0.92, sheen=0.4, sheenColor=[0.2, 0.2, 0.24]))


def outfit_aleix_gamer(ctx, P):
    """GAMER: a charcoal hoodie (long sleeves, ribbed cuffs and hem, a kangaroo pocket, the hood folded on the back, its
    drawstrings) with a generic neon game controller printed on the chest, PRESS START under it; his jeans."""
    hem = ctx.y_hip - 0.3
    top = cover_top(ctx, sleeve=1.9, hem=hem, neck=CREW)
    char = (0.15, 0.15, 0.17)
    cbgr = [int(char[2] * 255), int(char[1] * 255), int(char[0] * 255)]
    decals = [front_decal(ctx, controller_img(), 0.0, ctx.y_chest + 0.35, 2.0, 1.42, min_facing=0.3, bump=0.25),
              front_decal(ctx, kangaroo_img(cbgr), 0.0, hem + 0.8, 2.7, 1.25, min_facing=0.25, bump=1.0)]

    def rib_hem(ctx, col, height, A):
        band = (A['edge'] < 0.4) & (A['armness'] < 0.45) & A['valid']
        rib = np.sin(A['pos'][..., 0] * 40 + A['pos'][..., 2] * 40)
        height[band] += 0.8 * rib[band]
        col[band] *= (0.93 + 0.04 * rib[band])[:, None]
    hoodie = G('shirt', top, loose(ctx, 0.17, 0.2), char, rough=0.93, knit=1.6, fold=1.9, decals=decals, sheen=0.4,
               sheen_color=(0.3, 0.3, 0.34), extra=rib_hem, rib_cuffs=1.0, snap=dict(arm=1.9, y_low=hem))
    return [hoodie, hoodie_gear(ctx, char)] + [g for g in outfit_aleix(ctx, P) if g.name == 'pants']


# ------------------------------------------------------------------------ Noemí: POLICÍA NACIONAL
# The patrol work uniform of Spain's Policía Nacional as the Orden INT/430/2014 (BOE-A-2014-2997, anexo I «Uniforme
# trabajo») lists it: «camisa polo de manga corta azul marino» (a polo with false buttons, 2009), «pantalón con
# bolsillos exteriores en perneras azul marino», «cinturón negro», «botas negras». The emblem on the right of the chest
# with the personal number under it (art. 14 and the 30 x 10 mm «distintivo de identificación»), the legend on the left
# of the chest and across the back at the shoulders («POLICÍA NACIONAL» since 2021), the arm badge on the left sleeve
# (anexo IV, 71 x 84 mm) and the divisas of a «Policía» on the shoulder straps (anexo II, figura 10).
PN_NAVY = (0.07, 0.085, 0.15)
PN_WHITE = (236, 238, 240, 255)
PN_GOLD = (214, 172, 62, 255)
PN_GOLD_D = (128, 92, 28, 255)
PN_RED = (172, 22, 30, 255)
PN_YELLOW = (244, 194, 0, 255)


class MaskedDecal(Decal):
    """A decal painted only where `keep(A)` holds (a sleeve badge must not land on the side of the chest behind it, a
    pocket on one thigh not on the inside of the other)."""
    def __init__(self, keep, *a, **kw):
        super().__init__(*a, **kw)
        self.keep = keep

    def apply(self, ctx, col, height, A):
        A2 = dict(A)
        A2['valid'] = A['valid'] & self.keep(A)
        super().apply(ctx, col, height, A2)


def side_decal(img, center, facing, w, h, keep, **kw):
    """A decal seen from outside along `facing` (a horizontal-ish direction), upright."""
    f = np.array(facing, np.float32); f /= np.linalg.norm(f)
    r = np.array([f[2], 0, -f[0]], np.float32)
    r /= np.linalg.norm(r)
    return MaskedDecal(keep, img, center, r * w / 2, (0, h / 2, 0), f, **kw)


def flag_img(W=150, H=100):
    im = Image.new('RGBA', (W, H), PN_RED)
    ImageDraw.Draw(im).rectangle([0, H // 4, W, H - H // 4 - 1], fill=PN_YELLOW)
    return im


def crown_draw(d, cx, cy, s):
    """The royal crown, small: a red cap under gold arches, a gold band with gems, a little orb and cross on top."""
    d.ellipse([cx - 0.42 * s, cy - 0.45 * s, cx + 0.42 * s, cy + 0.25 * s], fill=PN_RED)
    for k in (-0.38, -0.19, 0, 0.19, 0.38):
        d.line([(cx + k * s, cy + 0.2 * s), (cx + k * 0.55 * s, cy - 0.42 * s)], fill=PN_GOLD, width=max(1, int(s * 0.07)))
    d.rounded_rectangle([cx - 0.48 * s, cy + 0.12 * s, cx + 0.48 * s, cy + 0.38 * s], int(s * 0.06), fill=PN_GOLD)
    for k in (-0.3, 0, 0.3):
        d.ellipse([cx + k * s - 0.05 * s, cy + 0.2 * s, cx + k * s + 0.05 * s, cy + 0.3 * s], fill=(40, 120, 60, 255))
    d.ellipse([cx - 0.08 * s, cy - 0.58 * s, cx + 0.08 * s, cy - 0.42 * s], fill=PN_GOLD)
    d.line([(cx, cy - 0.74 * s), (cx, cy - 0.56 * s)], fill=PN_GOLD, width=max(1, int(s * 0.06)))
    d.line([(cx - 0.07 * s, cy - 0.67 * s), (cx + 0.07 * s, cy - 0.67 * s)], fill=PN_GOLD, width=max(1, int(s * 0.06)))


def pn_emblem_img(S=400):
    """The Cuerpo's emblem, in gold (the injected-plastic one the work polo carries): a rayed star, the royal crown
    over it, a disc in the middle with the arms of Spain in their colours."""
    im = Image.new('RGBA', (S, int(S * 1.25)), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    cx, cy = S / 2, S * 0.76
    R0, R1 = S * 0.47, S * 0.3
    pts = []
    for k in range(64):
        a = np.pi * 2 * k / 64
        r = R0 if k % 2 == 0 else R1 + (S * 0.05 if k % 4 == 1 else 0)
        pts.append((cx + np.sin(a) * r, cy - np.cos(a) * r))
    d.polygon(pts, fill=PN_GOLD, outline=PN_GOLD_D)
    for k in range(32):
        a = np.pi * 2 * k / 32
        d.line([(cx + np.sin(a) * R1 * 0.75, cy - np.cos(a) * R1 * 0.75), (cx + np.sin(a) * R0 * 0.95, cy - np.cos(a) * R0 * 0.95)],
               fill=PN_GOLD_D, width=max(1, S // 130))
    d.ellipse([cx - R1 * 0.78, cy - R1 * 0.78, cx + R1 * 0.78, cy + R1 * 0.78], fill=PN_GOLD, outline=PN_GOLD_D, width=max(2, S // 80))
    # the arms of Spain, quartered (Castile red, León white, Aragón gold and red, Navarre red) under a small crown
    q = R1 * 0.42
    d.rectangle([cx - q, cy - q, cx, cy], fill=PN_RED)
    d.rectangle([cx, cy - q, cx + q, cy], fill=(236, 230, 220, 255))
    d.rectangle([cx - q, cy, cx, cy + q], fill=PN_YELLOW)
    for k in range(4):
        d.line([(cx - q + q * (k + 0.5) / 4, cy), (cx - q + q * (k + 0.5) / 4, cy + q)], fill=PN_RED, width=max(1, S // 120))
    d.rectangle([cx, cy, cx + q, cy + q], fill=PN_RED)
    crown_draw(d, cx, S * 0.25, S * 0.3)
    return im


def pn_placa_img():
    return pil_to_bgra(pn_emblem_img(300))


def pn_number_img(number='112112'):
    """The personal number (30 x 10 mm, on velcro): white figures on navy."""
    W, H = 300, 100
    im = Image.new('RGBA', (W, H), (18, 22, 40, 255))
    d = ImageDraw.Draw(im)
    d.rectangle([3, 3, W - 4, H - 4], outline=(60, 66, 90, 255), width=3)
    im.alpha_composite(text_img(number, W, H, font('NotoSans-Bold.ttf', 66), fill=PN_WHITE))
    return pil_to_bgra(im)


def pn_chest_img():
    """«POLICÍA NACIONAL» on two lines, a small flag beside it (the work polo's chest legend)."""
    W, H = 720, 240
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    im.alpha_composite(text_img('POLICÍA', 560, 140, font('NotoSans-Bold.ttf', 132), fill=PN_WHITE), (0, 0))
    im.alpha_composite(text_img('NACIONAL', 560, 100, font('NotoSans-Bold.ttf', 84), fill=PN_WHITE), (0, 140))
    im.alpha_composite(flag_img(120, 80), (590, 30))
    return pil_to_bgra(im)


def pn_back_img():
    W, H = 1400, 470
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    im.alpha_composite(text_img('POLICÍA', W, 300, font('NotoSans-Bold.ttf', 300), fill=PN_WHITE), (0, 0))
    im.alpha_composite(text_img('NACIONAL', W, 170, font('NotoSans-Bold.ttf', 150), fill=PN_WHITE), (0, 300))
    return pil_to_bgra(im)


def pn_arm_img():
    """The arm badge (anexo IV): a navy shield 71 x 84 mm, round at the bottom, the flag across its top, the gold
    emblem in the middle and «CUERPO NACIONAL DE POLICÍA» round it, edged in gold. 4 px per mm."""
    k = 4
    W, H = 71 * k, 84 * k
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    m = Image.new('L', (W, H), 0)
    dm = ImageDraw.Draw(m)
    r = 35.5 * k
    dm.rectangle([0, 0, W - 1, H - r], fill=255)
    dm.ellipse([0, H - 2 * r, W - 1, H - 1], fill=255)
    gold = Image.new('RGBA', (W, H), PN_GOLD)
    im.paste(gold, (0, 0), m)
    inner = m.resize((W - 2 * 3 * k // 2, H - 2 * 3 * k // 2))
    navy = Image.new('RGBA', inner.size, (16, 20, 42, 255))
    im.paste(navy, (3 * k // 2, 3 * k // 2), inner)
    d = ImageDraw.Draw(im)
    # the flag: 12 mm, red, yellow, red, under the top edge
    y0 = 5 * k
    d.rectangle([5 * k, y0, W - 5 * k, y0 + 3 * k], fill=PN_RED)
    d.rectangle([5 * k, y0 + 3 * k, W - 5 * k, y0 + 9 * k], fill=PN_YELLOW)
    d.rectangle([5 * k, y0 + 9 * k, W - 5 * k, y0 + 12 * k], fill=PN_RED)
    em = pn_emblem_img(150).resize((int(46 * k / 1.25), 46 * k), Image.LANCZOS)
    im.alpha_composite(em, ((W - em.width) // 2, 18 * k))
    # the legend round the bottom
    fnt = font('NotoSans-Bold.ttf', int(5.2 * k))
    text = 'CUERPO NACIONAL DE POLICÍA'
    cx, cy, rr = W / 2, H - r - 2 * k, r - 6.5 * k
    a0, a1 = np.radians(198), np.radians(342)
    for i, ch in enumerate(text):
        a = a0 + (a1 - a0) * (i + 0.5) / len(text)
        x, y = cx + np.cos(a) * rr * 1.0, cy - np.sin(a) * rr * 1.0
        g = Image.new('RGBA', (8 * k, 8 * k), (0, 0, 0, 0))
        ImageDraw.Draw(g).text((4 * k, 4 * k), ch, font=fnt, fill=PN_WHITE, anchor='mm')
        g = g.rotate(np.degrees(a) + 90, resample=Image.BICUBIC)
        im.alpha_composite(g, (int(x - 4 * k), int(y - 4 * k)))
    return pil_to_bgra(im)


def pn_strap_img():
    """A shoulder strap with the slide of a «Policía» (anexo II figura 10, the left one): the crown towards the
    neck, a laurel branch at 45 degrees, two yellow chevrons pointing to the shoulder. 120 x 50 mm, 4 px per mm."""
    W, H = 480, 200
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([4, 10, W - 4, H - 10], 30, fill=(20, 24, 44, 255))
    st = (8, 10, 20, 255)
    for x in range(30, W - 30, 16):
        d.line([(x, 22), (x + 8, 22)], fill=st, width=3); d.line([(x, H - 22), (x + 8, H - 22)], fill=st, width=3)
    d.ellipse([18, H / 2 - 16, 50, H / 2 + 16], fill=(28, 32, 54, 255), outline=st, width=3)
    crown_draw(d, 120, H / 2 + 6, 70)
    # the laurel branch
    bx, by = 235, H / 2
    stem = [(bx - 34, by + 34), (bx + 30, by - 30)]
    d.line(stem, fill=PN_GOLD, width=5)
    for t in (0.2, 0.4, 0.6, 0.8):
        px, py = bx - 34 + 64 * t, by + 34 - 64 * t
        for sg in (1, -1):
            d.ellipse([px + sg * 9 - 7, py + sg * 9 - 4 - 8, px + sg * 9 + 7, py + sg * 9 + 4 - 8], fill=PN_GOLD)
    for k_ in range(2):
        x0 = 330 + k_ * 44
        d.line([(x0, 40), (x0 + 42, H / 2), (x0, H - 40)], fill=(246, 206, 30, 255), width=18, joint='curve')
    return pil_to_bgra(im)


def pn_placket_img(length_dm, buttons_dm):
    """The polo's placket with its false buttons painted on (navy, four holes): real buttons would stand inside the
    drape below the bust."""
    W, H = 120, int(length_dm * 360)
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    base = tuple(int(c * 255 * 0.93) for c in PN_NAVY) + (255,)
    d.rectangle([0, 0, W, H], fill=base)
    st = tuple(int(c * 255 * 0.55) for c in PN_NAVY) + (255,)
    for x in (8, W - 9):
        for y in range(0, H - 10, 10):
            d.line([(x, y), (x, y + 6)], fill=st, width=2)
    for y in buttons_dm:
        py = y * 360
        d.ellipse([W / 2 - 22, py - 22, W / 2 + 22, py + 22], fill=(26, 30, 50, 255), outline=(10, 12, 22, 255), width=4)
        for ox, oy in ((-6, -6), (6, -6), (-6, 6), (6, 6)):
            d.ellipse([W / 2 + ox - 3, py + oy - 3, W / 2 + ox + 3, py + oy + 3], fill=(8, 10, 18, 255))
    a = np.array(im)
    a[:, :3, 3] = 120; a[:, -3:, 3] = 120
    return cv2.cvtColor(a, cv2.COLOR_RGBA2BGRA)


def cargo_img(color):
    """A cargo pocket with its flap (two snaps under it), double stitched."""
    W, H = 300, 360
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = tuple(int(v * 255) for v in color)
    st = tuple(int(v * 0.5) for v in c) + (255,)
    d.rectangle([10, 70, W - 10, H - 10], fill=c + (255,))
    for o in (18, 28):
        for y in range(80, H - o, 12):
            d.line([(o, y), (o, y + 6)], fill=st, width=2); d.line([(W - o, y), (W - o, y + 6)], fill=st, width=2)
        for x in range(o, W - o, 12):
            d.line([(x, H - o), (x + 6, H - o)], fill=st, width=2)
    # the flap, a little wider, its shadow under it
    d.rectangle([4, 122, W - 4, 132], fill=tuple(int(v * 0.45) for v in c) + (255,))
    d.rectangle([4, 40, W - 4, 124], fill=tuple(int(v * 1.08) for v in c) + (255,))
    for x in range(14, W - 14, 12):
        d.line([(x, 112), (x + 6, 112)], fill=st, width=2)
    for x in (W * 0.3, W * 0.7):
        d.ellipse([x - 9, 96, x + 9, 114], fill=tuple(int(v * 0.6) for v in c) + (255,))
    return pil_to_bgra(im)


def pn_pants_paint(ctx, color, waist, decals):
    """The trousers: the black belt at the waist (its buckle in front, the trousers' loops over it), slanted front
    pockets, then the cargo pockets."""
    belt_top, belt_bot = waist - 0.04, waist - 0.5
    nav = np.array(color, np.float32)[::-1] * 255

    def paint(ctx_, col, height, A):
        pos, valid = A['pos'], A['valid']
        y = pos[..., 1]
        torso = A['legness'] < 0.6
        belt = valid & torso & (y < belt_top) & (y > belt_bot)
        ang = np.degrees(np.arctan2(pos[..., 0], pos[..., 2]))
        rad = np.hypot(pos[..., 0], pos[..., 2]) + 1e-6
        loops = np.zeros_like(belt)
        for a in (-150, -100, -55, 55, 100, 150, 180, -180):
            loops |= np.abs(np.radians(ang - a)) * rad < 0.06
        col[belt] = (18, 18, 20)
        height[belt] += 0.5
        lp = belt & loops
        col[lp] = nav * 0.95
        height[lp] += 0.3
        bk = belt & (np.abs(pos[..., 0]) < 0.32) & (pos[..., 2] > 0) & (y < belt_top - 0.03) & (y > belt_bot + 0.03)
        col[bk] = (58, 58, 62)
        height[bk] += 0.6
        inner = bk & (np.abs(pos[..., 0]) < 0.22) & (y < belt_top - 0.11) & (y > belt_bot + 0.11)
        col[inner] = (22, 22, 24)
        # slanted front pockets: a seam from the waistband down to the side
        for sg in (1, -1):
            p0 = np.array([sg * 1.25, belt_bot]); p1 = np.array([sg * 1.75, belt_bot - 0.95])
            dv = p1 - p0; L = np.linalg.norm(dv); dv /= L
            rel = np.stack([pos[..., 0] - p0[0], y - p0[1]], -1)
            t = rel @ dv
            dist = np.abs(rel[..., 0] * dv[1] - rel[..., 1] * dv[0])
            seam = valid & (pos[..., 2] > 0) & (t > 0) & (t < L) & (dist < 0.018) & (sg * pos[..., 0] > 0)
            col[seam] = nav * 0.45
            height[seam] -= 0.4
        for dc in decals:
            dc.apply(ctx_, col, height, A)
    return paint


def outfit_noemi_policia(ctx, P):
    """POLICÍA NACIONAL: the navy work polo tucked into the navy trousers with leg pockets, the black belt, black
    boots (the costume build's shoes, SHOES=shoes03)."""
    yN, yC, yH = ctx.y_neck, ctx.y_chest, ctx.y_hip
    V = ctx.V[:ctx.n]
    J = lambda n: np.array(ctx.J[n]['head'], np.float32)
    torso = (ctx.armness < 0.3) & (ctx.legness < 0.5) & (ctx.neckness < 0.2)
    # (the bust's front-most point, above the chest joint: over the whole torso hers is her belly, which stands out
    # further and reaches 10 cm over the navel, and the polo then clung to the bust)
    chest = torso & (V[:, 1] > ctx.y_chest)
    apex_y = float(V[chest][np.argmax(V[chest][:, 2]), 1])
    waist = ctx.y_navel - 0.15
    hem = waist - 0.1  # tucked in: the polo's hem a centimetre inside the waistband
    top = cover_top(ctx, sleeve=0.5, hem=hem, neck=CREW)
    p_top, p_bot = yN - 0.075, hem + 0.05
    btn = [d for d in np.arange(0.33, p_top - p_bot - 0.25, 0.62)]
    decals = [front_decal(ctx, pn_placket_img(p_top - p_bot, btn), 0.0, (p_top + p_bot) / 2, 0.3, p_top - p_bot, min_facing=0.3, bump=0.9),
              front_decal(ctx, pn_placa_img(), -0.98, yC + 1.62, 0.46, 0.575, min_facing=0.3, bump=1.0),
              front_decal(ctx, pn_number_img(), -0.98, yC + 1.23, 0.3, 0.1, min_facing=0.3, bump=0.5),
              front_decal(ctx, pn_chest_img(), 1.0, yC + 1.62, 0.95, 0.32, min_facing=0.3, bump=0.3),
              back_decal(ctx, pn_back_img(), 0.0, yC + 1.3, 2.6, 0.87, min_facing=0.3, bump=0.3)]
    extra = []
    # the shoulder straps, from the collar to the shoulder seam, seen from above
    for side, sg in (('L', 1), ('R', -1)):
        S = J(f'upperarm01.{side}')
        c = np.array([sg * abs(S[0]) * 0.68, S[1], S[2]], np.float32)
        extra.append(MaskedDecal(lambda A, sg=sg: (A['pos'][..., 0] * sg > 0.35) & (A['armness'] < 0.55), pn_strap_img(), c,
                                 (sg * 0.6, 0, 0), (0, 0, -0.25), (0.243 * sg, 0.97, 0), min_facing=0.3, bump=0.9))
    # the arm badge on the left sleeve, a little under the shoulder seam, facing out
    S, E = J('upperarm01.L'), J('lowerarm01.L')
    a = (E - S) / np.linalg.norm(E - S)
    f = np.array([-a[1], a[0], 0], np.float32); f /= np.linalg.norm(f)
    extra.append(MaskedDecal(lambda A: (A['armness'] > 0.5) & (A['pos'][..., 0] > 0), pn_arm_img(), S + a * np.linalg.norm(E - S) * 0.24,
                             (0, 0, -0.355), -a * 0.42, f, min_facing=0.3, bump=0.5))

    def polo_extra(ctx_, col, height, A):
        for dc in extra:
            dc.apply(ctx_, col, height, A)
    polo = G('shirt', top, loose(ctx, 0.17, 0.14), PN_NAVY, rough=0.8, knit=0.55, fold=1.1, decals=decals, sheen=0.4,
             sheen_color=(0.24, 0.27, 0.4), snap=dict(arm=0.5, y_low=hem), extra=polo_extra,
             collar=dict(stand=0.24, leaf=0.44, gap=0.12, tip=0.22))
    # (a uniform polo, not a fitted one: from the bust the cloth falls nearly straight, coming back to the body over
    # the last 12 cm above the belt)
    # (fade short: her bust ends a few centimetres over the belt, and a long fade left the cloth in under it; a tucked
    # polo falls from the bust almost to the belt)
    polo.drape = dict(y_top=apex_y + 0.6, y_bottom=hem, fade=0.3, slope=0.1, side=1.5, side_out=6.0, radius=1.8, z_min=0.0, soften=0.45)
    polo.relax = 30
    # the trousers: navy, a cargo pocket on the outside of each thigh
    navy_p = (0.06, 0.072, 0.13)
    pockets = []
    for side, sg in (('L', 1), ('R', -1)):
        Hh, K = J(f'upperleg01.{side}'), J(f'lowerleg01.{side}')
        c = Hh + (K - Hh) * 0.55
        pockets.append(side_decal(cargo_img(navy_p), c, (sg * 0.92, 0, 0.38), 1.3, 1.56,
                                  lambda A, sg=sg: (A['pos'][..., 0] * sg > 0) & (A['legness'] > 0.5), min_facing=0.3, bump=1.0))
    pants = G('pants', cover_bottom(ctx, length=1.93, waist=waist), loose(ctx, 0.17, 0, 0.16), navy_p, rough=0.86, knit=0.35,
              fold=1.5, extra=pn_pants_paint(ctx, navy_p, waist, pockets), sheen=0.15, sheen_color=(0.3, 0.33, 0.45),
              snap=dict(leg=1.93, y_high=waist))
    # (straight-cut work trousers: over the front they fall from the thighs and bridge the crotch)
    pants.drape = dict(y_top=ctx.y_hip + 0.2, y_bottom=ctx.y_hip - 2.2, fade=0.6, slope=0.22, side=1.1, radius=1.3, z_min=0.0, legs=True)
    return [polo, pants]


OUTFITS = dict(olsi=outfit_olsi, aleix=outfit_aleix, alejandro=outfit_alejandro, alejandro_pool=outfit_alejandro_pool, alejandro_alt=outfit_alejandro_alt, arnau=outfit_arnau, camilo=outfit_camilo,
               rafa=outfit_rafa, zapponi=outfit_zapponi, dani=outfit_dani, noemi=outfit_noemi,
               alejandro_run=outfit_alejandro_run, camilo_gym=outfit_camilo_gym, noemi_cra=outfit_noemi_cra, noemi_policia=outfit_noemi_policia,
               rafa_club=outfit_rafa_club, dani_tenis=outfit_dani_tenis, zapponi_bici=outfit_zapponi_bici, aleix_gamer=outfit_aleix_gamer)
