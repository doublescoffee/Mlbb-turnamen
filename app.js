import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, onValue, update, get } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const fbApp = initializeApp({
  apiKey: "AIzaSyB6NuhiIuN3xIYAkcPA3t9TkdipcPgbGLw",
  authDomain: "doubles-coffee-a5cb8.firebaseapp.com",
  databaseURL: "https://doubles-coffee-a5cb8-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "doubles-coffee-a5cb8"
});
const fbDb = getDatabase(fbApp);
const stateRef = ref(fbDb, "mlbb_tournament/state");
const pinRef = ref(fbDb, "mlbb_tournament/pin");
let remotePin = null;
let hasRemoteData = false;

const SVG_NS = "http://" + "www.w3.org/2000/svg";
const STORAGE_KEY = "mlbb_bracket_clean_v1";
const PIN_KEY = "mlbb_bracket_pin_v1";
const APP_VERSION = "93";

const DEFAULT_STATE = {
  title: "KNOCKOUT",
  subtitle: "MLBB TOURNAMENT • ALL MATCH BO3",
  poweredBy: "POWERED BY DOUBLE'S COFFEE TOURNAMENT",
  sponsorLabel: "PRESENTED BY",
  sponsorLogos: [],
  rulesText: "*RULES & PERATURAN TURNAMEN MLBB*\n*DOUBLE' S COFFEE TOURNAMENT* ☕🔥\n\n*1. SYARAT & KOMPOSISI TIM*\n• 1 tim terdiri dari 5 pemain inti (wajib) dan maks. 1 pemain cadangan (opsional).\n• Wajib menggunakan akun (ID & Nickname) sesuai yang didaftarkan.\n• Dilarang menggunakan nama tim/nickname berbau SARA, kata kasar, atau pornografi.\n• Wajib bermain menggunakan Smartphone (HP). Dilarang menggunakan Tablet/iPad atau Emulator.\n• Dilarang menggunakan pemain joki/tidak terdaftar.\n\n*2. SISTEM & FORMAT PERTANDINGAN*\n• Mode: Custom – Draft Pick (5v5)\n• All Tier Rank & All Skin ON\n• Babak Penyisihan: Single Elimination (BO1)\n• Semifinal: Best of 3 (BO3)\n• Grand Final: Best of 3 (BO3) / Best of 5 (BO5)\n\n*3. PERATURAN TEKNIS & IN-GAME*\n• Koneksi internet, charger, headset, dan perlengkapan pribadi menjadi tanggung jawab masing-masing pemain.\n• Dilarang melakukan Chat All / Radio All yang bersifat provokatif, mengejek, atau menghina lawan.\n• Taunting menggunakan Recall / Emote diperbolehkan selama masih dalam batas wajar.\n• Pause Game:\n  - Babak Penyisihan: *3x pause*\n  - Semifinal & Final: Maks. 5x pause per tim (maks. 2 menit) jika ada kendala teknis, dengan konfirmasi wasit/panitia.\n\n*4. KETERLAMBATAN & SANKSI*\n• Setiap tim wajib hadir dan standby di lokasi/room 15-20 menit sebelum jadwal match.\n• Toleransi keterlambatan maksimal *15-20 menit* dari jadwal. Lebih dari itu, tim dinyatakan kalah *WO (Walk Out)*.\n• Segala bentuk kecurangan (cheat, map hack, script ilegal, atau sengaja memanfaatkan bug) akan langsung dikenakan sanksi *DISKUALIFIKASI*.\n• Keputusan wasit dan panitia bersifat mutlak serta tidak dapat diganggu gugat.\n\nRekomendasi provider : Telkom & M3\n\nJadwal technical meeting sabtu, 26 Desember 2026. Jam 15.00 wib harus sudah di tempat\n\nSelamat bertanding dan junjung tinggi sportivitas! 🏆☕\n*Salam Hangat, Panitia Double' S Coffee Tournament*",
  bracketMode: "single",
  isFinalBracket: false,
  registeredTeams: [],
  slots: [],
  roundFormats: {},
  results: {}
};

function normalizeState(st) {
  if (!st || typeof st !== "object") st = JSON.parse(JSON.stringify(DEFAULT_STATE));
  if (!Array.isArray(st.registeredTeams)) st.registeredTeams = Object.values(st.registeredTeams || {});
  if (!Array.isArray(st.slots)) st.slots = Object.values(st.slots || {});
  while (st.slots.length < st.registeredTeams.length) st.slots.push("");
  if (st.slots.length > st.registeredTeams.length) st.slots = st.slots.slice(0, st.registeredTeams.length);
  st.teams = st.slots.map((name, i) => (name && name.trim()) ? name.trim() : `TIM ${i + 1}`);
  if (!Array.isArray(st.registeredTeamsB)) st.registeredTeamsB = Object.values(st.registeredTeamsB || {});
  if (!Array.isArray(st.slotsB)) st.slotsB = Object.values(st.slotsB || {});
  while (st.slotsB.length < st.registeredTeamsB.length) st.slotsB.push("");
  if (st.slotsB.length > st.registeredTeamsB.length) st.slotsB = st.slotsB.slice(0, st.registeredTeamsB.length);
  st.teamsB = st.slotsB.map((name, i) => (name && name.trim()) ? name.trim() : `TIM ${i + 1}`);
  if (!st.roundFormats) st.roundFormats = {};
  if (!Array.isArray(st.sponsorLogos)) st.sponsorLogos = Object.values(st.sponsorLogos || {});
  if (!st.results) st.results = {};
  return st;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return normalizeState(JSON.parse(raw));
  } catch (e) {}
  return normalizeState(JSON.parse(JSON.stringify(DEFAULT_STATE)));
}

function saveState(st) {
  st = normalizeState(st);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(st));
  renderAll();
  set(stateRef, st).catch(() => {});
}

function getPin() {
  return remotePin || localStorage.getItem(PIN_KEY) || "1234";
}

let globalPinBuf = "";
function syncPinDots() {
  document.querySelectorAll("#pinDots span").forEach((d, i) => d.classList.toggle("filled", i < globalPinBuf.length));
}
window.pressPin = (num) => {
  if (globalPinBuf.length >= 4) return;
  globalPinBuf += String(num);
  syncPinDots();
  if (globalPinBuf.length === 4) {
    if (globalPinBuf === getPin()) {
      sessionStorage.setItem("mlbb_admin_unlocked", "1"); document.documentElement.classList.add("admin-unlocked");
      document.getElementById("pinOverlay").classList.add("hidden");
      renderAdminDrawer();
      document.getElementById("drawerBackdrop").classList.remove("hidden");
      setTimeout(fitToScreen, 60);
    } else {
      const hint = document.getElementById("pinHint");
      if (hint) { hint.textContent = "PIN salah! Default: 1234"; hint.style.color = "#fca5a5"; }
      globalPinBuf = "";
      setTimeout(syncPinDots, 250);
    }
  }
};
window.clearPin = () => { globalPinBuf = ""; syncPinDots(); };
window.delPin = () => { globalPinBuf = globalPinBuf.slice(0, -1); syncPinDots(); };

// Rumus Bagan Lurus 1..N dari atas ke bawah dengan label "Pemenang Match X"
function buildTreeStructure(teams, roundFormats, results, idPrefix = "") {
  const rounds = [];
  const n = teams.length;
  if (n < 2) return { rounds: [], champion: null };

  const entries = teams.map((name, idx) => ({
    type: "team", name, seed: idx + 1, yCenter: idx * 78 + 38
  }));

  let targetPow2 = 2;
  while (targetPow2 * 2 <= n) targetPow2 *= 2;
  const prelimMatches = n - targetPow2;

  let currentEntries = [];
  let rIndex = 0;
  let matchSeq = 1;

  if (prelimMatches > 0) {
    const bo = roundFormats[`${idPrefix}r_0`] || roundFormats["r_0"] || "BO3";
    const nodes = [];
    const playInCount = prelimMatches * 2;

    for (let i = 0; i < playInCount; i += 2) {
      const a = entries[i];
      const b = entries[i + 1];
      const id = `${idPrefix}r0-m${i / 2}`;
      const mNum = matchSeq++;
      const res = results[id] || { s1: null, s2: null };
      const yCenter = (a.yCenter + b.yCenter) / 2;
      const winner = (res.s1 !== null && res.s2 !== null && res.s1 !== res.s2) ? (res.s1 > res.s2 ? a.name : b.name) : null;
      const node = { id, matchNum: mNum, type: "match", round: 0, bo, t1: a.name, t2: b.name, s1: res.s1, s2: res.s2, winner, yCenter, fromA: a, fromB: b };
      nodes.push(node);
      currentEntries.push({ type: "matchRef", name: winner || `Pemenang Match ${mNum}`, isPending: !winner, yCenter, sourceNode: node });
    }

    for (let i = playInCount; i < n; i++) {
      const t = entries[i];
      const passNode = { id: `${idPrefix}r0-pass-${i}`, type: "pass", round: 0, name: t.name, yCenter: t.yCenter, fromA: t };
      nodes.push(passNode);
      currentEntries.push({ type: "matchRef", name: t.name, isPending: /^TIM \d+$/.test(t.name), yCenter: t.yCenter, sourceNode: passNode });
    }

    rounds.push({ index: 0, bo, nodes });
    rIndex = 1;
  } else {
    currentEntries = entries.map(e => ({ ...e, isPending: /^TIM \d+$/.test(e.name) }));
  }

  while (currentEntries.length > 1) {
    const bo = roundFormats[`${idPrefix}r_${rIndex}`] || roundFormats[`r_${rIndex}`] || (currentEntries.length === 2 ? "BO5" : "BO3");
    const nodes = [];
    const nextEntries = [];

    for (let i = 0; i < currentEntries.length; i += 2) {
      const a = currentEntries[i];
      const b = currentEntries[i + 1];
      const id = `${idPrefix}r${rIndex}-m${i / 2}`;
      const mNum = matchSeq++;
      const res = results[id] || { s1: null, s2: null };
      const yCenter = (a.yCenter + b.yCenter) / 2;
      const winner = (res.s1 !== null && res.s2 !== null && res.s1 !== res.s2) ? (res.s1 > res.s2 ? a.name : b.name) : null;
      const node = {
        id, matchNum: mNum, type: "match", round: rIndex, bo,
        t1: a.name, t2: b.name, muted1: Boolean(a.isPending), muted2: Boolean(b.isPending),
        s1: res.s1, s2: res.s2, winner, yCenter, fromA: a, fromB: b
      };
      nodes.push(node);
      nextEntries.push({ type: "matchRef", name: winner || `Pemenang Match ${mNum}`, isPending: !winner, yCenter, sourceNode: node });
    }

    rounds.push({ index: rIndex, bo, nodes });
    currentEntries = nextEntries;
    rIndex++;
  }

  return { rounds, champion: currentEntries[0] || null };
}

