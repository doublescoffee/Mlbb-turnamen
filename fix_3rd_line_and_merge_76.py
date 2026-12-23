js = open("app.js").read()

# 1. Pastikan node Semifinal menyimpan koordinat xExit & yAnchor agar garis Juara 3 menyambung penuh dari Semifinal!
old_anchor = """        node.xRight = x + cardWidth;
        node.yAnchor = node.yCenter - 2;"""
new_anchor = """        node.xRight = x + cardWidth;
        node.xExit = x + cardWidth;
        node.yAnchor = node.yCenter - 2;"""
assert old_anchor in js, "old_anchor tidak ketemu"
js = js.replace(old_anchor, new_anchor)

# 2. Saat pindah mode 1 Bracket Full <-> 2 Bracket (A & B), gabungkan / bagi tim secara otomatis!
old_mode_fn = """  window.setBracketMode = (mode) => {
    const s = loadState();
    s.bracketMode = mode;
    s.results = {};
    currentBracketTab = "A";
    activeRoundFocus = "ALL";
    isManualZoom = false;
    saveState(s);
    setTimeout(() => focusRound("ALL", true), 50);
  };"""

new_mode_fn = """  window.setBracketMode = (mode) => {
    const s = loadState();
    if (mode === "single" && s.bracketMode === "split" && s.registeredTeamsB && s.registeredTeamsB.length > 0) {
      // Gabungkan Bracket A + Bracket B menjadi 1 Bracket Full
      s.registeredTeamsB.forEach((tm, idx) => {
        if (!s.registeredTeams.includes(tm)) {
          s.registeredTeams.push(tm);
          s.slots.push((s.slotsB && s.slotsB[idx]) || "");
        }
      });
      s.registeredTeamsB = [];
      s.slotsB = [];
    } else if (mode === "split" && s.bracketMode !== "split" && (!s.registeredTeamsB || s.registeredTeamsB.length === 0) && s.registeredTeams.length >= 4) {
      // Bagi rata tim dari 1 Bracket Full ke Bracket A & Bracket B
      const half = Math.ceil(s.registeredTeams.length / 2);
      s.registeredTeamsB = s.registeredTeams.slice(half);
      s.slotsB = s.slots.slice(half);
      s.registeredTeams = s.registeredTeams.slice(0, half);
      s.slots = s.slots.slice(0, half);
    }
    s.bracketMode = mode;
    s.results = {};
    adminTarget = "A";
    currentBracketTab = "A";
    activeRoundFocus = "ALL";
    isManualZoom = false;
    saveState(s);
    setTimeout(() => {
      if (mode === "split") focusSplitZone("ALL", true);
      else focusRound("ALL", true);
    }, 60);
  };"""

assert old_mode_fn in js, "old_mode_fn tidak ketemu"
js = js.replace(old_mode_fn, new_mode_fn)
js = js.replace('const APP_VERSION = "75";', 'const APP_VERSION = "76";')

open("app.js", "w").write(js)
open("version.json", "w").write('{"version": "76"}')

for fn in ["index.html", "admin.html"]:
    open(fn, "w").write(open(fn).read().replace("?v=75", "?v=76"))

print("FIX 3RD PLACE CONNECTOR & AUTO MERGE A+B v76 OK")
