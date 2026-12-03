#!/usr/bin/env python3
"""Transparent cutouts for the host-reaction template (src/kit/host/).

Usage:
    python3 scripts/kit_host_cutout.py <input_dir> <output_dir>
        [--model isnet-general-use] [--height 1400] [--previews docs/previews/host]

Takes every aligned PNG in <input_dir> (same pixel size, same framing, only the
expression differs) and writes one cutout per image to <output_dir> with the SAME
file name. All outputs have the exact same pixel size.

Why one shared mask: the template dissolves between two expressions in one box.
If each image had its own alpha, the silhouette would flicker at the edge during
the dissolve. So we take the per-pixel MAX (union) of all per-image masks and use
that one mask for every image.

Steps:
  1. rembg mask per image (isnet-general-use + alpha matting for hair).
  2. Zero the bottom-right 12% x 12% corner (watermark = background) on every mask.
  3. Union of all masks; warn if any mask differs from it by more than 3% of the area.
  4. Clean the union: drop specks, fill small holes, erode, feather.
  5. Decontaminate edge colour: every pixel that is not solidly inside the subject takes
     the colour of the nearest solid subject pixel (no grey fringe; the teal rim light on
     the right shoulder survives because it is inside the solid region).
  6. Crop all images to ONE box (bounding box of the union + padding, clamped to the
     frame so a bottom-anchored figure stays flat on the bottom edge) and scale to a
     common height. The height is reduced in steps if a PNG would break the repo's
     1 MB per-file limit (scripts/kit_size_guard.mjs).
  7. Fringe-check previews: each cutout over navy, white and black (JPG, <= 960 px wide,
     as the size guard requires for docs/previews).

Needs: pip install "rembg[cpu]" onnxruntime pillow numpy scipy   (pymatting comes with rembg)
First run downloads the model (about 180 MB) to ~/.u2net or ~/.rembg.
"""
from __future__ import annotations

import argparse
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

# Raw numbers live here (this is a tool, not a visual file).
TARGET_HEIGHT = 1400            # px, requested output height
MIN_HEIGHT = 700                # px, never shrink below this to fit the size limit
HEIGHT_STEP = 50                # px, shrink step when a PNG is too big
MAX_BYTES = 1_000_000           # kit_size_guard.mjs allows 1 MiB per tracked file; keep a margin
CORNER_FRACTION = 0.12          # bottom-right corner forced transparent (watermark)
UNION_WARN_FRACTION = 0.03      # warn if a single mask differs from the union by more than this
ERODE_PX = 2                    # alpha erosion radius
FEATHER_SIGMA = 1.0             # alpha feather (gaussian sigma, px)
TRUST_PX = 2                    # colour is trusted only this far inside the solid subject
SPECK_KEEP_FRACTION = 0.01      # keep mask islands at least this big (fraction of largest)
SPECK_REACH_PX = 12             # soft edge reach kept around a kept island
HOLE_MAX_FRACTION = 0.005       # fill mask holes up to this fraction of the subject
PAD_FRACTION = 0.02             # crop padding as a fraction of the box height
BBOX_ALPHA = 0.02               # alpha above this counts as subject for the bounding box
PREVIEW_MAX_WIDTH = 960         # size guard limit for docs/previews
PREVIEW_QUALITY = 88
PREVIEW_BACKGROUNDS = {"navy": (12, 20, 48), "white": (255, 255, 255), "black": (0, 0, 0)}
MATTING = dict(fg=240, bg=10, erode=10)


def disk(radius: int) -> np.ndarray:
    y, x = np.ogrid[-radius : radius + 1, -radius : radius + 1]
    return (x * x + y * y) <= radius * radius


def zero_corner(a: np.ndarray) -> None:
    h, w = a.shape
    a[h - round(h * CORNER_FRACTION) :, w - round(w * CORNER_FRACTION) :] = 0.0


def subject_mask(rgb: Image.Image, session) -> np.ndarray:
    """Soft mask 0..1 from rembg with alpha matting (hair). Warns if matting fell back."""
    from rembg.bg import alpha_matting_cutout

    raw = session.predict(rgb)[0]
    try:
        cut = alpha_matting_cutout(rgb, raw, MATTING["fg"], MATTING["bg"], MATTING["erode"])
        alpha = np.asarray(cut.getchannel("A"), dtype=np.float32) / 255.0
    except ValueError as err:
        print(f"  WARNING alpha matting failed ({err}); using the plain model mask", file=sys.stderr)
        alpha = np.asarray(raw.convert("L"), dtype=np.float32) / 255.0
    return alpha


def clean_union(union: np.ndarray) -> np.ndarray:
    """Drop specks, fill small holes, erode, feather, re-zero the watermark corner."""
    solid = union > 0.5
    labels, n = ndi.label(solid)
    if n == 0:
        raise SystemExit("ERROR: the union mask is empty, nothing was detected as subject")
    sizes = ndi.sum(solid, labels, index=np.arange(1, n + 1))
    keep_ids = 1 + np.flatnonzero(sizes >= sizes.max() * SPECK_KEEP_FRACTION)
    kept = np.isin(labels, keep_ids)
    near = ndi.distance_transform_edt(~kept) <= SPECK_REACH_PX
    a = np.where(near, union, 0.0).astype(np.float32)

    holes = ndi.binary_fill_holes(kept) & ~kept
    hl, hn = ndi.label(holes)
    if hn:
        hs = ndi.sum(holes, hl, index=np.arange(1, hn + 1))
        small = np.isin(hl, 1 + np.flatnonzero(hs <= kept.sum() * HOLE_MAX_FRACTION))
        a[small] = 1.0

    # mode="nearest": the photo crops the torso at the frame edge, so do not eat that edge
    a = ndi.grey_erosion(a, footprint=disk(ERODE_PX), mode="nearest")
    a = ndi.gaussian_filter(a, FEATHER_SIGMA, mode="nearest")
    zero_corner(a)
    return np.clip(a, 0.0, 1.0)