function getRoundName(rIdx, totalRounds, teamCount = 8) {
  const diff = totalRounds - 1 - rIdx;
  if (diff === 0) return "GRAND FINAL";
  if (diff === 1) return "SEMIFINAL";
  if (diff === 2) {
    if (rIdx === 0 && teamCount < 8) return "ROUND 1";
    return "8 BESAR";
  }
  if (diff === 3) {
    if (rIdx === 0 && teamCount < 16) return "ROUND 1";
    return "16 BESAR";
  }
  if (rIdx === 0) return "ROUND 1";
  return `ROUND ${rIdx + 1}`;
}

const isAdminMode = document.body.dataset.mode === "admin";
let activeMatchNode = null;
let currentBracketTab = "A";
let adminTarget = "A";
window.setAdminTarget = (t) => { adminTarget = t; renderAll(); };
window.setSplitLayout = (ly) => { const s = loadState(); s.splitLayout = ly; saveState(s); };
let activeRoundFocus = "ALL";
let totalRoundsCache = 1;

window.switchBracketTab = (tab) => {
  currentBracketTab = tab;
  document.querySelectorAll("#bracketTabs .btab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  activeRoundFocus = "ALL";
  isManualZoom = false;
  renderBracket();
  setTimeout(() => focusRound("ALL", true), 40);
};

window.focusRound = (roundTarget, smooth = true) => {
  activeRoundFocus = roundTarget;
  document.querySelectorAll("#roundNavBar .rnav-btn").forEach(b => b.classList.toggle("active", b.dataset.r === String(roundTarget)));
  if (smooth) treeEl.classList.add("smooth-cam");
  else treeEl.classList.remove("smooth-cam");
  isManualZoom = false;

  if (isLandscapeMode && window.innerWidth <= window.innerHeight) document.body.classList.add("forced-landscape");
  else document.body.classList.remove("forced-landscape");

  const fullW = parseFloat(treeEl.style.width) || treeEl.scrollWidth || 820;
  const fullH = parseFloat(treeEl.style.height) || treeEl.scrollHeight || 380;
  const viewW = viewportEl.clientWidth || 360;
  const viewH = viewportEl.clientHeight || 520;

  if (roundTarget === "ALL") {
    const rawFit = Math.min(1, (viewW - 20) / fullW, (viewH - 20) / fullH);
    minFitZoom = Math.max(0.24, +rawFit.toFixed(3));
    zoomLevel = minFitZoom;
    panX = Math.round((viewW - fullW * zoomLevel) / 2);
    panY = Math.round((viewH - fullH * zoomLevel) / 2);
    updateTransform();
    return;
  }

  const colWidth = 268, cardWidth = 196;
  const rIdx = Number(roundTarget);
  const colCenterX = rIdx * colWidth + (cardWidth / 2);
  const targetScale = Math.min(1.25, Math.max(0.58, Math.min((viewW - 32) / 230, ((viewH - 24) / fullH) * 1.35)));
  zoomLevel = +targetScale.toFixed(3);
  panX = Math.round((viewW / 2) - (colCenterX * zoomLevel));
  panY = (fullH * zoomLevel > viewH) ? 14 : Math.round((viewH - fullH * zoomLevel) / 2);
  updateTransform();
};

let splitFocusZones = {};
window.focusSplitZone = (zoneKey, smooth = true) => {
  activeRoundFocus = zoneKey;
  document.querySelectorAll("#roundNavBar .rnav-btn").forEach(b => b.classList.toggle("active", b.dataset.r === String(zoneKey)));
  if (smooth) treeEl.classList.add("smooth-cam"); else treeEl.classList.remove("smooth-cam");
  isManualZoom = false;
  if (isLandscapeMode && window.innerWidth <= window.innerHeight) document.body.classList.add("forced-landscape");
  else document.body.classList.remove("forced-landscape");
  const fullW = parseFloat(treeEl.style.width) || 900, fullH = parseFloat(treeEl.style.height) || 500;
  const viewW = viewportEl.clientWidth || 360, viewH = viewportEl.clientHeight || 520;
  if (zoneKey === "ALL" || !splitFocusZones[zoneKey]) {
    minFitZoom = Math.max(0.18, +Math.min(1, (viewW - 20) / fullW, (viewH - 20) / fullH).toFixed(3));
    zoomLevel = minFitZoom;
    panX = Math.round((viewW - fullW * zoomLevel) / 2);
    panY = Math.round((viewH - fullH * zoomLevel) / 2);
    updateTransform(); return;
  }
  const z = splitFocusZones[zoneKey];
  zoomLevel = +Math.min(1.2, Math.max(0.35, Math.min((viewW - 28) / z.w, (viewH - 24) / z.h))).toFixed(3);
  panX = Math.round((viewW / 2) - (z.cx * zoomLevel));
  panY = Math.round((viewH / 2) - (z.cy * zoomLevel));
  updateTransform();
};
function drawGrandFinalBox(stage, x, y, node) {
  const box = document.createElement("div");
  const isP1 = node.t1 === "JUARA BRACKET A", isP2 = node.t2 === "JUARA BRACKET B";
  const canScore = isAdminMode && !isP1 && !isP2;
  box.className = "match-box" + (canScore ? " clickable" : "");
  box.style.left = `${x}px`; box.style.top = `${y}px`;
  const w1 = node.winner && node.winner === node.t1, w2 = node.winner && node.winner === node.t2;
  box.innerHTML = `<div class="match-label">🏆 GRAND FINAL (A vs B)</div><div class="team-row ${w1?"winner":w2?"loser":""} ${isP1?"tbd":""}"><span class="team-name">${node.t1}</span><span class="team-score">${node.s1!==null?node.s1:"-"}</span></div><div class="team-row ${w2?"winner":w1?"loser":""} ${isP2?"tbd":""}"><span class="team-name">${node.t2}</span><span class="team-score">${node.s2!==null?node.s2:"-"}</span></div>`;
  if (canScore) box.onclick = () => openScoreDialog(node, "GRAND FINAL");
  stage.appendChild(box);
}


function drawRoundColumn(stage, svg, round, rIdx, x, colWidth, cardWidth, roundTitle, isMirror) {
  round.nodes.forEach((node) => {
    if (node.type === "match") {
      const box = document.createElement("div");
      const isP1 = Boolean(node.muted1) || /^TIM \d+$/.test(node.t1) || node.t1.startsWith("Pemenang Match");
      const isP2 = Boolean(node.muted2) || /^TIM \d+$/.test(node.t2) || node.t2.startsWith("Pemenang Match");
      const canScore = isAdminMode && !isP1 && !isP2;
      box.className = "match-box" + (canScore ? " clickable" : "");
      box.style.left = `${x}px`; box.style.top = `${node.yCenter - 36}px`;
      const w1 = node.winner && node.winner === node.t1, w2 = node.winner && node.winner === node.t2;
      box.innerHTML = `<div class="match-label">MATCH ${node.matchNum} • ${roundTitle}</div><div class="team-row ${w1?"winner":w2?"loser":""} ${isP1?"tbd":""}"><span class="team-name">${node.t1}</span><span class="team-score">${node.s1!==null?node.s1:"-"}</span></div><div class="team-row ${w2?"winner":w1?"loser":""} ${isP2?"tbd":""}"><span class="team-name">${node.t2}</span><span class="team-score">${node.s2!==null?node.s2:"-"}</span></div>`;
      if (canScore) box.onclick = () => openScoreDialog(node, roundTitle);
      stage.appendChild(box);
      node.xExit = isMirror ? x : (x + cardWidth); node.yAnchor = node.yCenter - 2;
    } else if (node.type === "pass") {
      node.xExit = isMirror ? (x + cardWidth) : x; node.yAnchor = node.yCenter - 2;
    }
    if (rIdx > 0 && node.type === "match") {
      const srcA = node.fromA.sourceNode, srcB = node.fromB.sourceNode;
      const targetX = isMirror ? (x + cardWidth) : x;
      const midX = isMirror ? (targetX + 36) : (targetX - 36);
      if (srcA.type !== "pass") drawElbow(svg, srcA.xExit, srcA.yAnchor, midX, node.yAnchor, targetX, Boolean(srcA.winner));
      if (srcB.type !== "pass") drawElbow(svg, srcB.xExit, srcB.yAnchor, midX, node.yAnchor, targetX, Boolean(srcB.winner));
      const pill = document.createElement("div");
      pill.className = "bo-pill"; pill.style.left = `${midX}px`; pill.style.top = `${node.yAnchor}px`;
      pill.textContent = node.bo; stage.appendChild(pill);
    }
  });
}
function drawChampionCard(stage, x, y, title, winnerName) {
  const c = document.createElement("div"); c.className = "champ-card";
  c.style.left = `${x}px`; c.style.top = `${y - 38}px`;
  c.innerHTML = `<div class="champ-crown">🏆</div><div class="champ-title">${title}</div><div class="champ-name">${winnerName}</div>`;
  stage.appendChild(c);
}


function renderUnifiedSplitBracket(state, stage, navBar) {
  const teamsA = state.teams || [], teamsB = state.teamsB || [];
  if (teamsA.length < 2 || teamsB.length < 2) {
    stage.style.width = "340px"; stage.style.height = "160px";
    stage.innerHTML = `<div style="padding:28px;text-align:center;color:#8b999e;font-size:12px;font-weight:700;">Minimal 2 tim di Bracket A dan 2 tim di Bracket B.</div>`;
    if (navBar) navBar.innerHTML = ""; return;
  }
  const layout = state.splitLayout || "stack";
  const treeA = buildTreeStructure(teamsA, state.roundFormats, state.results, "A_");
  const treeB = buildTreeStructure(teamsB, state.roundFormats, state.results, "B_");
  const champA = (treeA.champion && treeA.champion.sourceNode && treeA.champion.sourceNode.winner) || "JUARA BRACKET A";
  const champB = (treeB.champion && treeB.champion.sourceNode && treeB.champion.sourceNode.winner) || "JUARA BRACKET B";
  const gfId = "GF_final", gfBo = state.roundFormats["r_gf"] || "BO5";
  const gfRes = state.results[gfId] || { s1: null, s2: null };
  const gfWinner = (gfRes.s1 !== null && gfRes.s2 !== null && gfRes.s1 !== gfRes.s2) ? (gfRes.s1 > gfRes.s2 ? champA : champB) : null;

  if (navBar) {
    navBar.innerHTML = `<button class="rnav-btn ${activeRoundFocus==="ALL"?"active":""}" data-r="ALL" onclick="window.focusSplitZone('ALL', true)">SEMUA</button><button class="rnav-btn ${activeRoundFocus==="A"?"active":""}" data-r="A" onclick="window.focusSplitZone('A', true)">BRACKET A</button><button class="rnav-btn ${activeRoundFocus==="B"?"active":""}" data-r="B" onclick="window.focusSplitZone('B', true)">BRACKET B</button><button class="rnav-btn ${activeRoundFocus==="GF"?"active":""}" data-r="GF" onclick="window.focusSplitZone('GF', true)">🏆 GRAND FINAL</button>`;
  }

  const colWidth = 268, cardWidth = 196, hA = teamsA.length * 78 + 30, hB = teamsB.length * 78 + 30;
  const maxRounds = Math.max(treeA.rounds.length, treeB.rounds.length);

  if (layout === "mirror") {
    const centerColX = maxRounds * colWidth + 24;
    const totalWidth = centerColX + cardWidth + 24 + maxRounds * colWidth;
    const totalHeight = Math.max(hA, hB, 320);
    stage.style.width = `${totalWidth}px`; stage.style.height = `${totalHeight}px`;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "connector-svg"); svg.setAttribute("width", totalWidth); svg.setAttribute("height", totalHeight);
    stage.appendChild(svg);

    const offYA = Math.round((totalHeight - hA) / 2), offYB = Math.round((totalHeight - hB) / 2);
    treeA.rounds.forEach((r, i) => { r.nodes.forEach(n => n.yCenter += offYA); drawRoundColumn(stage, svg, r, i, (maxRounds - treeA.rounds.length + i) * colWidth, colWidth, cardWidth, `A • ${getRoundName(i, treeA.rounds.length, teamsA.length)}`, false); });
    treeB.rounds.forEach((r, i) => { r.nodes.forEach(n => n.yCenter += offYB); const x = totalWidth - cardWidth - ((maxRounds - treeB.rounds.length + i) * colWidth); drawRoundColumn(stage, svg, r, i, x, colWidth, cardWidth, `B • ${getRoundName(i, treeB.rounds.length, teamsB.length)}`, true); });

    const gfY = Math.round(totalHeight / 2) - 45, finA = treeA.champion.sourceNode, finB = treeB.champion.sourceNode;
    drawElbow(svg, finA.xExit, finA.yAnchor, centerColX - 36, gfY + 34, centerColX, Boolean(finA.winner));
    drawElbow(svg, finB.xExit, finB.yAnchor, centerColX + cardWidth + 36, gfY + 34, centerColX + cardWidth, Boolean(finB.winner));
    const pill = document.createElement("div"); pill.className = "bo-pill"; pill.style.left = `${centerColX + cardWidth / 2}px`; pill.style.top = `${gfY - 12}px`; pill.textContent = `FINAL • ${gfBo}`; stage.appendChild(pill);
    drawGrandFinalBox(stage, centerColX, gfY, { id: gfId, matchNum: "FINAL", bo: gfBo, t1: champA, t2: champB, s1: gfRes.s1, s2: gfRes.s2, winner: gfWinner });
    drawChampionCard(stage, centerColX, gfY + 125, "CHAMPION", gfWinner || "MENUNGGU FINAL");
    if (state.hasThirdPlace) { const box3Y = gfY + 195; if (box3Y + 100 > totalHeight) { stage.style.height = `${box3Y + 105}px`; svg.setAttribute("height", box3Y + 105); } drawThirdPlaceBlock(stage, svg, finA, finB, centerColX, box3Y, null, state, "SPLIT_"); }
    splitFocusZones = { A: { cx: (maxRounds * colWidth) / 2, cy: totalHeight / 2, w: maxRounds * colWidth + 40, h: hA }, B: { cx: totalWidth - (maxRounds * colWidth) / 2, cy: totalHeight / 2, w: maxRounds * colWidth + 40, h: hB }, GF: { cx: centerColX + cardWidth / 2, cy: totalHeight / 2, w: 320, h: 300 } };
  } else {
    const gapY = 46, totalHeight = hA + gapY + hB, gfColX = maxRounds * colWidth + 20, champColX = gfColX + colWidth, totalWidth = champColX + cardWidth + 20;
    stage.style.width = `${totalWidth}px`; stage.style.height = `${totalHeight}px`;
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "connector-svg"); svg.setAttribute("width", totalWidth); svg.setAttribute("height", totalHeight);
    stage.appendChild(svg);

    treeA.rounds.forEach((r, i) => drawRoundColumn(stage, svg, r, i, (maxRounds - treeA.rounds.length + i) * colWidth, colWidth, cardWidth, `BRACKET A • ${getRoundName(i, treeA.rounds.length, teamsA.length)}`, false));
    const offsetB = hA + gapY;
    treeB.rounds.forEach((r, i) => { r.nodes.forEach(n => n.yCenter += offsetB); drawRoundColumn(stage, svg, r, i, (maxRounds - treeB.rounds.length + i) * colWidth, colWidth, cardWidth, `BRACKET B • ${getRoundName(i, treeB.rounds.length, teamsB.length)}`, false); });

    const finA = treeA.champion.sourceNode, finB = treeB.champion.sourceNode, gfCenterY = (finA.yAnchor + finB.yAnchor) / 2, midX = gfColX - 38;
    drawElbow(svg, finA.xExit, finA.yAnchor, midX, gfCenterY, gfColX, Boolean(finA.winner));
    drawElbow(svg, finB.xExit, finB.yAnchor, midX, gfCenterY, gfColX, Boolean(finB.winner));
    const pill = document.createElement("div"); pill.className = "bo-pill"; pill.style.left = `${midX}px`; pill.style.top = `${gfCenterY}px`; pill.textContent = gfBo; stage.appendChild(pill);
    drawGrandFinalBox(stage, gfColX, gfCenterY - 34, { id: gfId, matchNum: "FINAL", bo: gfBo, t1: champA, t2: champB, s1: gfRes.s1, s2: gfRes.s2, winner: gfWinner });
    drawStraight(svg, gfColX + cardWidth, gfCenterY, champColX, Boolean(gfWinner));
    drawChampionCard(stage, champColX, gfCenterY, "CHAMPION", gfWinner || "MENUNGGU FINAL");
    if (state.hasThirdPlace) { const box3Y = gfCenterY + 84; if (box3Y + 95 > totalHeight) { stage.style.height = `${box3Y + 100}px`; svg.setAttribute("height", box3Y + 100); } drawThirdPlaceBlock(stage, svg, finA, finB, gfColX, box3Y, champColX, state, "SPLIT_"); }
    splitFocusZones = { A: { cx: (maxRounds * colWidth) / 2, cy: hA / 2, w: maxRounds * colWidth + 40, h: hA + 20 }, B: { cx: (maxRounds * colWidth) / 2, cy: offsetB + hB / 2, w: maxRounds * colWidth + 40, h: hB + 20 }, GF: { cx: gfColX + cardWidth, cy: gfCenterY, w: 480, h: 260 } };
  }
}


