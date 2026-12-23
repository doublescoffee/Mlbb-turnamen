old_btns = '''            <button id="btnPortrait" class="btn-full gold">📱 Potret</button>
            <button id="btnLandscape" class="btn-full dark-btn">🔄 Lanskap Miring</button>'''

new_btns = '''            <button type="button" id="btnPortrait" class="btn-full gold" onclick="window.setScreenMode && window.setScreenMode('portrait')">📱 Potret</button>
            <button type="button" id="btnLandscape" class="btn-full dark-btn" onclick="window.setScreenMode && window.setScreenMode('landscape-slim')">🔄 Lanskap Tipis</button>
            <button type="button" id="btnLandscapeFull" class="btn-full dark-btn" onclick="window.setScreenMode && window.setScreenMode('landscape-full')">⛶ Lanskap Full</button>'''

for fn in ["index.html", "admin.html"]:
    h = open(fn).read()
    h = h.replace('grid-template-columns:1fr 1fr;gap:8px;', 'grid-template-columns:1fr 1fr 1fr;gap:6px;', 1)
    assert old_btns in h, f"old_btns tidak ketemu di {fn}"
    h = h.replace(old_btns, new_btns).replace("?v=68", "?v=69")
    open(fn, "w").write(h)

css = open("style.css").read()
css += """
body.forced-landscape .fixed-top-header {
  padding: 4px 12px 2px 12px !important;
  display: flex !important;
  flex-direction: row !important;
  align-items: center !important;
  justify-content: space-between !important;
  gap: 8px !important;
}
body.forced-landscape .header-row-top,
body.forced-landscape .canvas-kicker {
  display: none !important;
}
body.forced-landscape .canvas-title {
  font-size: 14px !important;
  letter-spacing: 1px !important;
  white-space: nowrap !important;
}
body.forced-landscape .nav-bar-wrap {
  margin-top: 0 !important;
}
body.forced-landscape .rnav-btn {
  padding: 3px 7px !important;
  font-size: 9px !important;
}
body.forced-landscape .fixed-bottom-footer {
  padding: 2px 10px 3px 10px !important;
}
body.forced-landscape .canvas-footer {
  font-size: 7px !important;
  letter-spacing: 0.8px !important;
}
body.landscape-full-mode .fixed-top-header,
body.landscape-full-mode .fixed-bottom-footer {
  display: none !important;
}
"""
open("style.css", "w").write(css)
print("BAGIAN 1 LANSKAP TIPIS & FULL OK")
