"""Cut real surface textures out of the product photos in ../../image for the 3D stage.

For each product it takes one long face and one cut end from the photos, flattens them
to a square-on view with a perspective warp, removes the studio lighting baked into the
photo (flat-field: divide by a heavy blur) while keeping scratches, mill scale and saw
marks, then writes colour, roughness and normal maps as WebP into public/tex/.

Run from the app folder:  python scripts/make-textures.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, sobel

APP = Path(__file__).resolve().parent.parent
SRC = APP.parent / "image"
OUT = APP / "public" / "tex"

# Corners in full-resolution photo pixels, in the order: start-top, end-top, end-bottom,
# start-bottom (start = near the cut end, end = far along the bar).
SIDES = {
    "billets": ("billets4", [(869, 682), (2361, 379), (2355, 781), (869, 1245)]),
    "round-bars": ("round-bars1", [(940, 700), (2190, 270), (2190, 630), (940, 1210)]),
    "square-bars": ("square-bars4", [(430, 610), (2480, 524), (2480, 970), (430, 1080)]),
    "hexagonal-bars": ("hexagonal-bars4", [(840, 864), (2200, 262), (2240, 446), (880, 1062)]),
    "angles": ("angles1", [(520, 510), (1980, 280), (1980, 680), (520, 1000)]),
    "channels": ("channels1", [(200, 712), (2520, 712), (2520, 956), (200, 956)]),
    "i-beams": ("i-beams3", [(180, 670), (2540, 670), (2540, 880), (180, 880)]),
}

# Cut ends: a quad on the end face, or a box well inside it. Sawn ends (billets and every
# section without a usable end in its photos) share the billet's cold-sawn face.
ENDS = {
    "sawn": ("billets4", [(375, 616), (814, 672), (820, 1249), (391, 1178)], "rolled"),
    "round-bars": ("round-bars1", [(515, 930), (795, 930), (795, 1230), (515, 1230)], "bright"),
    "hexagonal-bars": ("hexagonal-bars4", [(526, 940), (726, 940), (726, 1200), (526, 1200)], "bright"),
}

ROUGH = {"bright": 0.3, "rolled": 0.55, "scale": 0.68}
FINISH = {"billets": "scale", "round-bars": "bright", "hexagonal-bars": "bright"}


def perspective_coeffs(dst, src):
    """Coefficients PIL needs to map output rectangle points (dst) to photo points (src)."""
    a = []
    for (x, y), (u, v) in zip(dst, src):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    b = np.array(src, dtype=float).reshape(8)
    return np.linalg.solve(np.array(a, dtype=float), b).tolist()


def warp(img, quad, w, h):
    dst = [(0, 0), (w, 0), (w, h), (0, h)]
    return img.transform((w, h), Image.PERSPECTIVE, perspective_coeffs(dst, quad), Image.BICUBIC)


def flatten(arr, sigma):
    """Remove low-frequency light falloff, keep the surface detail and average tone."""
    out = np.empty_like(arr)
    mean = arr.reshape(-1, 3).mean(0)
    for c in range(3):
        low = gaussian_filter(arr[..., c], sigma, mode="reflect")
        out[..., c] = arr[..., c] / np.maximum(low, 1e-3) * mean[c]
    return np.clip(out, 0, 1)


def normal_map(lum, strength):
    h = gaussian_filter(lum, 0.8)
    dx = sobel(h, axis=1) * strength
    dy = sobel(h, axis=0) * strength
    n = np.dstack([-dx, -dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)


def save(arr, path, q=82):
    Image.fromarray(arr if arr.dtype == np.uint8 else (np.clip(arr, 0, 1) * 255).astype(np.uint8)).save(path, "WEBP", quality=q, method=6)


def build(slug, src, quad, w, h, sigma, rough, along_vertical, tag):
    img = Image.open(SRC / f"{src}.png").convert("RGB")
    flat = warp(img, quad, w, h)
    if along_vertical:  # the bar's length runs down the texture (v), across runs along u
        flat = flat.transpose(Image.Transpose.ROTATE_90)
    arr = np.asarray(flat, dtype=np.float32) / 255
    col = flatten(arr, sigma)
    if along_vertical:
        # Shine bands from the photo's lighting run the whole length of the bar. Divide each
        # column by its own average down the length so only real, local marks survive.
        for c in range(3):
            prof = gaussian_filter(col[..., c], (400, 1.5), mode="reflect")
            col[..., c] = np.clip(col[..., c] / np.maximum(prof, 1e-3) * col[..., c].mean(), 0, 1)
    lum = col @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    detail = lum - gaussian_filter(lum, 6)
    # Darker pits and scale read rougher; polished streaks read smoother.
    r = np.clip(rough - detail * 2.2 + (lum.mean() - lum) * 0.35, 0.08, 0.95)
    save(col, OUT / f"{slug}-{tag}.webp")
    save(np.dstack([r, r, r]), OUT / f"{slug}-{tag}-r.webp", 80)
    save(normal_map(lum, 2.4 if tag == "side" else 1.6), OUT / f"{slug}-{tag}-n.webp", 85)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for slug, (src, quad) in SIDES.items():
        rough = ROUGH[FINISH.get(slug, "rolled")]
        build(slug, src, quad, 2048, 512, 48, rough, True, "side")
        print("side", slug)
    for name, (src, quad, finish) in ENDS.items():
        build(name, src, quad, 512, 512, 90, ROUGH[finish] - 0.08, False, "end")
        print("end", name)


if __name__ == "__main__":
    main()