window.toggleThirdPlace = () => {
  const s = loadState();
  s.hasThirdPlace = !s.hasThirdPlace;
  saveState(s);
};

function getLoserFromNode(node) {
  if (!node || !node.winner) return null;
  return node.winner === node.t1 ? node.t2 : node.t1;
}

function drawThirdPlaceBlock(stage, svg, src1, src2, boxX, boxY, cardX, state, idPrefix) {
  const cardWidth = 196;
  const loser1 = getLoserFromNode(src1) || "KALAH SEMIFINAL 1";
  const loser2 = getLoserFromNode(src2) || "KALAH SEMIFINAL 2";
  const isP1 = !getLoserFromNode(src1);
  const isP2 = !getLoserFromNode(src2);

  const mId = `${idPrefix}3rd_match`;
  const bo = state.roundFormats["r_3rd"] || "BO3";
  const res = state.results[mId] || { s1: null, s2: null };
  const winner = (res.s1 !== null && res.s2 !== null && res.s1 !== res.s2) ? (res.s1 > res.s2 ? loser1 : loser2) : null;

  const anchorY = boxY + 34;
  const midX = boxX - 28;
  if (src1 && src1.xExit !== undefined) drawElbow(svg, src1.xExit, src1.yAnchor, midX, anchorY, boxX, !isP1);
  if (src2 && src2.xExit !== undefined) drawElbow(svg, src2.xExit, src2.yAnchor, midX, anchorY, boxX, !isP2);

  const pill = document.createElement("div");
  pill.className = "bo-pill";
  pill.style.left = `${midX}px`;
  pill.style.top = `${anchorY}px`;
  pill.textContent = bo;
  stage.appendChild(pill);

  const box = document.createElement("div");
  const canScore = isAdminMode && !isP1 && !isP2;
  box.className = "match-box" + (canScore ? " clickable" : "");
  box.style.left = `${boxX}px`;
  box.style.top = `${boxY}px`;
  const w1 = winner && winner === loser1, w2 = winner && winner === loser2;
  box.innerHTML = `
    <div class="match-label" style="color:#e6a15c;">🥉 PEREBUTAN JUARA 3</div>
    <div class="team-row ${w1?"winner":w2?"loser":""} ${isP1?"tbd":""}">
      <span class="team-name">${loser1}</span>
      <span class="team-score">${res.s1!==null?res.s1:"-"}</span>
    </div>
    <div class="team-row ${w2?"winner":w1?"loser":""} ${isP2?"tbd":""}">
      <span class="team-name">${loser2}</span>
      <span class="team-score">${res.s2!==null?res.s2:"-"}</span>
    </div>
  `;
  const nodeObj = { id: mId, matchNum: "3RD", bo, t1: loser1, t2: loser2, s1: res.s1, s2: res.s2, winner };
  if (canScore) box.onclick = () => openScoreDialog(nodeObj, "PEREBUTAN JUARA 3");
  stage.appendChild(box);

  if (cardX !== null) {
    drawStraight(svg, boxX + cardWidth, anchorY, cardX, Boolean(winner));
    const c = document.createElement("div");
    c.className = "champ-card bronze";
    c.style.left = `${cardX}px`;
    c.style.top = `${anchorY - 34}px`;
    c.innerHTML = `<div class="champ-crown">🥉</div><div class="champ-title">JUARA 3</div><div class="champ-name">${winner || "MENUNGGU"}</div>`;
    stage.appendChild(c);
  }
}

