#!/usr/bin/env python3
"""Draws the pattern pictures for the "Inside the Tribe" newsletter (Dec 28, 2026).

Plain shapes drawn by code (sun discs, dot rings, zigzag and chevron bands, wavy lines) in the
terracotta / ochre / navy / cream poster palette. No AI art. Run:

    python3 tools/make-news-art.py public/news-art

The file names carry a version (-v1). If you change a picture, bump the version here AND in
ART in functions/_lib/newsletter.js, because mail apps and browsers keep old pictures.
"""
import math, os, sys
from PIL import Image, ImageDraw

NAVY = (29, 42, 68)
RUST = (166, 58, 31)
TERRA = (196, 87, 45)
ORANGE = (217, 119, 43)
OCHRE = (224, 168, 58)
CREAM = (245, 230, 200)
PAPER = (251, 243, 226)
BROWN = (110, 38, 20)
INK = (26, 20, 16)
V = 'v1'
SS = 4  # draw 4x bigger, then shrink, for smooth edges


def canvas(w, h, bg):
    im = Image.new('RGB', (w * SS, h * SS), bg)
    return im, ImageDraw.Draw(im)


def done(im, w, h, path):
    im.resize((w, h), Image.LANCZOS).save(path, optimize=True)
    print(path, os.path.getsize(path), 'bytes')


def circle(d, cx, cy, r, fill=None, outline=None, width=1):
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=fill, outline=outline, width=width)


def dot_ring(d, cx, cy, r, n, dr, fill):
    for i in range(n):
        a = 2 * math.pi * i / n
        circle(d, cx + r * math.cos(a), cy + r * math.sin(a), dr, fill=fill)


def sun(d, cx, cy, R, bg, ray, disc, ring, dots):
    """A poster sun: triangle rays, a disc, a dot ring and concentric lines."""
    n = 24
    for i in range(n):
        a = 2 * math.pi * i / n
        a1, a2 = a - math.pi / n * 0.8, a + math.pi / n * 0.8
        inner = R * 0.70
        pts = [(cx + inner * math.cos(a1), cy + inner * math.sin(a1)),
               (cx + R * math.cos(a), cy + R * math.sin(a)),
               (cx + inner * math.cos(a2), cy + inner * math.sin(a2))]
        d.polygon(pts, fill=ray)
    circle(d, cx, cy, R * 0.70, fill=ring)
    dot_ring(d, cx, cy, R * 0.62, 32, R * 0.025, dots)
    circle(d, cx, cy, R * 0.54, fill=disc)
    for k, f in enumerate((0.44, 0.34, 0.24)):
        circle(d, cx, cy, R * f, outline=ring if k % 2 == 0 else bg, width=max(2, int(R * 0.025)))
    circle(d, cx, cy, R * 0.10, fill=ring)


def masthead_sun(out):
    """Sun for the top of the cover, on the navy cover colour (opaque, so dark mode can't show a halo)."""
    w = h = 240
    im, d = canvas(w, h, NAVY)
    c = w * SS / 2
    sun(d, c, c, c * 0.96, NAVY, OCHRE, TERRA, ORANGE, CREAM)
    done(im, w, h, os.path.join(out, 'sun-%s.png' % V))


def small_sun(out):
    """Little sun for the pull quote, on paper."""
    w = h = 96
    im, d = canvas(w, h, PAPER)
    c = w * SS / 2
    sun(d, c, c, c * 0.94, PAPER, ORANGE, RUST, OCHRE, CREAM)
    done(im, w, h, os.path.join(out, 'sun-small-%s.png' % V))


def zigzag(out):
    """Band of triangles and dots between sections (1200 wide, shown 600)."""
    w, h = 1200, 44
    im, d = canvas(w, h, RUST)
    W, H = w * SS, h * SS
    step = 44 * SS
    # top row: ochre triangles pointing down, navy ones pointing up in between
    for x in range(-step, W + step, step):
        d.polygon([(x, 0), (x + step, 0), (x + step / 2, H * 0.55)], fill=OCHRE)
        d.polygon([(x + step / 2, H * 0.55), (x + step, 0), (x + step * 1.5, H * 0.55)], fill=NAVY)
    # bottom: thin cream line and a row of dots
    d.rectangle([0, H * 0.62, W, H * 0.66], fill=CREAM)
    for x in range(0, W + step, step // 2):
        circle(d, x + step / 4, H * 0.83, H * 0.07, fill=CREAM)
    done(im, w, h, os.path.join(out, 'zigzag-%s.png' % V))


def chevron(out):
    """Thin chevron band in cream for the bottom of the cover."""
    w, h = 1200, 28
    im, d = canvas(w, h, NAVY)
    W, H = w * SS, h * SS
    step = 28 * SS
    for x in range(-step, W + step, step):
        for k, col in enumerate((OCHRE, TERRA)):
            off = k * H * 0.32
            d.line([(x, H * 0.25 + off), (x + step / 2, H * 0.05 + off), (x + step, H * 0.25 + off)], fill=col, width=int(H * 0.12))
    done(im, w, h, os.path.join(out, 'chevron-%s.png' % V))


def wave(out):
    """Wavy lines with dots, a soft divider on paper."""
    w, h = 1200, 48
    im, d = canvas(w, h, PAPER)
    W, H = w * SS, h * SS
    for k, (col, amp, ph, y) in enumerate(((TERRA, 0.16, 0.0, 0.40), (OCHRE, 0.12, 1.2, 0.62))):
        pts = [(x, H * y + H * amp * math.sin(x / (W / 9) * 2 * math.pi + ph)) for x in range(0, W + 8, 8)]
        d.line(pts, fill=col, width=int(H * 0.07), joint='curve')
    for i in range(12):
        x = W * (i + 0.5) / 12
        circle(d, x, H * 0.86, H * 0.05, fill=NAVY)
    done(im, w, h, os.path.join(out, 'wave-%s.png' % V))


if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else 'public/news-art'
    os.makedirs(out, exist_ok=True)
    for f in (masthead_sun, small_sun, zigzag, chevron, wave):
        f(out)
