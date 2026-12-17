"""Build the single-file walkthrough with no network dependencies."""
import base64
from pathlib import Path

root = Path(__file__).resolve().parent
src = root / "src"
html = (src / "DIY-Center-Walkthrough.html").read_text()
html = html.replace('<script src="three.r128.min.js"></script>',
                    '<script>' + (src / "three.r128.min.js").read_text() + '</script>')
for asset in (src / "images").iterdir():
    if asset.suffix in (".png", ".webp"):
        data = base64.b64encode(asset.read_bytes()).decode()
        html = html.replace("images/" + asset.name, f"data:image/{asset.suffix[1:]};base64,{data}")
(root / "index.html").write_text(html)
publish = root / "dist"
publish.mkdir(exist_ok=True)
(publish / "index.html").write_text(html)