function renderBracket() {
  const state = loadState();
  const isSplit = state.bracketMode === "split";
  if (!isSplit) currentBracketTab = "A";

  const isFinalBracket = Boolean(state.isFinalBracket);
  const statusTag = isFinalBracket ? "✅ BRACKET FINAL" : "⏳ SEMENTARA (URUTAN DAFTAR)";
  const subEl = document.getElementById("tourneySub");
  if (subEl) subEl.textContent = `${state.subtitle || "MLBB TOURNAMENT"} • ${statusTag}`;
  document.getElementById("canvasTitle").textContent = state.title || "KNOCKOUT";
  const footEl = document.getElementById("canvasFooter");
  if (footEl) footEl.textContent = state.poweredBy || "POWERED BY MLBB BRACKET SYSTEM";

  const tabsEl = document.getElementById("bracketTabs");
  if (tabsEl) tabsEl.classList.toggle("hidden", !isSplit);

  const stage = document.getElementById("treeStage");
  const navBar = document.getElementById("roundNavBar");
  stage.innerHTML = "";

  const checkTeams = (isSplit && currentBracketTab === "B") ? (state.teamsB || []) : (state.teams || []);
  if ((!isSplit || currentBracketTab !== "FINAL") && checkTeams.length < 2) {
    stage.style.width = "340px";
    stage.style.height = "150px";
    const brLbl = isSplit ? ` Bracket ${currentBracketTab}` : "";
    stage.innerHTML = `<div style="padding:28px;text-align:center;color:#8b999e;font-size:12px;font-weight:700;">Belum ada tim terdaftar di${brLbl}.<br/>Buka ⚙️ Admin untuk mulai mendaftarkan tim.</div>`;
    if (navBar) navBar.innerHTML = "";
    return;
  }

  let activeTeams = state.teams;
  let idPrefix = "";
  let endBadgeTitle = "CHAMPION";

  if (isSplit) {
    renderUnifiedSplitBracket(state, stage, navBar);
    return;
  }

  const { rounds, champion } = buildTreeStructure(
    activeTeams,
    isSplit && currentBracketTab === "FINAL" ? { r_0: state.roundFormats["r_gf"] || "BO5" } : state.roundFormats,
    state.results,
    idPrefix
  );

  totalRoundsCache = rounds.length;
  if (navBar) {
    let navHtml = `<button class="rnav-btn ${activeRoundFocus === "ALL" ? "active" : ""}" data-r="ALL" onclick="window.focusRound('ALL', true)">SEMUA</button>`;
    rounds.forEach((r, idx) => {
      const rTitle = (isSplit && currentBracketTab === "FINAL") ? "GRAND FINAL" : getRoundName(idx, rounds.length, activeTeams.length);
      navHtml += `<button class="rnav-btn ${String(activeRoundFocus) === String(idx) ? "active" : ""}" data-r="${idx}" onclick="window.focusRound(${idx}, true)">${rTitle}</button>`;
    });
    navHtml += `<button class="rnav-btn ${String(activeRoundFocus) === String(rounds.length) ? "active" : ""}" data-r="${rounds.length}" onclick="window.focusRound(${rounds.length}, true)">🏆 JUARA</button>`;
    navBar.innerHTML = navHtml;
  }

  const colWidth = 268, cardWidth = 196;
  const maxY = Math.max(220, activeTeams.length * 78 + 20);
  const totalWidth = (rounds.length + 1) * colWidth + 20;

  stage.style.width = `${totalWidth}px`;
  stage.style.height = `${maxY}px`;

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "connector-svg");
  svg.setAttribute("width", totalWidth);
  svg.setAttribute("height", maxY);
  stage.appendChild(svg);

  rounds.forEach((round, rIdx) => {
    const x = rIdx * colWidth;
    const roundTitle = (isSplit && currentBracketTab === "FINAL") ? "GRAND FINAL" : getRoundName(rIdx, rounds.length, activeTeams.length);

    round.nodes.forEach((node) => {
      if (node.type === "match") {
        const box = document.createElement("div");
        const isPending1 = Boolean(node.muted1) || /^TIM \d+$/.test(node.t1) || node.t1.startsWith("Pemenang Match") || node.t1.startsWith("JUARA BRACKET");
        const isPending2 = Boolean(node.muted2) || /^TIM \d+$/.test(node.t2) || node.t2.startsWith("Pemenang Match") || node.t2.startsWith("JUARA BRACKET");
        const canScore = isAdminMode && !isPending1 && !isPending2;

        box.className = "match-box" + (canScore ? " clickable" : "");
        box.style.left = `${x}px`;
        box.style.top = `${node.yCenter - 36}px`;

        const w1 = node.winner && node.winner === node.t1;
        const w2 = node.winner && node.winner === node.t2;

        box.innerHTML = `
          <div class="match-label">MATCH ${node.matchNum} • ${roundTitle}</div>
          <div class="team-row ${w1 ? "winner" : w2 ? "loser" : ""} ${isPending1 ? "tbd" : ""}">
            <span class="team-name">${node.t1}</span>
            <span class="team-score">${node.s1 !== null ? node.s1 : "-"}</span>
          </div>
          <div class="team-row ${w2 ? "winner" : w1 ? "loser" : ""} ${isPending2 ? "tbd" : ""}">
            <span class="team-name">${node.t2}</span>
            <span class="team-score">${node.s2 !== null ? node.s2 : "-"}</span>
          </div>
        `;
        if (canScore) box.onclick = () => openScoreDialog(node, roundTitle);
        stage.appendChild(box);
        node.xRight = x + cardWidth;
        node.xExit = x + cardWidth;
        node.yAnchor = node.yCenter - 2;
      } else if (node.type === "pass") {
        node.xRight = x;
        node.yAnchor = node.yCenter - 2;
      }

      if (rIdx > 0 && node.type === "match") {
        const srcA = node.fromA.sourceNode;
        const srcB = node.fromB.sourceNode;
        const midX = x - 36;
        const targetY = node.yAnchor;

        if (srcA.type !== "pass") drawElbow(svg, srcA.xRight, srcA.yAnchor, midX, targetY, x, Boolean(srcA.winner));
        if (srcB.type !== "pass") drawElbow(svg, srcB.xRight, srcB.yAnchor, midX, targetY, x, Boolean(srcB.winner));

        const pill = document.createElement("div");
        pill.className = "bo-pill";
        pill.style.left = `${midX}px`;
        pill.style.top = `${targetY}px`;
        pill.textContent = node.bo;
        stage.appendChild(pill);
      }
    });
  });

  if (champion && champion.sourceNode) {
    const finalNode = champion.sourceNode;
    const champX = rounds.length * colWidth;
    const champY = finalNode.yAnchor;

    drawStraight(svg, finalNode.xRight, champY, champX, Boolean(finalNode.winner));

    const champCard = document.createElement("div");
    champCard.className = "champ-card";
    champCard.style.left = `${champX}px`;
    champCard.style.top = `${champY - 38}px`;
    champCard.innerHTML = `<div class="champ-crown">🏆</div><div class="champ-title">${endBadgeTitle}</div><div class="champ-name">${finalNode.winner || "MENUNGGU FINAL"}</div>`;
    stage.appendChild(champCard);

    if (state.hasThirdPlace && rounds.length >= 2) {
      const sfNodes = rounds[rounds.length - 2].nodes.filter(n => n.type === "match");
      if (sfNodes.length >= 2) {
        const gfBoxX = (rounds.length - 1) * colWidth;
        const box3Y = Math.max(champY + 86, maxY - 76);
        if (box3Y + 95 > maxY) { stage.style.height = `${box3Y + 100}px`; svg.setAttribute("height", box3Y + 100); }
        drawThirdPlaceBlock(stage, svg, sfNodes[0], sfNodes[1], gfBoxX, box3Y, champX, state, "");
      }
    }
  }
}

function drawElbow(svg, x1, y1, midX, y2, x2, isWin) {
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", isWin ? "#e5c687" : "#4f6369");
  path.setAttribute("stroke-width", isWin ? "2.2" : "1.5");
  svg.appendChild(path);
}

function drawStraight(svg, x1, y, x2, isWin) {
  const line = document.createElementNS(SVG_NS, "line");
  line.setAttribute("x1", x1); line.setAttribute("y1", y);
  line.setAttribute("x2", x2); line.setAttribute("y2", y);
  line.setAttribute("stroke", isWin ? "#e5c687" : "#4f6369");
  line.setAttribute("stroke-width", isWin ? "2.2" : "1.5");
  svg.appendChild(line);
}

let zoomLevel = 1, minFitZoom = 0.35, isLandscapeMode = false, isManualZoom = false;
let panX = 0, panY = 0;
const frameEl = document.getElementById("bracketCanvas");
const treeEl = document.getElementById("treeStage");
const viewportEl = document.getElementById("viewport");
const btnPortrait = document.getElementById("btnPortrait");
const btnLandscape = document.getElementById("btnLandscape");

function updateTransform() {
  treeEl.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
  const lbl = document.getElementById("zoomLabel");
  if (lbl) lbl.textContent = `${Math.round(zoomLevel * 100)}%`;
}

function applyZoom(scale) {
  treeEl.classList.remove("smooth-cam");
  zoomLevel = Math.max(minFitZoom, Math.min(2.4, scale));
  if (!isManualZoom) { panX = 0; panY = 0; }
  updateTransform();
}

function fitToScreen() { focusRound(activeRoundFocus, false); }

