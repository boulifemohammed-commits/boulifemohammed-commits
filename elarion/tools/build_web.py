"""Inlines world data and scripts into one self-contained web/elarion.html."""
import os, json
root=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")
rd=lambda p: open(os.path.join(root,p)).read()
lib=rd("web/worldgen.js")+"\n"+rd("web/mesher.js")
html=f"""<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>Elarion World Prototype</title>
<meta name="claude:search" content="A playable 3D terrain prototype of a fantasy open world with six regions. Walk or fly with touch or keyboard, jump between regions, cross borders and see the whole map. Terrain streams in chunks with levels of detail.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<style>
html,body{{margin:0;height:100%;overflow:hidden;background:#0b3464;font:13px system-ui,sans-serif;color:#fff;user-select:none;-webkit-user-select:none}}
canvas{{position:fixed;inset:0;width:100%;height:100%;touch-action:none}}
#hud{{position:fixed;left:8px;top:calc(8px + env(safe-area-inset-top));white-space:pre;background:#0b1c3599;border:1px solid #d9b56a88;border-radius:8px;padding:6px 9px;font-size:11px;pointer-events:none}}
.bar{{position:fixed;left:6px;right:6px;display:flex;gap:6px;flex-wrap:wrap;justify-content:center}}
button{{background:#0b1c35cc;color:#fff;border:1px solid #d9b56a;border-radius:8px;padding:9px 11px;font:inherit;touch-action:none}}
</style></head><body>
<canvas id="c"></canvas><div id="hud">Loading world…</div>
<div class="bar" style="bottom:calc(8px + env(safe-area-inset-bottom))" id="regions"></div>
<div class="bar" style="bottom:calc(108px + env(safe-area-inset-bottom))">
<button id="walk"></button><button id="speed"></button><button id="upb">▲ Up</button><button id="dnb">▼ Down</button><button id="tour">Cross a border</button><button id="map">World view</button></div>
<script id="lib">
{lib}
</script>
<script>const WORLD={json.dumps(json.loads(rd("data/world.json")),separators=(",",":"))};
{rd("web/models.js")}
{rd("web/app.js")}
</script></body></html>"""
open(os.path.join(root,"web/elarion.html"),"w").write(html)
