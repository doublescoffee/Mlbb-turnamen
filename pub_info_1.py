ih = open("index.html").read()

old_fab = '<button id="btnOpenDrawer" class="fab-admin">🎛️ Tampilan</button>'
new_fab = '''<div class="pub-fab-bar">
    <button type="button" id="btnPubTeams" class="fab-pill dark-pill" onclick="window.openPubTeams && window.openPubTeams()">👥 Tim (<span id="pubTeamCount">0</span>)</button>
    <button type="button" id="btnPubRules" class="fab-pill dark-pill" onclick="window.openPubRules && window.openPubRules()">📜 Rules</button>
    <button type="button" id="btnOpenDrawer" class="fab-pill gold-pill">🎛️ Tampilan</button>
  </div>'''
assert old_fab in ih, "old_fab tidak ketemu"
ih = ih.replace(old_fab, new_fab)

pub_modals = """
  <div class="modal-backdrop hidden" id="pubTeamsModal">
    <div class="drawer-panel">
      <div class="drawer-head"><h3>👥 DAFTAR TIM TERDAFTAR</h3><button type="button" class="close-btn" onclick="document.getElementById('pubTeamsModal').classList.add('hidden')">✕</button></div>
      <div class="drawer-body" id="pubTeamsBody"></div>
    </div>
  </div>

  <div class="modal-backdrop hidden" id="pubRulesModal">
    <div class="drawer-panel">
      <div class="drawer-head"><h3>📜 RULES & PERATURAN TURNAMEN</h3><button type="button" class="close-btn" onclick="document.getElementById('pubRulesModal').classList.add('hidden')">✕</button></div>
      <div class="drawer-body">
        <div id="pubRulesContent" class="rules-box"></div>
      </div>
    </div>
  </div>
"""
ih = ih.replace("</body>", pub_modals + "\n</body>").replace("?v=66", "?v=67")
open("index.html", "w").write(ih)

ah = open("admin.html").read()
old_bo_card = '<div class="sec-card"><div class="sec-row"><label class="sec-label">Perebutan Juara 3'
new_rules_card = '''<div class="sec-card">
          <label class="sec-label">📜 Rules & Peraturan Turnamen (Tampil di Publik)</label>
          <textarea id="inpRules" class="field-inp" rows="6" style="font-size:11px;line-height:1.4;resize:vertical;" placeholder="Tulis peraturan turnamen..."></textarea>
          <button type="button" id="btnSaveRules" class="btn-full gold">Simpan Rules</button>
        </div>

        <div class="sec-card"><div class="sec-row"><label class="sec-label">Perebutan Juara 3'''
assert old_bo_card in ah, "old_bo_card tidak ketemu"
ah = ah.replace(old_bo_card, new_rules_card).replace("?v=66", "?v=67")
open("admin.html", "w").write(ah)

css = open("style.css").read()
css += """
.pub-fab-bar {
  position: fixed; right: 12px; bottom: 12px; display: flex; gap: 6px; z-index: 50;
}
.fab-pill {
  border: none; border-radius: 999px; padding: 8px 12px; font-size: 11px; font-weight: 800;
  box-shadow: 0 6px 20px rgba(0,0,0,0.65); cursor: pointer; touch-action: manipulation;
}
.gold-pill { background: linear-gradient(135deg, #d4b475, #b48e48); color: #161108; }
.dark-pill { background: #102429; color: #f3e5ab; border: 1px solid rgba(212, 180, 117, 0.45); }
.rules-box {
  background: #091619; border: 1px solid rgba(212, 180, 117, 0.3); border-radius: 8px;
  padding: 12px; font-size: 12px; line-height: 1.55; color: #e8ecef; white-space: pre-wrap;
  -webkit-user-select: text !important; user-select: text !important;
}
.rules-box strong { color: #f3e5ab; }
"""
open("style.css", "w").write(css)
print("BAGIAN 1 PUBLIK TIM & RULES OK")