let screenModeState = "portrait";
window.setScreenMode = async (mode) => {
  screenModeState = mode;
  isLandscapeMode = (mode === "landscape-slim" || mode === "landscape-full");
  isManualZoom = false;

  const bP = document.getElementById("btnPortrait");
  const bL = document.getElementById("btnLandscape");
  const bF = document.getElementById("btnLandscapeFull");
  if (bP) bP.className = "btn-full " + (mode === "portrait" ? "gold" : "dark-btn");
  if (bL) bL.className = "btn-full " + (mode === "landscape-slim" ? "gold" : "dark-btn");
  if (bF) bF.className = "btn-full " + (mode === "landscape-full" ? "gold" : "dark-btn");

  if (mode === "landscape-full") document.body.classList.add("landscape-full-mode");
  else document.body.classList.remove("landscape-full-mode");

  try {
    if (isLandscapeMode) {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {});
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape").catch(() => {});
    } else {
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen().catch(() => {});
    }
  } catch (e) {}
  setTimeout(() => {
    if (loadState().bracketMode === "split") focusSplitZone(activeRoundFocus, true);
    else focusRound(activeRoundFocus, true);
  }, 110);
};
document.getElementById("btnZoomIn").onclick = () => { isManualZoom = true; applyZoom(+(zoomLevel + 0.15).toFixed(2)); };
document.getElementById("btnZoomOut").onclick = () => { isManualZoom = true; applyZoom(+(zoomLevel - 0.15).toFixed(2)); };
document.getElementById("btnZoomReset").onclick = () => { isManualZoom = false; focusRound("ALL", true); };

let pinchStartDist = 0, pinchStartZoom = 1, dragStartX = 0, dragStartY = 0, startPanX = 0, startPanY = 0, isDraggingPan = false;

viewportEl.addEventListener("touchstart", (e) => {
  treeEl.classList.remove("smooth-cam");
  if (e.touches.length === 2) {
    e.preventDefault(); isDraggingPan = false;
    pinchStartDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    pinchStartZoom = zoomLevel; isManualZoom = true;
  } else if (e.touches.length === 1 && (isManualZoom || activeRoundFocus !== "ALL")) {
    isDraggingPan = true; dragStartX = e.touches[0].clientX; dragStartY = e.touches[0].clientY;
    startPanX = panX; startPanY = panY;
  }
}, { passive: false });

viewportEl.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && pinchStartDist > 0) {
    e.preventDefault();
    const dist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    applyZoom(+(pinchStartZoom * (dist / pinchStartDist)).toFixed(3));
  } else if (e.touches.length === 1 && isDraggingPan) {
    e.preventDefault();
    const dx = e.touches[0].clientX - dragStartX, dy = e.touches[0].clientY - dragStartY;
    if (document.body.classList.contains("forced-landscape")) { panX = startPanX + dy; panY = startPanY - dx; }
    else { panX = startPanX + dx; panY = startPanY + dy; }
    updateTransform();
  }
}, { passive: false });

viewportEl.addEventListener("touchend", (e) => { if (e.touches.length < 2) pinchStartDist = 0; if (e.touches.length === 0) isDraggingPan = false; });

let isMouseDragging = false, mouseStartX = 0, mouseStartY = 0, mousePanX = 0, mousePanY = 0;

viewportEl.addEventListener("wheel", (e) => {
  e.preventDefault();
  treeEl.classList.remove("smooth-cam");
  isManualZoom = true;
  const rect = viewportEl.getBoundingClientRect();
  const mx = e.clientX - rect.left;
  const my = e.clientY - rect.top;
  const prevZoom = zoomLevel;
  const factor = e.deltaY < 0 ? 1.12 : 0.89;
  const nextZoom = +Math.max(minFitZoom, Math.min(2.6, prevZoom * factor)).toFixed(3);
  panX = Math.round(mx - ((mx - panX) / prevZoom) * nextZoom);
  panY = Math.round(my - ((my - panY) / prevZoom) * nextZoom);
  zoomLevel = nextZoom;
  updateTransform();
}, { passive: false });

viewportEl.addEventListener("mousedown", (e) => {
  if (e.button !== 0 || e.target.closest(".match-box.clickable")) return;
  treeEl.classList.remove("smooth-cam");
  isManualZoom = true;
  isMouseDragging = true;
  mouseStartX = e.clientX;
  mouseStartY = e.clientY;
  mousePanX = panX;
  mousePanY = panY;
  viewportEl.style.cursor = "grabbing";
});

window.addEventListener("mousemove", (e) => {
  if (!isMouseDragging) return;
  const dx = e.clientX - mouseStartX;
  const dy = e.clientY - mouseStartY;
  if (document.body.classList.contains("forced-landscape")) {
    panX = mousePanX + dy;
    panY = mousePanY - dx;
  } else {
    panX = mousePanX + dx;
    panY = mousePanY + dy;
  }
  updateTransform();
});

window.addEventListener("mouseup", () => {
  if (isMouseDragging) {
    isMouseDragging = false;
    viewportEl.style.cursor = "grab";
  }
});
viewportEl.style.cursor = "grab";


document.getElementById("btnExportPng").onclick = async () => {
  if (!window.html2canvas) {
    await new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://" + "cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";
      s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }
  const prevZ = zoomLevel, prevX = panX, prevY = panY, prevR = activeRoundFocus;
  const wasForced = document.body.classList.contains("forced-landscape");
  document.body.classList.remove("forced-landscape");
  focusRound("ALL", false);
  const canvas = await window.html2canvas(frameEl, { backgroundColor: "#071316", scale: 2 });
  if (wasForced) document.body.classList.add("forced-landscape");
  activeRoundFocus = prevR; zoomLevel = prevZ; panX = prevX; panY = prevY; updateTransform();
  const link = document.createElement("a"); link.download = "mlbb-bracket.png"; link.href = canvas.toDataURL("image/png"); link.click();
};


const DEFAULT_RULES_TEXT = "*RULES & PERATURAN TURNAMEN MLBB*\n*DOUBLE' S COFFEE TOURNAMENT* ☕🔥\n\n*1. SYARAT & KOMPOSISI TIM*\n• 1 tim terdiri dari 5 pemain inti (wajib) dan maks. 1 pemain cadangan (opsional).\n• Wajib menggunakan akun (ID & Nickname) sesuai yang didaftarkan.\n• Dilarang menggunakan nama tim/nickname berbau SARA, kata kasar, atau pornografi.\n• Wajib bermain menggunakan Smartphone (HP). Dilarang menggunakan Tablet/iPad atau Emulator.\n• Dilarang menggunakan pemain joki/tidak terdaftar.\n\n*2. SISTEM & FORMAT PERTANDINGAN*\n• Mode: Custom – Draft Pick (5v5)\n• All Tier Rank & All Skin ON\n• Babak Penyisihan: Single Elimination (BO1)\n• Semifinal: Best of 3 (BO3)\n• Grand Final: Best of 3 (BO3) / Best of 5 (BO5)\n\n*3. PERATURAN TEKNIS & IN-GAME*\n• Koneksi internet, charger, headset, dan perlengkapan pribadi menjadi tanggung jawab masing-masing pemain.\n• Dilarang melakukan Chat All / Radio All yang bersifat provokatif, mengejek, atau menghina lawan.\n• Taunting menggunakan Recall / Emote diperbolehkan selama masih dalam batas wajar.\n• Pause Game:\n  - Babak Penyisihan: *3x pause*\n  - Semifinal & Final: Maks. 5x pause per tim (maks. 2 menit) jika ada kendala teknis, dengan konfirmasi wasit/panitia.\n\n*4. KETERLAMBATAN & SANKSI*\n• Setiap tim wajib hadir dan standby di lokasi/room 15-20 menit sebelum jadwal match.\n• Toleransi keterlambatan maksimal *15-20 menit* dari jadwal. Lebih dari itu, tim dinyatakan kalah *WO (Walk Out)*.\n• Segala bentuk kecurangan (cheat, map hack, script ilegal, atau sengaja memanfaatkan bug) akan langsung dikenakan sanksi *DISKUALIFIKASI*.\n• Keputusan wasit dan panitia bersifat mutlak serta tidak dapat diganggu gugat.\n\nRekomendasi provider : Telkom & M3\n\nJadwal technical meeting sabtu, 26 Desember 2026. Jam 15.00 wib harus sudah di tempat\n\nSelamat bertanding dan junjung tinggi sportivitas! 🏆☕\n*Salam Hangat, Panitia Double' S Coffee Tournament*";

window.openPubTeams = () => {
  const st = loadState();
  const body = document.getElementById("pubTeamsBody");
  if (!body) return;
  const isSp = st.bracketMode === "split";
  let html = "";

  const renderGroup = (title, regArr, slotArr) => {
    let g = `<div class="sec-card"><label class="sec-label">${title} (${regArr.length} Tim)</label>`;
    if (!regArr.length) {
      g += `<div style="font-size:12px;color:#8b999e;padding:6px 0;">Belum ada tim terdaftar.</div>`;
    } else {
      g += `<div style="display:flex;flex-direction:column;gap:5px;">`;
      regArr.forEach((tm, i) => {
        const sIdx = slotArr.indexOf(tm);
        const badge = sIdx >= 0
          ? `<span style="color:#4ade80;font-size:10px;font-weight:800;">✅ Slot #${sIdx + 1}</span>`
          : `<span style="color:#f3e5ab;font-size:10px;font-weight:700;">⏳ Menunggu Undian</span>`;
        g += `<div class="team-item-row"><span>${i + 1}. ${tm}</span>${badge}</div>`;
      });
      g += `</div>`;
    }
    return g + `</div>`;
  };

  if (isSp) {
    html += renderGroup("📅 BRACKET A (HARI 1)", st.registeredTeams || [], st.slots || []);
    html += renderGroup("📅 BRACKET B (HARI 2)", st.registeredTeamsB || [], st.slotsB || []);
  } else {
    html += renderGroup("DAFTAR PESERTA TERDAFTAR", st.registeredTeams || [], st.slots || []);
  }
  body.innerHTML = html;
  sessionStorage.setItem("mlbb_pub_modal", "teams"); document.getElementById("pubTeamsModal").classList.remove("hidden");
};

window.openPubRules = () => {
  const st = loadState();
  const box = document.getElementById("pubRulesContent");
  if (box) {
    const raw = (st.rulesText && st.rulesText.trim()) ? st.rulesText : DEFAULT_RULES_TEXT;
    const esc = raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    box.innerHTML = esc.replace(/\*([^*\n]+)\*/g, "<strong>$1</strong>");
  }
  sessionStorage.setItem("mlbb_pub_modal", "rules"); document.getElementById("pubRulesModal").classList.remove("hidden");
};


