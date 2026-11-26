#!/usr/bin/env python3
"""
生成底栏「记一笔」那一格的图标 —— 一枚加号。

底栏图标是设计稿导出的静态资源，`tabbar-icons.py` 只管换色。
但这一格原来不是图标，是一枚压在圆键上的白色加号（24×24）——
它跟着圆键一起长大，圆键没了，加号得自己变成一枚图标。
所以这里补一枚底栏规格的加号：81×81 透明底，跟其余四枚同一套画布与笔重。

画法照 lucide 的 plus：24 视窗里的两条线，圆头，笔宽 2。
落到底栏的画布上时按 68px 见方缩放居中（其余四枚也是这个规格），
但十字本身放大到跨 20 个视窗单位 —— lucide 原版的 plus 只跨 14，
压在 81px 的画布上比旁边几枚小一圈，看着像少了一枚。

颜色不在这里定：这里只画形状，颜色交给 `tabbar-icons.py` 烤。
"""

from __future__ import annotations

from pathlib import Path

try:
    from PIL import Image, ImageDraw
except ImportError as exc:  # pragma: no cover - 环境问题，不是逻辑问题
    raise SystemExit(
        "这个脚本需要 Pillow。项目里的解释器是 .venv-assets/bin/python：\n"
        "  .venv-assets/bin/python scripts/gen-tabbar-plus.py"
    ) from exc

OUT_DIR = Path(__file__).resolve().parent.parent / "src" / "static" / "tabbar"

CANVAS = 81  # 微信官方建议的底栏图标尺寸
GLYPH = 68  # 24 视窗的图形落在这 81px 画布里的见方
VIEWBOX = 24  # lucide 的视窗
STROKE = 2  # lucide 的笔宽（视窗单位）
SUPERSAMPLE = 4  # 超采样倍数：先画大再缩小，边缘才是平滑的

# 十字在视窗里跨的单位。lucide 原版是 14（5→19），这里放大到 20。
SPAN = 20
SPAN_START = (VIEWBOX - SPAN) / 2  # = 2
SPAN_END = SPAN_START + SPAN  # = 22


def draw_cross() -> Image.Image:
    """画一枚圆头加号。返回 81×81 的 RGBA。"""
    big = CANVAS * SUPERSAMPLE
    im = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    draw = ImageDraw.Draw(im)

    scale = (GLYPH / VIEWBOX) * SUPERSAMPLE
    offset = (big - GLYPH * SUPERSAMPLE) / 2

    def to_px(v: float) -> float:
        return v * scale + offset

    width = STROKE * scale
    x1 = to_px(SPAN_START)
    x2 = to_px(SPAN_END)
    mid = to_px(VIEWBOX / 2)

    # 圆头是两根线加四个半圆端点 —— 直接画线的话端点是平的。
    draw.line([(x1, mid), (x2, mid)], fill=(0, 0, 0, 255), width=int(round(width)))
    draw.line([(mid, x1), (mid, x2)], fill=(0, 0, 0, 255), width=int(round(width)))

    r = width / 2
    for cx, cy in ((x1, mid), (x2, mid), (mid, x1), (mid, x2)):
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(0, 0, 0, 255))

    return im.resize((CANVAS, CANVAS), Image.LANCZOS)


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print(f"生成底栏加号 → {OUT_DIR}")

    shape = draw_cross()

    # 选中态那一枚形状一样，只是颜色不同 —— 加号没有「填充版」这回事。
    for name in ("plus", "plus-active"):
        shape.save(OUT_DIR / f"{name}.png")
        print(f"  {name}.png")


if __name__ == "__main__":
    main()