def decontaminate(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """Every non-solid pixel takes the colour of the nearest trusted (solid, inside) subject pixel."""
    trusted = ndi.grey_erosion(alpha, footprint=disk(TRUST_PX), mode="nearest") >= 0.995
    if not trusted.any():
        raise SystemExit("ERROR: no solid subject pixels found")
    _, (iy, ix) = ndi.distance_transform_edt(~trusted, return_indices=True)
    out = rgb[iy, ix]
    out[trusted] = rgb[trusted]
    return out


def bounding_box(alpha: np.ndarray) -> tuple[int, int, int, int]:
    ys, xs = np.where(alpha > BBOX_ALPHA)
    h, w = alpha.shape
    pad = round((ys.max() - ys.min() + 1) * PAD_FRACTION)
    return (max(0, xs.min() - pad), max(0, ys.min() - pad), min(w, xs.max() + 1 + pad), min(h, ys.max() + 1 + pad))


def build(rgba_crops: list[Image.Image], height: int) -> list[Image.Image]:
    w0, h0 = rgba_crops[0].size
    size = (round(w0 * height / h0), height)
    return [c.resize(size, Image.LANCZOS) for c in rgba_crops]


def png_bytes(im: Image.Image) -> int:
    buf = io.BytesIO()
    im.save(buf, "PNG", optimize=True, compress_level=9)
    return buf.tell()


def preview(im: Image.Image, bg: tuple[int, int, int]) -> Image.Image:
    base = Image.new("RGB", im.size, bg)
    base.paste(im, mask=im.getchannel("A"))
    if base.width > PREVIEW_MAX_WIDTH:
        base = base.resize((PREVIEW_MAX_WIDTH, round(base.height * PREVIEW_MAX_WIDTH / base.width)), Image.LANCZOS)
    return base


def main() -> int:
    ap = argparse.ArgumentParser(description="Shared-mask transparent cutouts for the host template")
    ap.add_argument("input_dir", type=Path)
    ap.add_argument("output_dir", type=Path)
    ap.add_argument("--model", default="isnet-general-use", help="rembg model (e.g. birefnet-general)")
    ap.add_argument("--height", type=int, default=TARGET_HEIGHT)
    ap.add_argument("--previews", type=Path, default=Path("docs/previews/host"))
    args = ap.parse_args()

    files = sorted(p for p in args.input_dir.iterdir() if p.suffix.lower() == ".png")
    if not files:
        print(f"ERROR: no PNG files in {args.input_dir}", file=sys.stderr)
        return 2
    rgbs = [Image.open(p).convert("RGB") for p in files]
    if len({im.size for im in rgbs}) != 1:
        print("ERROR: inputs must all have the same pixel size (aligned images): "
              + ", ".join(f"{p.name}={im.size}" for p, im in zip(files, rgbs)), file=sys.stderr)
        return 2

    from rembg import new_session

    session = new_session(args.model)
    masks = []
    for p, im in zip(files, rgbs):
        print(f"mask {p.name} ({args.model} + alpha matting)")
        m = subject_mask(im, session)
        zero_corner(m)
        masks.append(m)

    union = np.max(masks, axis=0)
    area = float(union.sum())
    worst = 0.0
    for p, m in zip(files, masks):
        diff = float((union - m).sum()) / area
        worst = max(worst, diff)
        flag = "  WARNING: more than 3% of the area" if diff > UNION_WARN_FRACTION else ""
        print(f"union-mask difference {p.name}: {diff * 100:.2f}% of the subject area{flag}")

    alpha = clean_union(union)
    box = bounding_box(alpha)
    box = tuple(int(v) for v in box)
    print(f"crop box (x0,y0,x1,y1) = {box}, source {rgbs[0].size[0]}x{rgbs[0].size[1]}")

    a8 = Image.fromarray((alpha * 255.0 + 0.5).astype(np.uint8), "L").crop(box)
    crops = []
    for im in rgbs:
        rgb = decontaminate(np.asarray(im, dtype=np.uint8), alpha)
        c = Image.fromarray(rgb, "RGB").crop(box)
        c.putalpha(a8)
        crops.append(c)

    height = args.height
    while True:
        outs = build(crops, height)
        biggest = max(png_bytes(o) for o in outs)
        if biggest <= MAX_BYTES or height - HEIGHT_STEP < MIN_HEIGHT:
            break
        height -= HEIGHT_STEP
    if height != args.height:
        print(f"NOTE height reduced {args.height} -> {height} px so the largest PNG fits the "
              f"{MAX_BYTES // 1000} KB repo limit (kit_size_guard.mjs)")
    if biggest > MAX_BYTES:
        print(f"WARNING largest PNG is {biggest} bytes, over the limit even at {height} px", file=sys.stderr)

    args.output_dir.mkdir(parents=True, exist_ok=True)
    args.previews.mkdir(parents=True, exist_ok=True)
    for p, o in zip(files, outs):
        dest = args.output_dir / p.name
        o.save(dest, "PNG", optimize=True, compress_level=9)
        print(f"wrote {dest} {o.size[0]}x{o.size[1]} {dest.stat().st_size} bytes")
        for name, bg in PREVIEW_BACKGROUNDS.items():
            pv = args.previews / f"{p.stem}-over-{name}.jpg"
            preview(o, bg).save(pv, "JPEG", quality=PREVIEW_QUALITY, optimize=True)
    print(f"final size {outs[0].size[0]}x{outs[0].size[1]}; worst union difference {worst * 100:.2f}%")
    return 0


if __name__ == "__main__":
    sys.exit(main())