function renderSponsors(state) {
  const strip = document.getElementById("sponsorStrip");
  const lbl = document.getElementById("sponsorLabel");
  const box = document.getElementById("sponsorLogos");
  if (!strip || !box) return;
  const logos = state.sponsorLogos || [];
  if (!logos.length) {
    strip.classList.add("hidden");
    return;
  }
  strip.classList.remove("hidden");
  if (lbl) lbl.textContent = state.sponsorLabel || "PRESENTED BY";
  box.innerHTML = logos.map(src => `<img src="${src}" alt="Sponsor" />`).join('<span style="width:1px;height:14px;background:rgba(212,180,117,0.35);"></span>');
}

function renderAll() {
  renderBracket();
  renderSponsors(loadState());
  const stCnt = loadState();
  const totReg = (stCnt.registeredTeams || []).length + (stCnt.bracketMode === "split" ? (stCnt.registeredTeamsB || []).length : 0);
  const cntEl = document.getElementById("pubTeamCount");
  if (cntEl) cntEl.textContent = totReg;
  if (!isManualZoom) { if (loadState().bracketMode === "split") focusSplitZone(activeRoundFocus, false); else focusRound(activeRoundFocus, false); }
  if (isAdminMode) renderAdminDrawer();
}

function renderAdminDrawer() {
  const st = loadState();
  document.getElementById("inpTitle").value = st.title || "";
  document.getElementById("inpSub").value = st.subtitle || "";
  document.getElementById("inpPowered").value = st.poweredBy || "";

  const selSp = document.getElementById("selSponsorLabel");
  if (selSp) selSp.value = st.sponsorLabel || "PRESENTED BY";
  const spList = document.getElementById("sponsorAdminList");
  if (spList) {
    spList.innerHTML = "";
    (st.sponsorLogos || []).forEach((src, i) => {
      const wrap = document.createElement("div");
      wrap.style.cssText = "position:relative;background:#091619;border:1px solid #2b4248;border-radius:5px;padding:4px;";
      wrap.innerHTML = `<img src="${src}" style="height:26px;max-width:75px;object-fit:contain;display:block;" />`;
      const x = document.createElement("button");
      x.textContent = "✕";
      x.style.cssText = "position:absolute;top:-5px;right:-5px;background:#ef4444;color:#fff;border:none;border-radius:50%;width:16px;height:16px;font-size:10px;font-weight:900;cursor:pointer;";
      x.onclick = () => { const n = loadState(); n.sponsorLogos.splice(i, 1); saveState(n); };
      wrap.appendChild(x);
      spList.appendChild(wrap);
    });
  }

  const rInp = document.getElementById("inpRules");
  if (rInp) rInp.value = (st.rulesText && st.rulesText.trim()) ? st.rulesText : DEFAULT_RULES_TEXT;
  document.getElementById("teamCount").textContent = st.registeredTeams.length;

  const isSp = st.bracketMode === "split";
  if (!isSp) adminTarget = "A";
  document.getElementById("btnModeSingle").className = "btn-full " + (!isSp ? "gold" : "dark-btn");
  document.getElementById("btnModeSplit").className = "btn-full " + (isSp ? "gold" : "dark-btn");
  const daySw = document.getElementById("adminDaySwitch");
  if (daySw) { daySw.classList.toggle("hidden", !isSp); daySw.style.display = isSp ? "grid" : "none"; }
  const laySw = document.getElementById("adminLayoutSwitch");
  if (laySw) { laySw.classList.toggle("hidden", !isSp); laySw.style.display = isSp ? "grid" : "none"; }
  const isMir = (st.splitLayout || "stack") === "mirror";
  document.getElementById("btnLayoutStack").className = "btn-full " + (!isMir ? "gold" : "dark-btn");
  document.getElementById("btnLayoutMirror").className = "btn-full " + (isMir ? "gold" : "dark-btn");
  document.getElementById("btnEditA").className = "btn-full " + (adminTarget === "A" ? "gold" : "dark-btn");
  document.getElementById("btnEditB").className = "btn-full " + (adminTarget === "B" ? "gold" : "dark-btn");

  const regList = (isSp && adminTarget === "B") ? st.registeredTeamsB : st.registeredTeams;
  const slotList = (isSp && adminTarget === "B") ? st.slotsB : st.slots;
  const tagText = isSp ? ` (BRACKET ${adminTarget})` : "";
  document.getElementById("lblRegTitle").textContent = `1. Tim Terdaftar${tagText}`;
  document.getElementById("lblSlotTitle").textContent = `2. Isi Slot Bracket${tagText}`;
  document.getElementById("teamCount").textContent = regList.length;

  const listEl = document.getElementById("teamListAdmin");
  listEl.innerHTML = "";
  regList.forEach((team, idx) => {
    const row = document.createElement("div");
    row.className = "team-item-row";
    const inSlot = slotList.includes(team);
    row.innerHTML = `<span>${idx + 1}. ${team} ${inSlot ? '<small style="color:#4ade80;">(Masuk)</small>' : '<small style="color:#8b999e;">(Menunggu)</small>'}</span>`;
    const del = document.createElement("button");
    del.className = "mini-btn danger-mini"; del.textContent = "Hapus";
    del.onclick = () => {
      const next = loadState();
      const rArr = (next.bracketMode === "split" && adminTarget === "B") ? next.registeredTeamsB : next.registeredTeams;
      const sArr = (next.bracketMode === "split" && adminTarget === "B") ? next.slotsB : next.slots;
      const rem = rArr.splice(idx, 1)[0];
      for (let k = 0; k < sArr.length; k++) if (sArr[k] === rem) sArr[k] = "";
      sArr.pop(); next.results = {}; saveState(next);
    };
    row.appendChild(del); listEl.appendChild(row);
  });

  const slotListEl = document.getElementById("slotAssignList");
  slotListEl.innerHTML = "";
  slotList.forEach((assigned, sIdx) => {
    const row = document.createElement("div");
    row.className = "team-item-row";
    row.innerHTML = `<span>SLOT #${sIdx + 1}${tagText}</span>`;
    const sel = document.createElement("select");
    sel.className = "slot-select";
    const opt0 = document.createElement("option");
    opt0.value = ""; opt0.textContent = `-- TIM ${sIdx + 1} (Kosong) --`;
    sel.appendChild(opt0);
    regList.forEach(reg => {
      if (!slotList.includes(reg) || assigned === reg) {
        const opt = document.createElement("option");
        opt.value = reg; opt.textContent = reg;
        if (assigned === reg) opt.selected = true;
        sel.appendChild(opt);
      }
    });
    sel.onchange = () => {
      const next = loadState();
      const sArr = (next.bracketMode === "split" && adminTarget === "B") ? next.slotsB : next.slots;
      sArr[sIdx] = sel.value;
      next.isFinalBracket = next.slots.every(x => Boolean(x));
      next.results = {}; saveState(next);
    };
    row.appendChild(sel); slotListEl.appendChild(row);
  });

  const targetTeamsForBo = (isSp && adminTarget === "B") ? st.teamsB : st.teams;
  const boPrefix = isSp ? `${adminTarget}_` : "";
  const { rounds } = buildTreeStructure(targetTeamsForBo, st.roundFormats, st.results, boPrefix);
  const b3rd = document.getElementById("btnToggle3rd");
  if (b3rd) {
    const on3 = Boolean(st.hasThirdPlace);
    b3rd.textContent = on3 ? "✅ AKTIF" : "NONAKTIF";
    b3rd.className = "mini-btn " + (on3 ? "gold" : "dark-btn");
  }
  const boList = document.getElementById("roundBoList");
  boList.innerHTML = "";
  rounds.forEach((r, idx) => {
    const row = document.createElement("div");
    row.className = "bo-row";
    row.innerHTML = `<strong>${getRoundName(idx, rounds.length, st.teams.length)}</strong>`;
    const opts = document.createElement("div");
    opts.className = "bo-opts";
    ["BO1", "BO3", "BO5"].forEach(fmt => {
      const b = document.createElement("button");
      b.className = "bo-opt" + (r.bo === fmt ? " active" : "");
      b.textContent = fmt;
      b.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const next = loadState();
        if (!next.roundFormats || Array.isArray(next.roundFormats)) next.roundFormats = {};
        next.roundFormats[`${boPrefix}r_${idx}`] = fmt;
        next.results = {};
        saveState(next);
      };
      opts.appendChild(b);
    });
    row.appendChild(opts); boList.appendChild(row);
  });
  if (isSp) {
    const gfRow = document.createElement("div");
    gfRow.className = "bo-row";
    gfRow.innerHTML = `<strong>🏆 GRAND FINAL (A vs B)</strong>`;
    const gfOpts = document.createElement("div");
    gfOpts.className = "bo-opts";
    const curGf = st.roundFormats["r_gf"] || "BO5";
    ["BO1", "BO3", "BO5"].forEach(fmt => {
      const b = document.createElement("button");
      b.className = "bo-opt" + (curGf === fmt ? " active" : "");
      b.textContent = fmt;
      b.onclick = (e) => {
        e.preventDefault();
        const next = loadState();
        if (!next.roundFormats || Array.isArray(next.roundFormats)) next.roundFormats = {};
        next.roundFormats["r_gf"] = fmt;
        next.results = {};
        saveState(next);
      };
      gfOpts.appendChild(b);
    });
    gfRow.appendChild(gfOpts);
    boList.appendChild(gfRow);
  }
  if (st.hasThirdPlace) {
    const r3 = document.createElement("div");
    r3.className = "bo-row";
    r3.innerHTML = `<strong>🥉 PEREBUTAN JUARA 3</strong>`;
    const o3 = document.createElement("div");
    o3.className = "bo-opts";
    const cur3 = st.roundFormats["r_3rd"] || "BO3";
    ["BO1", "BO3", "BO5"].forEach(fmt => {
      const b = document.createElement("button");
      b.className = "bo-opt" + (cur3 === fmt ? " active" : "");
      b.textContent = fmt;
      b.onclick = (e) => {
        e.preventDefault();
        const next = loadState();
        if (!next.roundFormats || Array.isArray(next.roundFormats)) next.roundFormats = {};
        next.roundFormats["r_3rd"] = fmt;
        next.results = {};
        saveState(next);
      };
      o3.appendChild(b);
    });
    r3.appendChild(o3);
    boList.appendChild(r3);
  }
}

