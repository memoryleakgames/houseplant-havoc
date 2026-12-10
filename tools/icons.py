"""Make the smaller icons from icons/icon-512.png. Run from the houseplant-havoc folder: python tools/icons.py"""
from PIL import Image

src = Image.open("icons/icon-512.png").convert("RGB")
for size in (192, 180, 32):
    src.resize((size, size), Image.LANCZOS).save(f"icons/icon-{size}.png", optimize=True)
print("done")
