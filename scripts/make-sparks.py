"""Turn one product photo per product into a cloud of sparks for the home hero.

For each product it cuts the steel out of the studio background (rembg), then scatters points over
it: more and brighter points where the steel is lit, fewer in shadow, extra points along
edges so the outline stays crisp. Each point also gets a depth from its position along the
bar (the cut end is nearest), so the cloud can tilt in 3D.

It also writes a transparent cut-out of each product, public/products/{slug}.webp (960 px)
and {slug}-sm.webp (280 px), for the product list and the Products menu.

Output: public/sparks/{slug}.bin, little-endian uint32 words. Word 0 is the point count,
then one word per point:  x (11 bits) | y (11 bits) << 11 | light (6 bits) << 22 | depth (4 bits) << 28
x and y cover a square box around the product, so the shape keeps its proportions.
Points are in random order: any first N of them is an even sample of the whole product.

The square bar photos show hollow tubes. Our square bars are solid, so the open end is
covered with the billet's sawn end face before sampling.

Needs numpy, scipy, Pillow and rembg (pip install "rembg[cpu]"; it downloads its model once).
Run from the app folder:  python scripts/make-sparks.py [--preview DIR]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

APP = Path(__file__).resolve().parent.parent
SRC = APP.parent / "image"
OUT = APP / "public" / "sparks"
CUT = APP / "public" / "products"
N = 14000
SCALE = 0.5  # work at half the photo size

# Every chosen photo shows the cut end at the front left, the bar running up to the right,
# so one product can pour into the next without turning around.
PHOTOS = {
    "billets": "billets1",
    "round-bars": "round-bars1",
    "square-bars": "square-bars4",
    "hexagonal-bars": "hexagonal-bars4",
    "angles": "angles1",
    "channels": "channels4",
    "i-beams": "i-beams1",
}

# Outer corners of the square bar's open end in square-bars4 (full-size pixels):
# top-left, top-right, bottom-right, bottom-left.
SQUARE_END = [(192, 520), (404, 592), (408, 1100), (195, 1012)]


def perspective_coeffs(dst, src):
    a = []
    for (x, y), (u, v) in zip(dst, src):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    return np.linalg.solve(np.array(a, float), np.array(src, float).reshape(8)).tolist()


def solid_end(img):
    """Paste the sawn billet end over the open end of the square tube."""
    tex = Image.open(APP / "public" / "tex" / "sawn-end.webp").convert("RGB")
    t = np.asarray(tex, np.float32)
    # match the tone of the tube's own end rim
    side = np.asarray(img.crop((520, 660, 900, 1000)), np.float32).mean((0, 1))
    t = np.clip(t * (side / t.mean((0, 1))) * 1.08, 0, 255).astype(np.uint8)
    tex = Image.fromarray(t)
    w, h = img.size
    # map photo pixels back to texture pixels
    coeffs = perspective_coeffs(SQUARE_END, [(0, 0), (512, 0), (512, 512), (0, 512)])
    warped = tex.transform((w, h), Image.PERSPECTIVE, coeffs, Image.BICUBIC)
    mask = Image.new("L", (w, h), 0)
    from PIL import ImageDraw
    ImageDraw.Draw(mask).polygon(SQUARE_END, fill=255)
    img.paste(warped, (0, 0), mask)
    return img


def lum_of(a):
    return (a[..., 0] * 0.2126 + a[..., 1] * 0.7152 + a[..., 2] * 0.0722) / 255.0


_session = None


def segment(img, lum):
    """Cut the steel out of the studio backdrop (and its floor shadow) with rembg."""
    global _session
    from rembg import new_session, remove
    if _session is None:
        _session = new_session("isnet-general-use")
    fg = np.asarray(remove(img, session=_session, only_mask=True)) > 128
    fg = ndi.binary_opening(fg, np.ones((3, 3)), iterations=1)
    lab, n = ndi.label(fg)
    if n > 1:
        fg = lab == (np.argmax(ndi.sum(fg, lab, range(1, n + 1))) + 1)
    grad = np.hypot(ndi.sobel(lum, 1), ndi.sobel(lum, 0))
    return fg, grad


def sample(slug, rng):
    img = Image.open(SRC / f"{PHOTOS[slug]}.png").convert("RGB")
    if slug == "square-bars":
        img = solid_end(img)
    img = img.resize((int(img.width * SCALE), int(img.height * SCALE)), Image.LANCZOS)
    a = np.asarray(img, np.float32)
    lum = lum_of(a)
    fg, grad = segment(img, lum)
    # shrink by a pixel so no backdrop halo is sampled
    core = ndi.binary_erosion(fg, iterations=1)

    v = lum[core]
    lo, hi = np.percentile(v, 1), np.percentile(v, 99.5)
    light = np.clip((lum - lo) / (hi - lo), 0, 1)
    edges = np.clip(grad / np.percentile(grad[core], 97), 0, 1)
    rim = core & ~ndi.binary_erosion(core, iterations=2)

    w = 0.05 + light ** 1.7 + edges * 0.45 + rim * 0.9
    w = np.where(core, w, 0).ravel()
    idx = rng.choice(w.size, size=N, replace=False, p=w / w.sum())
    py, px = np.divmod(idx, lum.shape[1])
    px = px + rng.random(N) - 0.5
    py = py + rng.random(N) - 0.5

    # square box around the product
    ys, xs = np.where(core)
    cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
    side = max(xs.max() - xs.min(), ys.max() - ys.min()) * 1.02
    u = (px - cx) / side + 0.5
    vv = (py - cy) / side + 0.5

    # depth along the bar's long axis: the cut end (left, lower) is nearest
    pts = np.stack([xs - xs.mean(), ys - ys.mean()], 1).astype(np.float64)
    ev, evec = np.linalg.eigh(np.cov(pts.T))
    axis = evec[:, np.argmax(ev)]
    if axis[0] < 0:
        axis = -axis
    proj = (px - xs.mean()) * axis[0] + (py - ys.mean()) * axis[1]
    span = np.abs(pts @ axis).max()
    depth = np.clip(proj / span * 0.5 + 0.5, 0, 1)  # 0 = near (cut end), 1 = far

    li = light.ravel()[idx]
    li = np.maximum(li, edges.ravel()[idx] * 0.55)
    q = (np.clip(np.round(u * 2047), 0, 2047).astype(np.uint32)
         | (np.clip(np.round(vv * 2047), 0, 2047).astype(np.uint32) << 11)
         | (np.clip(np.round(li * 63), 0, 63).astype(np.uint32) << 22)
         | (np.clip(np.round(depth * 15), 0, 15).astype(np.uint32) << 28))
    return q, fg, img


def preview(slug, q, fg, img, out):
    """Additive render of the points, next to the mask, to check by eye."""
    S = 700
    canvas = np.zeros((S, S, 3), np.float32)
    x = (q & 2047) / 2047 * (S - 1)
    y = ((q >> 11) & 2047) / 2047 * (S - 1)
    li = ((q >> 22) & 63) / 63
    col = np.array([0.62, 0.68, 0.72])[None] * (0.35 + li[:, None] * 0.9)
    for dx, dy, k in [(0, 0, 1), (1, 0, .35), (-1, 0, .35), (0, 1, .35), (0, -1, .35)]:
        xi = np.clip((x + dx).astype(int), 0, S - 1)
        yi = np.clip((y + dy).astype(int), 0, S - 1)
        np.add.at(canvas, (yi, xi), col * k * 0.55)
    canvas = ndi.gaussian_filter(canvas, (0.6, 0.6, 0)) * 1.6
    pv = Image.fromarray((np.clip(canvas, 0, 1) * 255).astype(np.uint8))
    m = np.asarray(img).copy()
    m[~fg] = (m[~fg] * 0.25).astype(np.uint8)
    mi = Image.fromarray(m)
    mi.thumbnail((S * 1.6, S))
    sheet = Image.new("RGB", (S + mi.width, S))
    sheet.paste(pv, (0, 0))
    sheet.paste(mi, (S, 0))
    sheet.save(out / f"{slug}.png")


def cutout(slug):
    """A transparent image of the product for the product list and menu: full-size rembg
    cut-out, trimmed to the steel, in a large and a small size."""
    global _session
    from rembg import new_session, remove
    if _session is None:
        _session = new_session("isnet-general-use")
    img = Image.open(SRC / f"{PHOTOS[slug]}.png").convert("RGB")
    if slug == "square-bars":
        img = solid_end(img)
    alpha = np.asarray(remove(img, session=_session, only_mask=True), np.float32) / 255
    # firm up the edge, drop faint haze, keep only the product
    alpha = np.clip((alpha - 0.08) / 0.84, 0, 1)
    lab, n = ndi.label(alpha > 0.5)
    if n > 1:
        keep = lab == (np.argmax(ndi.sum(alpha > 0.5, lab, range(1, n + 1))) + 1)
        alpha *= ndi.binary_dilation(keep, iterations=3)
    ys, xs = np.where(alpha > 0.02)
    pad = 12
    box = (max(xs.min() - pad, 0), max(ys.min() - pad, 0), min(xs.max() + pad, img.width), min(ys.max() + pad, img.height))
    rgba = np.dstack([np.asarray(img, np.uint8), (alpha * 255).astype(np.uint8)])
    out = Image.fromarray(rgba, "RGBA").crop(box)
    CUT.mkdir(parents=True, exist_ok=True)
    for name, width in ((slug, 960), (f"{slug}-sm", 280)):
        im = out.copy()
        im.thumbnail((width, width), Image.LANCZOS)
        im.save(CUT / f"{name}.webp", "WEBP", quality=84, method=6)
    return out.size


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(7)
    show = "--preview" in sys.argv
    pdir = Path(sys.argv[sys.argv.index("--preview") + 1]) if show else None
    for slug in PHOTOS:
        q, fg, img = sample(slug, rng)
        data = np.concatenate([np.array([len(q)], np.uint32), q]).astype("<u4")
        (OUT / f"{slug}.bin").write_bytes(data.tobytes())
        print(slug, len(q), f"{data.nbytes // 1024} KB")
        if show:
            preview(slug, q, fg, img, pdir)
        if "--no-cutouts" not in sys.argv:
            print("  cut-out", cutout(slug))


if __name__ == "__main__":
    main()