function openScoreDialog(node, roundTitle) {
  activeMatchNode = node;
  document.getElementById("scoreModalTitle").textContent = `MATCH ${node.matchNum} • ${roundTitle} (${node.bo})`;
  document.getElementById("scoreTeamsLabel").textContent = `${node.t1}  VS  ${node.t2}`;
  const grid = document.getElementById("scoreButtons");
  grid.innerHTML = "";
  const fmtClean = String(node.bo || "BO3").replace(/\s+/g, "").toUpperCase();
  document.getElementById("scoreModalTitle").textContent = `MATCH ${node.matchNum} • ${roundTitle} (${fmtClean})`;
  const choices = fmtClean === "BO1" ? [[1,0],[0,1]] : fmtClean === "BO5" ? [[3,0],[3,1],[3,2],[2,3],[1,3],[0,3]] : [[2,0],[2,1],[1,2],[0,2]];
  choices.forEach(([s1, s2]) => {
    const btn = document.createElement("button");
    btn.className = "score-choice";
    btn.textContent = `${s1}  -  ${s2}`;
    btn.onclick = () => {
      const st = loadState(); st.results[node.id] = { s1, s2 }; saveState(st);
      document.getElementById("scoreModal").classList.add("hidden");
    };
    grid.appendChild(btn);
  });
  document.getElementById("scoreModal").classList.remove("hidden");
}

function runAutoShuffle() {
  const st = loadState();
  const isBMode = st.bracketMode === "split" && adminTarget === "B";
  const regPool = isBMode ? st.registeredTeamsB : st.registeredTeams;
  if (regPool.length < 2) { alert("Minimal 2 tim terdaftar!"); return; }
  const overlay = document.getElementById("shuffleOverlay");
  const spinTxt = document.getElementById("shuffleSpinnerText");
  document.getElementById("drawerBackdrop").classList.add("hidden");
  overlay.classList.remove("hidden");

  const pool = [...regPool];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  let tick = 0;
  const timer = setInterval(() => {
    spinTxt.textContent = "🎲 " + pool[Math.floor(Math.random() * pool.length)];
    tick++;
    if (tick >= 16) {
      clearInterval(timer);
      spinTxt.textContent = "✅ UNDIAN SELESAI!";
      setTimeout(() => {
        overlay.classList.add("hidden");
        const next = loadState();
        if (isBMode) next.slotsB = pool; else next.slots = pool; next.isFinalBracket = true; next.results = {};
        saveState(next);
      }, 400);
    }
  }, 105);
}

let wheelAngle = 0, isWheelSpinning = false;
function drawWheel() {
  const cvs = document.getElementById("wheelCanvas");
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  const st = loadState();
  const isBMode = st.bracketMode === "split" && adminTarget === "B";
  const regW = isBMode ? st.registeredTeamsB : st.registeredTeams;
  const slW = isBMode ? st.slotsB : st.slots;
  const items = regW.filter(t => !slW.includes(t));
  const nextSlot = slW.findIndex(s => !s || !s.trim());
  document.getElementById("wheelTargetLabel").textContent = nextSlot >= 0 ? `Memperebutkan: SLOT #${nextSlot + 1} (${items.length} tim tersisa)` : "✅ SEMUA SLOT TERISI!";

  ctx.clearRect(0, 0, 250, 250);
  if (items.length === 0) {
    ctx.beginPath(); ctx.arc(125, 125, 118, 0, Math.PI * 2); ctx.fillStyle = "#13282d"; ctx.fill();
    ctx.fillStyle = "#f3e5ab"; ctx.font = "bold 13px sans-serif"; ctx.textAlign = "center";
    ctx.fillText("UNDIAN SELESAI!", 125, 130); return;
  }
  const slice = (Math.PI * 2) / items.length;
  const cols = ["#d4b475", "#16353c", "#b89552", "#1f4750"];
  items.forEach((name, i) => {
    const a0 = wheelAngle + i * slice, a1 = a0 + slice;
    ctx.beginPath(); ctx.moveTo(125, 125); ctx.arc(125, 125, 118, a0, a1); ctx.closePath();
    ctx.fillStyle = cols[i % cols.length]; ctx.fill(); ctx.strokeStyle = "#071316"; ctx.lineWidth = 2; ctx.stroke();
    ctx.save(); ctx.translate(125, 125); ctx.rotate(a0 + slice / 2); ctx.textAlign = "right";
    ctx.fillStyle = (i % 2 === 0) ? "#161108" : "#f3e5ab"; ctx.font = "bold 11px sans-serif";
    ctx.fillText(name.length > 14 ? name.slice(0, 13) + "…" : name, 108, 4); ctx.restore();
  });
  ctx.beginPath(); ctx.arc(125, 125, 17, 0, Math.PI * 2); ctx.fillStyle = "#071316"; ctx.fill();
  ctx.strokeStyle = "#e5c687"; ctx.lineWidth = 2; ctx.stroke();
}

function spinWheelNow() {
  if (isWheelSpinning) return;
  const st = loadState();
  const isBMode = st.bracketMode === "split" && adminTarget === "B";
  const regW = isBMode ? st.registeredTeamsB : st.registeredTeams;
  const slW = isBMode ? st.slotsB : st.slots;
  const items = regW.filter(t => !slW.includes(t));
  const targetSlot = slW.findIndex(s => !s || !s.trim());
  if (items.length === 0 || targetSlot < 0) { alert("Semua slot sudah terisi!"); return; }
  isWheelSpinning = true;
  document.getElementById("wheelWinnerBox").textContent = "🎡 Berputar...";
  const extra = (5 + Math.random() * 4) * Math.PI * 2, startA = wheelAngle, t0 = performance.now();
  function step(now) {
    const p = Math.min(1, (now - t0) / 3000);
    wheelAngle = startA + extra * (1 - Math.pow(1 - p, 3));
    drawWheel();
    if (p < 1) requestAnimationFrame(step);
    else {
      isWheelSpinning = false;
      const slice = (Math.PI * 2) / items.length;
      const ptr = (Math.PI * 1.5 - (wheelAngle % (Math.PI * 2)) + Math.PI * 4) % (Math.PI * 2);
      const chosen = items[Math.floor(ptr / slice) % items.length];
      const next = loadState();
      const targetArr = (next.bracketMode === "split" && adminTarget === "B") ? next.slotsB : next.slots;
      targetArr[targetSlot] = chosen; next.isFinalBracket = next.slots.every(x => Boolean(x)); next.results = {};
      saveState(next);
      document.getElementById("wheelWinnerBox").textContent = `🎯 SLOT #${targetSlot + 1}: ${chosen}`;
      setTimeout(drawWheel, 60);
    }
  }
  requestAnimationFrame(step);
}

document.getElementById("btnOpenDrawer").onclick = () => { sessionStorage.removeItem("mlbb_drawer_closed"); if (isAdminMode) renderAdminDrawer(); document.getElementById("drawerBackdrop").classList.remove("hidden"); };
document.getElementById("btnCloseDrawer").onclick = () => { sessionStorage.setItem("mlbb_drawer_closed", "1"); document.getElementById("drawerBackdrop").classList.add("hidden"); if (!isManualZoom) setTimeout(() => focusRound(activeRoundFocus, true), 50); };

if (isAdminMode) {
  document.getElementById("btnCloseScore").onclick = () => document.getElementById("scoreModal").classList.add("hidden");

  const btnSpSave = document.getElementById("btnSaveSponsor");
  if (btnSpSave) btnSpSave.onclick = () => {
    const s = loadState();
    const sel = document.getElementById("selSponsorLabel");
    if (sel) s.sponsorLabel = sel.value;
    saveState(s);
    btnSpSave.textContent = "✅ Sponsor Tersimpan!";
    setTimeout(() => btnSpSave.textContent = "Simpan Sponsor", 1200);
  };

  const btnSR = document.getElementById("btnSaveRules");
  if (btnSR) btnSR.onclick = () => {
    const st = loadState();
    st.rulesText = document.getElementById("inpRules").value;
    saveState(st);
    btnSR.textContent = "✅ Rules Tersimpan!";
    setTimeout(() => btnSR.textContent = "Simpan Rules", 1200);
  };
  document.getElementById("btnSaveInfo").onclick = () => {
    const st = loadState();
    st.title = document.getElementById("inpTitle").value.trim() || "KNOCKOUT";
    st.subtitle = document.getElementById("inpSub").value.trim() || "MLBB TOURNAMENT";
    const pv = document.getElementById("inpPowered").value.trim();
    if (pv) st.poweredBy = pv;
    saveState(st);
    const b = document.getElementById("btnSaveInfo"); b.textContent = "✅ Tersimpan!";
    setTimeout(() => b.textContent = "Simpan Judul", 1100);
  };
  window.setBracketMode = (mode) => {
    const s = loadState();
    if (mode === "single" && s.bracketMode === "split" && s.registeredTeamsB && s.registeredTeamsB.length > 0) {
      s.registeredTeamsB.forEach((tm, idx) => {
        if (!s.registeredTeams.includes(tm)) {
          s.registeredTeams.push(tm);
          s.slots.push((s.slotsB && s.slotsB[idx]) || "");
        }
      });
      s.registeredTeamsB = [];
      s.slotsB = [];
    } else if (mode === "split" && s.bracketMode !== "split" && (!s.registeredTeamsB || s.registeredTeamsB.length === 0) && s.registeredTeams.length >= 4) {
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
  };
  document.getElementById("btnModeSingle").onclick = () => window.setBracketMode("single");
  document.getElementById("btnModeSplit").onclick = () => window.setBracketMode("split");

  const btnBulk = document.getElementById("btnAddBulkTeams");
  if (btnBulk) btnBulk.onclick = () => {
    const raw = document.getElementById("inpBulkTeams").value;
    const lines = raw.split(/\r?\n/).map(l => l.replace(/^[\s\d\.\)\-\•\*]+/, "").trim().toUpperCase()).filter(Boolean);
    if (!lines.length) return;
    const st = loadState();
    const isB = st.bracketMode === "split" && adminTarget === "B";
    const rArr = isB ? st.registeredTeamsB : st.registeredTeams;
    const sArr = isB ? st.slotsB : st.slots;
    let added = 0;
    lines.forEach(nm => {
      if (!rArr.includes(nm)) { rArr.push(nm); sArr.push(""); added++; }
    });
    if (added > 0) {
      st.isFinalBracket = false; st.results = {};
      document.getElementById("inpBulkTeams").value = "";
      saveState(st);
      alert(`✅ ${added} tim berhasil ditambahkan!`);
    }
  };
  const selSpL = document.getElementById("selSponsorLabel");
  if (selSpL) selSpL.onchange = () => { const s = loadState(); s.sponsorLabel = selSpL.value; saveState(s); };
  const inpSpF = document.getElementById("inpSponsorFile");
  if (inpSpF) inpSpF.onchange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        const cvs = document.createElement("canvas");
        const maxH = 64;
        const scale = Math.min(1, maxH / img.height);
        cvs.width = Math.round(img.width * scale);
        cvs.height = Math.round(img.height * scale);
        cvs.getContext("2d").drawImage(img, 0, 0, cvs.width, cvs.height);
        const dataUrl = cvs.toDataURL("image/png");
        const s = loadState();
        s.sponsorLogos.push(dataUrl);
        saveState(s);
        inpSpF.value = "";
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  document.getElementById("btnAddTeam").onclick = () => {
    const inp = document.getElementById("inpNewTeam");
    const name = inp.value.trim().toUpperCase();
    if (!name) return;
    const st = loadState();
    const isB = st.bracketMode === "split" && adminTarget === "B";
    const rArr = isB ? st.registeredTeamsB : st.registeredTeams;
    const sArr = isB ? st.slotsB : st.slots;
    if (rArr.includes(name)) { alert("Nama tim sudah ada di bracket ini!"); return; }
    rArr.push(name); sArr.push(""); st.isFinalBracket = false; st.results = {};
    inp.value = ""; saveState(st);
  };
  document.getElementById("btnClearSlots").onclick = () => {
    const s = loadState();
    if (s.bracketMode === "split" && adminTarget === "B") s.slotsB = new Array(s.registeredTeamsB.length).fill("");
    else s.slots = new Array(s.registeredTeams.length).fill("");
    s.isFinalBracket = false; s.results = {}; saveState(s);
  };
  document.getElementById("btnAutoShuffle").onclick = runAutoShuffle;
  document.getElementById("btnOpenWheel").onclick = () => {
    if (((loadState().bracketMode === "split" && adminTarget === "B") ? loadState().registeredTeamsB : loadState().registeredTeams).length < 2) { alert("Minimal 2 tim terdaftar!"); return; }
    document.getElementById("drawerBackdrop").classList.add("hidden");
    document.getElementById("wheelWinnerBox").textContent = "";
    drawWheel(); document.getElementById("wheelModal").classList.remove("hidden");
  };
  document.getElementById("btnCloseWheel").onclick = () => { if (!isWheelSpinning) document.getElementById("wheelModal").classList.add("hidden"); };
  document.getElementById("btnSpinWheel").onclick = spinWheelNow;
  document.getElementById("btnSavePin").onclick = () => {
    const np = document.getElementById("inpNewPin").value.trim();
    if (/^\d{4}$/.test(np)) { localStorage.setItem(PIN_KEY, np); remotePin = np; set(pinRef, np).catch(() => {}); document.getElementById("inpNewPin").value = ""; alert("PIN berhasil diubah!"); }
    else alert("PIN harus 4 digit angka.");
  };
  document.getElementById("btnResetScores").onclick = () => { const s = loadState(); s.results = {}; saveState(s); };
  document.getElementById("btnClearMatchScore").onclick = () => { if (!activeMatchNode) return; const s = loadState(); delete s.results[activeMatchNode.id]; saveState(s); document.getElementById("scoreModal").classList.add("hidden"); };
}

let lastRenderedJson = "";
onValue(stateRef, (snap) => {
  const val = snap.val();
  if (val && typeof val === "object") {
    hasRemoteData = true;
    const normStr = JSON.stringify(normalizeState(val));
    if (normStr !== lastRenderedJson) {
      lastRenderedJson = normStr;
      localStorage.setItem(STORAGE_KEY, normStr);
      renderAll();
    }
  }
  else if (isAdminMode && !hasRemoteData) { set(stateRef, loadState()).catch(() => {}); }
});
onValue(pinRef, (snap) => { const p = snap.val(); if (p && /^\d{4}$/.test(String(p))) { remotePin = String(p); localStorage.setItem(PIN_KEY, remotePin); } });

const btnForceRefresh = document.getElementById("btnForceRefresh");
if (btnForceRefresh) btnForceRefresh.onclick = () => { const u = new URL(window.location.href); u.searchParams.set("v", Date.now()); window.location.replace(u.toString()); };

if (isAdminMode && (sessionStorage.getItem("mlbb_admin_unlocked") === "1")) {
  const po = document.getElementById("pinOverlay"); if (po) po.classList.add("hidden");
  if (sessionStorage.getItem("mlbb_drawer_closed") === "1") { const dr = document.getElementById("drawerBackdrop"); if (dr) dr.classList.add("hidden"); }
}
window.addEventListener("resize", () => { if (!isManualZoom) { if (loadState().bracketMode === "split") focusSplitZone(activeRoundFocus, false); else focusRound(activeRoundFocus, false); } });
renderAll();
setTimeout(() => focusRound("ALL", false), 150);

if (!isAdminMode) {
  const pm = sessionStorage.getItem("mlbb_pub_modal");
  if (pm === "teams" && window.openPubTeams) window.openPubTeams();
  if (pm === "rules" && window.openPubRules) window.openPubRules();
}


// === PELACAK PENGUNJUNG LIVE & INFO PERANGKAT STANDAR (MAKS. 100 TERBARU, TANPA IZIN) ===
function getDeviceSummary() {
  const ua = navigator.userAgent || "";
  let os = "Perangkat";
  if (/Android/i.test(ua)) {
    const m = ua.match(/Android\s([\d\.]+)/i);
    os = "Android" + (m ? " " + m[1] : "");
  } else if (/iPhone|iPad/i.test(ua)) os = "iOS";
  else if (/Windows/i.test(ua)) os = "Windows PC";
  else if (/Mac/i.test(ua)) os = "Mac";

  let br = "Browser";
  if (/wv\)/i.test(ua)) br = "APK WebView";
  else if (/Edg/i.test(ua)) br = "Edge";
  else if (/Chrome/i.test(ua)) br = "Chrome";
  else if (/Safari/i.test(ua)) br = "Safari";
  else if (/Firefox/i.test(ua)) br = "Firefox";

  return `${os} • ${br} (${window.screen.width}x${window.screen.height})`;
}

async function initVisitorTracker() {
  let vid = localStorage.getItem("mlbb_vis_id");
  if (!vid) {
    vid = "v_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
    localStorage.setItem("mlbb_vis_id", vid);
  }

  const onlineRef = ref(fbDb, `mlbb_tournament/online/${vid}`);
  const connRef = ref(fbDb, ".info/connected");
  onValue(connRef, (snap) => {
    if (snap.val() === true) {
      onDisconnect(onlineRef).remove().catch(() => {});
      set(onlineRef, { mode: isAdminMode ? "Admin" : "Publik", at: Date.now() }).catch(() => {});
    }
  });

  let ip = "Tidak terdeteksi", isp = "-", city = "-";
  try {
    const res = await fetch("https://ipwho.is");
    const d = await res.json();
    if (d && d.ip) {
      ip = d.ip;
      isp = (d.connection && d.connection.isp) || d.org || "-";
      city = d.city || "-";
    }
  } catch (e) {
    try {
      const r2 = await fetch("https://ipify.org");
      const d2 = await r2.json();
      if (d2 && d2.ip) ip = d2.ip;
    } catch (e2) {}
  }

  const nowStr = new Date().toLocaleString("id-ID", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
  const visItemRef = ref(fbDb, `mlbb_tournament/visitors/${vid}`);
  await set(visItemRef, {
    id: vid,
    ip,
    isp,
    city,
    device: getDeviceSummary(),
    page: isAdminMode ? "Admin" : "Publik",
    timeText: nowStr,
    ts: Date.now()
  }).catch(() => {});

  // Batasi otomatis maksimal 100 data terbaru (data ke-101 ke atas langsung terhapus)
  try {
    const allSnap = await get(ref(fbDb, "mlbb_tournament/visitors"));
    const allVal = allSnap.val();
    if (allVal && typeof allVal === "object") {
      const entries = Object.values(allVal).sort((a, b) => (b.ts || 0) - (a.ts || 0));
      if (entries.length > 100) {
        const toDelete = entries.slice(100);
        for (const oldItem of toDelete) {
          if (oldItem && oldItem.id) remove(ref(fbDb, `mlbb_tournament/visitors/${oldItem.id}`)).catch(() => {});
        }
      }
    }
  } catch (e) {}

  if (isAdminMode) {
    let onlineMap = {};
    let visitorList = [];
    const renderVisUI = () => {
      const elOn = document.getElementById("visOnlineCount");
      const elTot = document.getElementById("visTotalCount");
      const elBox = document.getElementById("visitorLogList");
      if (elOn) elOn.textContent = Object.keys(onlineMap).length;
      if (elTot) elTot.textContent = visitorList.length;
      if (!elBox) return;
      if (!visitorList.length) {
        elBox.innerHTML = `<div style="font-size:11px;color:#8b999e;padding:6px 0;">Belum ada riwayat pengunjung.</div>`;
        return;
      }
      elBox.innerHTML = visitorList.map((v, i) => {
        const isOn = Boolean(onlineMap[v.id]);
        const dot = isOn ? '<span style="color:#4ade80;">● ONLINE</span>' : '<span style="color:#8b999e;">○ Offline</span>';
        return `<div class="team-item-row" style="flex-direction:column;align-items:flex-start;gap:2px;padding:7px 8px;">
          <div style="width:100%;display:flex;justify-content:space-between;font-size:11px;font-weight:800;">
            <span style="color:#f3e5ab;">#${i + 1} • ${v.ip}</span>
            <span>${dot} • ${v.page || "Publik"}</span>
          </div>
          <div style="font-size:10px;color:#cfd8dc;">📱 ${v.device}</div>
          <div style="font-size:9px;color:#8b999e;">🌐 ${v.isp} (${v.city}) • 🕒 ${v.timeText || ""}</div>
        </div>`;
      }).join("");
    };

    onValue(ref(fbDb, "mlbb_tournament/online"), (s) => { onlineMap = s.val() || {}; renderVisUI(); });
    onValue(ref(fbDb, "mlbb_tournament/visitors"), (s) => {
      const raw = s.val() || {};
      visitorList = Object.values(raw).sort((a, b) => (b.ts || 0) - (a.ts || 0)).slice(0, 100);
      renderVisUI();
    });

    const btnClr = document.getElementById("btnClearVisitors");
    if (btnClr) btnClr.onclick = () => {
      if (confirm("Hapus semua riwayat pengunjung?")) remove(ref(fbDb, "mlbb_tournament/visitors")).catch(() => {});
    };
  }
}
initVisitorTracker();
