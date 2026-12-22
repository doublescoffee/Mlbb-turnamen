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
      document.getElementById("pinOverlay").classList.add("hidden");
      renderAdminDrawer();
      document.getElementById("drawerBackdrop").classList.remove("hidden");
      if (!isManualZoom) setTimeout(fitToScreen, 60);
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

const SVG_NS = "http://" + "www.w3.org/2000/svg";
const STORAGE_KEY = "mlbb_bracket_state_v1";
const PIN_KEY = "mlbb_bracket_pin_v1";

const DEFAULT_STATE = {
  title: "KNOCKOUT",
  subtitle: "MLBB TOURNAMENT • ALL MATCH BO3",
  poweredBy: "POWERED BY MLBB BRACKET SYSTEM",
  teams: ["ONIC ESPORTS", "RRQ HOSHI", "EVOS GLORY", "TEAM LIQUID ID", "BIGETRON ALPHA"],
  roundFormats: { 0: "BO3", 1: "BO3", 2: "BO5" },
  results: {}
};

function normalizeState(st) {
  if (!st || typeof st !== "object") st = JSON.parse(JSON.stringify(DEFAULT_STATE));
  if (!Array.isArray(st.registeredTeams)) {
    st.registeredTeams = Array.isArray(st.teams) ? [...st.teams] : [];
  }
  if (!Array.isArray(st.slots)) {
    st.slots = new Array(st.registeredTeams.length).fill("");
  }
  while (st.slots.length < st.registeredTeams.length) st.slots.push("");
  if (st.slots.length > st.registeredTeams.length) st.slots = st.slots.slice(0, st.registeredTeams.length);
  // Bentuk array tampilan untuk pohon bracket: jika slot kosong -> "TIM 1", "TIM 2", dst.
  st.teams = st.slots.map((name, i) => (name && name.trim()) ? name.trim() : `TIM ${i + 1}`);
  if (!st.roundFormats) st.roundFormats = {};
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
  set(stateRef, st).then(() => {
    const sub = document.getElementById("tourneySub");
    if (sub && isAdminMode) {
      sub.textContent = "✅ Tersinkron ke Publik (Live)";
      sub.style.color = "#4ade80";
      setTimeout(() => {
        sub.textContent = "Ketuk kotak match untuk input skor";
        sub.style.color = "";
      }, 1500);
    }
  }).catch((err) => {
    alert("Gagal sinkron ke server: " + err.message);
  });
}

function getPin() {
  return remotePin || localStorage.getItem(PIN_KEY) || "1234";
}

let hasRemoteData = false;
onValue(stateRef, (snap) => {
  const val = snap.val();
  if (val && typeof val === "object" && val.teams) {
    hasRemoteData = true;
    if (!val.roundFormats) val.roundFormats = {};
    if (!val.results) val.results = {};
    if (val.registeredTeams && !Array.isArray(val.registeredTeams)) val.registeredTeams = Object.values(val.registeredTeams);
    if (val.slots && !Array.isArray(val.slots)) val.slots = Object.values(val.slots);
    val = normalizeState(val);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(val));
    renderAll();
  } else if (isAdminMode && !hasRemoteData) {
    // Dorong data lokal admin pertama kali ke Firebase agar publik langsung sama
    set(stateRef, loadState()).catch(() => {});
  }
});

onValue(pinRef, (snap) => {
  const p = snap.val();
  if (p && /^\d{4}$/.test(String(p))) {
    remotePin = String(p);
    localStorage.setItem(PIN_KEY, remotePin);
  }
});

function buildTreeStructure(teams, roundFormats, results, idPrefix = "") {
  const rounds = [];
  const n = teams.length;
  const entries = teams.map((name, idx) => ({
    type: "team", name, seed: idx + 1, yCenter: idx * 78 + 38
  }));

  if (n < 2) return { rounds: [], champion: null };

  let targetPow2 = 2;
  while (targetPow2 * 2 <= n) targetPow2 *= 2;
  const prelimMatches = n - targetPow2;

  let currentEntries = [];
  let rIndex = 0;

  if (prelimMatches > 0) {
    const bo = roundFormats[0] || "BO3";
    const nodes = [];
    const directCount = n - (prelimMatches * 2);
    const topDirect = prelimMatches >= 2 ? Math.ceil(directCount / 2) : directCount;
    const playInEnd = topDirect + (prelimMatches * 2);

    for (let i = 0; i < topDirect; i++) {
      const t = entries[i];
      const passNode = { id: `${idPrefix}r0-pass-${i}`, type: "pass", round: 0, name: t.name, yCenter: t.yCenter, fromA: t };
      nodes.push(passNode);
      const isReal = !/^TIM \d+$/.test(t.name);
      currentEntries.push({ type: "matchRef", name: isReal ? t.name : "MENUNGGU", yCenter: t.yCenter, sourceNode: passNode });
    }

    for (let i = topDirect; i < playInEnd; i += 2) {
      const a = entries[i];
      const b = entries[i + 1];
      const id = `${idPrefix}r0-m${nodes.filter(x => x.type === "match").length}`;
      const res = results[id] || { s1: null, s2: null };
      const yCenter = (a.yCenter + b.yCenter) / 2;
      const winner = (res.s1 !== null && res.s2 !== null && res.s1 !== res.s2) ? (res.s1 > res.s2 ? a.name : b.name) : null;
      const node = { id, type: "match", round: 0, bo, t1: a.name, t2: b.name, s1: res.s1, s2: res.s2, winner, yCenter, fromA: a, fromB: b };
      nodes.push(node);
      currentEntries.push({ type: "matchRef", name: winner || "MENUNGGU", yCenter, sourceNode: node });
    }

    for (let i = playInEnd; i < n; i++) {
      const t = entries[i];
      const passNode = { id: `${idPrefix}r0-pass-${i}`, type: "pass", round: 0, name: t.name, yCenter: t.yCenter, fromA: t };
      nodes.push(passNode);
      const isReal = !/^TIM \d+$/.test(t.name);
      currentEntries.push({ type: "matchRef", name: isReal ? t.name : "MENUNGGU", yCenter: t.yCenter, sourceNode: passNode });
    }

    rounds.push({ index: 0, bo, nodes });
    rIndex = 1;
  } else {
    currentEntries = entries;
  }

  while (currentEntries.length > 1) {
    const bo = roundFormats[rIndex] || (currentEntries.length === 2 ? "BO5" : "BO3");
    const nodes = [];
    const nextEntries = [];

    for (let i = 0; i < currentEntries.length; i += 2) {
      const a = currentEntries[i];
      const b = currentEntries[i + 1];
      const id = `${idPrefix}r${rIndex}-m${i / 2}`;
      const res = results[id] || { s1: null, s2: null };
      const yCenter = (a.yCenter + b.yCenter) / 2;
      const winner = (res.s1 !== null && res.s2 !== null && res.s1 !== res.s2) ? (res.s1 > res.s2 ? a.name : b.name) : null;
      const node = { id, type: "match", round: rIndex, bo, t1: a.name || "MENUNGGU", t2: b.name || "MENUNGGU", s1: res.s1, s2: res.s2, winner, yCenter, fromA: a, fromB: b };
      nodes.push(node);
      nextEntries.push({ type: "matchRef", name: winner || "MENUNGGU", yCenter, sourceNode: node });
    }

    rounds.push({ index: rIndex, bo, nodes });
    currentEntries = nextEntries;
    rIndex++;
  }

  return { rounds, champion: currentEntries[0] || null };
}

function getRoundName(rIdx, totalRounds) {
  const diff = totalRounds - 1 - rIdx;
  if (diff === 0) return "GRAND FINAL";
  if (diff === 1) return "SEMIFINAL";
  if (diff === 2) return "QUARTERFINAL";
  return `ROUND ${rIdx + 1}`;
}

const isAdminMode = document.body.dataset.mode === "admin";
let activeMatchNode = null;
let currentBracketTab = "A";

window.switchBracketTab = (tab) => {
  currentBracketTab = tab;
  document.querySelectorAll("#bracketTabs .btab").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  isManualZoom = false;
  renderBracket();
  setTimeout(fitToScreen, 40);
};

function renderBracket() {
  const state = loadState();
  const isSplit = state.bracketMode === "split";
  if (!isSplit) currentBracketTab = "A";
  const isFinalBracket = Boolean(state.isFinalBracket);
  const statusTag = isFinalBracket ? "✅ BRACKET FINAL (HASIL TM)" : "⏳ SEMENTARA (URUTAN DAFTAR)";
  const subEl = document.getElementById("tourneySub");
  if (subEl) subEl.textContent = `${state.subtitle || "MLBB TOURNAMENT"} • ${statusTag}`;
  document.getElementById("canvasTitle").textContent = state.title || "KNOCKOUT";
  const footEl = document.getElementById("canvasFooter");
  if (footEl) footEl.textContent = state.poweredBy || "POWERED BY MLBB BRACKET SYSTEM";

  const tabsEl = document.getElementById("bracketTabs");
  if (tabsEl) tabsEl.classList.toggle("hidden", !isSplit);

  const noticeEl = document.getElementById("tmNotice");
  if (noticeEl) {
    if (isFinalBracket) {
      noticeEl.className = "tm-notice final-mode";
      noticeEl.textContent = "✅ RESMI: Susunan bagan ini adalah BRACKET FINAL hasil pengacakan resmi pada saat Technical Meeting (TM).";
    } else {
      noticeEl.className = "tm-notice";
      noticeEl.textContent = "⚠️ CATATAN: Susunan bagan saat ini masih bersifat SEMENTARA berdasarkan urutan pendaftaran. Bracket Final resmi akan diacak pada saat Technical Meeting (TM).";
    }
  }

  const stage = document.getElementById("treeStage");
  stage.innerHTML = "";

  if (!state.teams || state.teams.length < 2) {
    stage.style.width = "400px";
    stage.style.height = "160px";
    stage.innerHTML = `<div style="padding:30px;color:#8b999e;font-weight:700;">Minimal 2 tim terdaftar untuk menampilkan bagan.</div>`;
    return;
  }

  let activeTeams = state.teams;
  let idPrefix = "";
  let endBadgeTitle = "CHAMPION";
  let seedOffset = 0;

  if (isSplit) {
    const half = Math.ceil(state.teams.length / 2);
    const teamsA = state.teams.slice(0, half);
    const teamsB = state.teams.slice(half);
    const treeA = buildTreeStructure(teamsA, state.roundFormats, state.results, "A_");
    const treeB = buildTreeStructure(teamsB, state.roundFormats, state.results, "B_");
    const champA = treeA.champion && treeA.champion.sourceNode && treeA.champion.sourceNode.winner ? treeA.champion.sourceNode.winner : "JUARA BRACKET A";
    const champB = treeB.champion && treeB.champion.sourceNode && treeB.champion.sourceNode.winner ? treeB.champion.sourceNode.winner : "JUARA BRACKET B";

    if (currentBracketTab === "A") {
      activeTeams = teamsA; idPrefix = "A_"; endBadgeTitle = "FINALIS BRACKET A";
    } else if (currentBracketTab === "B") {
      activeTeams = teamsB; idPrefix = "B_"; endBadgeTitle = "FINALIS BRACKET B"; seedOffset = half;
    } else {
      activeTeams = [champA, champB]; idPrefix = "GF_"; endBadgeTitle = "CHAMPION";
    }
  }

  const { rounds, champion } = buildTreeStructure(activeTeams, isSplit && currentBracketTab === "FINAL" ? { 0: state.roundFormats[99] || "BO5" } : state.roundFormats, state.results, idPrefix);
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

  let matchCounter = 1;
  rounds.forEach((round, rIdx) => {
    const x = rIdx * colWidth;
    const roundTitle = (isSplit && currentBracketTab === "FINAL") ? "GRAND FINAL" : getRoundName(rIdx, rounds.length);

    round.nodes.forEach((node) => {
      if (node.type === "match") {
        const box = document.createElement("div");
        const canScore = isAdminMode && node.t1 !== "MENUNGGU" && node.t2 !== "MENUNGGU" && !/^TIM \d+$/.test(node.t1) && !/^TIM \d+$/.test(node.t2) && !node.t1.startsWith("JUARA BRACKET") && !node.t2.startsWith("JUARA BRACKET");
        box.className = "match-box" + (canScore ? " clickable" : "");
        box.style.left = `${x}px`;
        box.style.top = `${node.yCenter - 36}px`;

        const w1 = node.winner && node.winner === node.t1;
        const w2 = node.winner && node.winner === node.t2;
        const isMuted1 = node.t1 === "MENUNGGU" || node.t1.startsWith("JUARA BRACKET");
        const isMuted2 = node.t2 === "MENUNGGU" || node.t2.startsWith("JUARA BRACKET");

        box.innerHTML = `
          <div class="match-label">MATCH ${matchCounter++} • ${roundTitle}</div>
          <div class="team-row ${w1 ? "winner" : w2 ? "loser" : ""} ${isMuted1 ? "tbd" : ""}">
            <span class="team-name">${node.t1}</span>
            <span class="team-score">${node.s1 !== null ? node.s1 : "-"}</span>
          </div>
          <div class="team-row ${w2 ? "winner" : w1 ? "loser" : ""} ${isMuted2 ? "tbd" : ""}">
            <span class="team-name">${node.t2}</span>
            <span class="team-score">${node.s2 !== null ? node.s2 : "-"}</span>
          </div>
        `;
        if (canScore) box.onclick = () => openScoreDialog(node, roundTitle);
        stage.appendChild(box);
        node.xRight = x + cardWidth;
        node.yAnchor = node.yCenter - 2;
      } else if (node.type === "pass") {
        const solo = document.createElement("div");
        solo.className = "solo-node";
        solo.style.left = `${x}px`;
        solo.style.top = `${node.yCenter - 16}px`;
        solo.innerHTML = `<div class="match-label">POSISI #${node.fromA.seed + seedOffset}</div><div class="solo-card"><span class="team-name">${node.name}</span></div>`;
        stage.appendChild(solo);
        node.xRight = x + cardWidth;
        node.yAnchor = node.yCenter + 6;
      }

      if (rIdx > 0 && node.type === "match") {
        const srcA = node.fromA.sourceNode;
        const srcB = node.fromB.sourceNode;
        const midX = x - 36;
        const targetY = node.yAnchor;

        drawElbow(svg, srcA.xRight, srcA.yAnchor, midX, targetY, x, Boolean(srcA.winner || (srcA.type === "pass" && !/^TIM \d+$/.test(srcA.name))));
        drawElbow(svg, srcB.xRight, srcB.yAnchor, midX, targetY, x, Boolean(srcB.winner || (srcB.type === "pass" && !/^TIM \d+$/.test(srcB.name))));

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

let zoomLevel = 1, minFitZoom = 0.44, isLandscapeMode = false, isManualZoom = false;
let panX = 0, panY = 0;
const frameEl = document.getElementById("bracketCanvas");
const treeEl = document.getElementById("treeStage");
const holderEl = document.getElementById("scaleHolder");
const viewportEl = document.getElementById("viewport");
const btnPortrait = document.getElementById("btnPortrait");
const btnLandscape = document.getElementById("btnLandscape");

function updateTransform() {
  treeEl.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomLevel})`;
  const lbl = document.getElementById("zoomLabel");
  if (lbl) lbl.textContent = `${Math.round(zoomLevel * 100)}%`;
}

function applyZoom(scale) {
  zoomLevel = Math.max(minFitZoom, Math.min(2.2, scale));
  if (!isManualZoom) { panX = 0; panY = 0; }
  updateTransform();
}

function fitToScreen() {
  panX = 0; panY = 0;
  treeEl.style.transform = "translate(0px, 0px) scale(1)";
  const fullW = treeEl.scrollWidth || 820;
  const fullH = treeEl.scrollHeight || 380;
  if (isLandscapeMode && window.innerWidth <= window.innerHeight) document.body.classList.add("forced-landscape");
  else document.body.classList.remove("forced-landscape");
  const availW = Math.max(240, viewportEl.clientWidth - 16);
  const availH = Math.max(160, viewportEl.clientHeight - 10);
  const rawFit = Math.min(1, availW / fullW, availH / fullH);
  minFitZoom = Math.max(0.28, +rawFit.toFixed(3));
  zoomLevel = minFitZoom;
  updateTransform();
}

async function setLandscape(active) {
  isLandscapeMode = active;
  if (btnLandscape && btnPortrait) {
    btnLandscape.className = "btn-full " + (active ? "gold" : "dark-btn");
    btnPortrait.className = "btn-full " + (!active ? "gold" : "dark-btn");
  }
  try {
    if (active) {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen().catch(() => {});
      if (screen.orientation && screen.orientation.lock) await screen.orientation.lock("landscape").catch(() => {});
    } else {
      if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock();
      if (document.fullscreenElement && document.exitFullscreen) await document.exitFullscreen().catch(() => {});
    }
  } catch (e) {}
  setTimeout(fitToScreen, 100);
}

if (btnPortrait) btnPortrait.onclick = () => { isManualZoom = false; setLandscape(false); };
if (btnLandscape) btnLandscape.onclick = () => { isManualZoom = false; setLandscape(true); };
document.getElementById("btnZoomIn").onclick = () => { isManualZoom = true; applyZoom(+(zoomLevel + 0.15).toFixed(2)); };
document.getElementById("btnZoomOut").onclick = () => { isManualZoom = true; applyZoom(+(zoomLevel - 0.15).toFixed(2)); };
document.getElementById("btnZoomReset").onclick = () => { isManualZoom = false; fitToScreen(); };

document.getElementById("btnExportPng").onclick = async () => {
  if (!window.html2canvas) {
    await new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://" + "cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js";
      s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }
  const prevZ = zoomLevel, prevX = panX, prevY = panY;
  const wasForced = document.body.classList.contains("forced-landscape");
  document.body.classList.remove("forced-landscape");
  treeEl.style.transform = `translate(0px, 0px) scale(${minFitZoom})`;
  const canvas = await window.html2canvas(frameEl, { backgroundColor: "#071316", scale: 2 });
  if (wasForced) document.body.classList.add("forced-landscape");
  zoomLevel = prevZ; panX = prevX; panY = prevY;
  updateTransform();
  const link = document.createElement("a");
  link.download = "mlbb-bracket.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
};

function renderAll() {
  renderBracket();
  if (!isManualZoom) fitToScreen(); else applyZoom(zoomLevel);
  if (isAdminMode) renderAdminDrawer();
}

function renderAdminDrawer() {
  const st = loadState();
  document.getElementById("inpTitle").value = st.title || "";
  document.getElementById("inpSub").value = st.subtitle || "";
  const pInp = document.getElementById("inpPowered");
  if (pInp) pInp.value = st.poweredBy || "";
  document.getElementById("teamCount").textContent = st.registeredTeams.length;

  const listEl = document.getElementById("teamListAdmin");
  listEl.innerHTML = "";
  st.registeredTeams.forEach((team, idx) => {
    const row = document.createElement("div");
    row.className = "team-item-row";
    const isAssigned = st.slots.includes(team);
    row.innerHTML = `<span>${idx + 1}. ${team} ${isAssigned ? '<small style="color:#4ade80;">(Masuk Bagan)</small>' : '<small style="color:#8b999e;">(Menunggu)</small>'}</span>`;
    const del = document.createElement("button");
    del.className = "del-team-btn";
    del.textContent = "Hapus";
    del.onclick = () => {
      const next = loadState();
      const removed = next.registeredTeams.splice(idx, 1)[0];
      next.slots = next.slots.map(s => s === removed ? "" : s);
      next.slots.pop();
      next.results = {};
      saveState(next);
    };
    row.appendChild(del);
    listEl.appendChild(row);
  });

  const slotListEl = document.getElementById("slotAssignList");
  if (slotListEl) {
    slotListEl.innerHTML = "";
    st.slots.forEach((assignedTeam, sIdx) => {
      const row = document.createElement("div");
      row.className = "team-item-row";
      row.innerHTML = `<span>SLOT #${sIdx + 1}</span>`;
      const sel = document.createElement("select");
      sel.className = "slot-select";
      const emptyOpt = document.createElement("option");
      emptyOpt.value = "";
      emptyOpt.textContent = `-- TIM ${sIdx + 1} (Kosong) --`;
      sel.appendChild(emptyOpt);

      st.registeredTeams.forEach((regTeam) => {
        const usedElsewhere = st.slots.includes(regTeam) && assignedTeam !== regTeam;
        if (!usedElsewhere) {
          const opt = document.createElement("option");
          opt.value = regTeam;
          opt.textContent = regTeam;
          if (assignedTeam === regTeam) opt.selected = true;
          sel.appendChild(opt);
        }
      });

      sel.onchange = () => {
        const next = loadState();
        next.slots[sIdx] = sel.value;
        next.isFinalBracket = next.slots.every(x => Boolean(x));
        next.results = {};
        saveState(next);
      };
      row.appendChild(sel);
      slotListEl.appendChild(row);
    });
  }

  const { rounds } = buildTreeStructure(st.teams, st.roundFormats, st.results);
  const boList = document.getElementById("roundBoList");
  boList.innerHTML = "";
  rounds.forEach((r, idx) => {
    const row = document.createElement("div");
    row.className = "bo-row";
    row.innerHTML = `<strong>${getRoundName(idx, rounds.length)}</strong>`;
    const opts = document.createElement("div");
    opts.className = "bo-opts";
    ["BO1", "BO3", "BO5"].forEach((fmt) => {
      const b = document.createElement("button");
      b.className = "bo-opt" + (r.bo === fmt ? " active" : "");
      b.textContent = fmt;
      b.onclick = () => { const next = loadState(); next.roundFormats[idx] = fmt; next.results = {}; saveState(next); };
      opts.appendChild(b);
    });
    row.appendChild(opts);
    boList.appendChild(row);
  });
}

function openScoreDialog(node, roundTitle) {
  activeMatchNode = node;
  document.getElementById("scoreModalTitle").textContent = `${roundTitle} (${node.bo})`;
  document.getElementById("scoreTeamsLabel").textContent = `${node.t1}  VS  ${node.t2}`;
  const grid = document.getElementById("scoreButtons");
  grid.innerHTML = "";
  const choices = node.bo === "BO1" ? [[1,0],[0,1]] : node.bo === "BO5" ? [[3,0],[3,1],[3,2],[2,3],[1,3],[0,3]] : [[2,0],[2,1],[1,2],[0,2]];
  choices.forEach(([s1, s2]) => {
    const btn = document.createElement("button");
    btn.className = "score-choice";
    btn.textContent = `${s1}  -  ${s2}`;
    btn.onclick = () => { const st = loadState(); st.results[node.id] = { s1, s2 }; saveState(st); document.getElementById("scoreModal").classList.add("hidden"); };
    grid.appendChild(btn);
  });
  document.getElementById("scoreModal").classList.remove("hidden");
}

function runAutoShuffleWithLoading() {
  const st = loadState();
  if (st.registeredTeams.length < 2) { alert("Minimal 2 tim terdaftar!"); return; }
  const overlay = document.getElementById("shuffleOverlay");
  const spinTxt = document.getElementById("shuffleSpinnerText");
  const progTxt = document.getElementById("shuffleProgressText");
  const drawer = document.getElementById("drawerBackdrop");
  if (drawer) drawer.classList.add("hidden");
  if (overlay) overlay.classList.remove("hidden");

  const pool = [...st.registeredTeams];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  let tick = 0;
  const timer = setInterval(() => {
    const randName = pool[Math.floor(Math.random() * pool.length)];
    if (spinTxt) spinTxt.textContent = "🎲 " + randName;
    if (progTxt) progTxt.textContent = `Mengacak posisi ${pool.length} tim ke dalam slot...`;
    tick++;
    if (tick >= 18) {
      clearInterval(timer);
      if (spinTxt) spinTxt.textContent = "✅ UNDIAN SELESAI!";
      setTimeout(() => {
        if (overlay) overlay.classList.add("hidden");
        const next = loadState();
        next.slots = pool;
        next.isFinalBracket = true;
        next.results = {};
        saveState(next);
      }, 450);
    }
  }, 110);
}

document.getElementById("btnOpenDrawer").onclick = () => {
  if (isAdminMode) renderAdminDrawer();
  document.getElementById("drawerBackdrop").classList.remove("hidden");
};
document.getElementById("btnCloseDrawer").onclick = () => {
  document.getElementById("drawerBackdrop").classList.add("hidden");
  if (!isManualZoom) setTimeout(fitToScreen, 60);
};
if (isAdminMode) {
  let pinBuf = "";
  const pinOverlay = document.getElementById("pinOverlay");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const dots = document.querySelectorAll("#pinDots span");
  const updateDots = () => dots.forEach((d, i) => d.classList.toggle("filled", i < pinBuf.length));

  function handleDigit(num) {
    if (pinBuf.length >= 4) return;
    pinBuf += String(num);
    updateDots();
    if (pinBuf.length === 4) {
      if (pinBuf === getPin()) {
        pinOverlay.classList.add("hidden");
        renderAdminDrawer();
        drawerBackdrop.classList.remove("hidden");
        setTimeout(fitToScreen, 60);
      } else {
        const hint = document.getElementById("pinHint");
        hint.textContent = "PIN salah! Default: 1234";
        hint.style.color = "#fca5a5";
        pinBuf = "";
        setTimeout(updateDots, 250);
      }
    }
  }

  document.querySelectorAll(".num-btn[data-num]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      handleDigit(btn.getAttribute("data-num"));
    });
  });
  document.getElementById("btnPinClear").onclick = () => { pinBuf = ""; updateDots(); };
  document.getElementById("btnPinDel").onclick = () => { pinBuf = pinBuf.slice(0, -1); updateDots(); };

  document.getElementById("btnOpenDrawer").onclick = () => {
    renderAdminDrawer();
    drawerBackdrop.classList.remove("hidden");
  };
  document.getElementById("btnCloseDrawer").onclick = () => {
    drawerBackdrop.classList.add("hidden");
    if (!isManualZoom) setTimeout(fitToScreen, 50);
  };
  document.getElementById("btnCloseScore").onclick = () => document.getElementById("scoreModal").classList.add("hidden");
  function flashBtn(btn, msg) {
    const orig = btn.textContent;
    btn.textContent = msg;
    btn.style.background = "#4ade80";
    btn.style.color = "#071316";
    setTimeout(() => {
      btn.textContent = orig;
      btn.style.background = "";
      btn.style.color = "";
    }, 1200);
  }

  document.getElementById("btnSaveInfo").onclick = () => {
    const st = loadState();
    st.title = document.getElementById("inpTitle").value.trim() || "KNOCKOUT";
    st.subtitle = document.getElementById("inpSub").value.trim() || "MLBB TOURNAMENT";
    const pv = document.getElementById("inpPowered").value.trim();
    if (pv) st.poweredBy = pv;
    saveState(st);
    flashBtn(document.getElementById("btnSaveInfo"), "✅ Judul & Teks Tersimpan!");
  };
  document.getElementById("btnAddTeam").onclick = () => {
    const inp = document.getElementById("inpNewTeam");
    const name = inp.value.trim().toUpperCase();
    if (!name) return;
    const st = loadState();
    if (st.registeredTeams.includes(name)) { alert("Nama tim sudah terdaftar!"); return; }
    st.registeredTeams.push(name);
    st.slots.push("");
    st.isFinalBracket = false;
    st.results = {};
    inp.value = "";
    saveState(st);
  };

  const btnModeSingle = document.getElementById("btnModeSingle");
  const btnModeSplit = document.getElementById("btnModeSplit");
  const updateModeBtns = () => {
    const isSp = loadState().bracketMode === "split";
    if (btnModeSingle) btnModeSingle.className = "btn-full " + (!isSp ? "gold" : "dark-btn");
    if (btnModeSplit) btnModeSplit.className = "btn-full " + (isSp ? "gold" : "dark-btn");
  };
  updateModeBtns();
  if (btnModeSingle) btnModeSingle.onclick = () => { const s = loadState(); s.bracketMode = "single"; s.results = {}; saveState(s); updateModeBtns(); };
  if (btnModeSplit) btnModeSplit.onclick = () => { const s = loadState(); s.bracketMode = "split"; s.results = {}; saveState(s); updateModeBtns(); };
const btnAutoShuffle = document.getElementById("btnAutoShuffle");
if (btnAutoShuffle) btnAutoShuffle.onclick = runAutoShuffleWithLoading;

  const btnClearSlots = document.getElementById("btnClearSlots");
  if (btnClearSlots) {
    btnClearSlots.onclick = () => {
      const st = loadState();
      st.slots = new Array(st.registeredTeams.length).fill("");
      st.isFinalBracket = false;
      st.results = {};
      saveState(st);
    };
  }
  document.getElementById("btnSavePin").onclick = () => {
    const np = document.getElementById("inpNewPin").value.trim();
    if (/^\d{4}$/.test(np)) {
      localStorage.setItem(PIN_KEY, np);
      remotePin = np;
      set(pinRef, np).catch(() => {});
      document.getElementById("inpNewPin").value = "";
      alert("PIN berhasil diubah!");
    } else {
      alert("PIN harus 4 digit angka.");
    }
  };
  document.getElementById("btnResetScores").onclick = () => {
    const st = loadState();
    st.results = {};
    saveState(st);
  };
  document.getElementById("btnClearMatchScore").onclick = () => {
    if (!activeMatchNode) return;
    const st = loadState();
    delete st.results[activeMatchNode.id];
    saveState(st);
    document.getElementById("scoreModal").classList.add("hidden");
  };
}


let pinchStartDist = 0, pinchStartZoom = 1;
let dragStartX = 0, dragStartY = 0, startPanX = 0, startPanY = 0, isDraggingPan = false;

viewportEl.addEventListener("touchstart", (e) => {
  if (e.touches.length === 2) {
    e.preventDefault();
    isDraggingPan = false;
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    pinchStartDist = Math.hypot(dx, dy);
    pinchStartZoom = zoomLevel;
    isManualZoom = true;
  } else if (e.touches.length === 1 && isManualZoom) {
    isDraggingPan = true;
    dragStartX = e.touches[0].clientX;
    dragStartY = e.touches[0].clientY;
    startPanX = panX;
    startPanY = panY;
  }
}, { passive: false });

viewportEl.addEventListener("touchmove", (e) => {
  if (e.touches.length === 2 && pinchStartDist > 0) {
    e.preventDefault();
    const dx = e.touches[0].clientX - e.touches[1].clientX;
    const dy = e.touches[0].clientY - e.touches[1].clientY;
    const dist = Math.hypot(dx, dy);
    applyZoom(+(pinchStartZoom * (dist / pinchStartDist)).toFixed(3));
  } else if (e.touches.length === 1 && isDraggingPan && isManualZoom) {
    e.preventDefault();
    const dx = e.touches[0].clientX - dragStartX;
    const dy = e.touches[0].clientY - dragStartY;
    if (document.body.classList.contains("forced-landscape")) {
      panX = startPanX + dy;
      panY = startPanY - dx;
    } else {
      panX = startPanX + dx;
      panY = startPanY + dy;
    }
    updateTransform();
  }
}, { passive: false });

viewportEl.addEventListener("touchend", (e) => {
  if (e.touches.length < 2) pinchStartDist = 0;
  if (e.touches.length === 0) isDraggingPan = false;
});

window.addEventListener("resize", () => { fitToScreen(); });
renderAll();
setTimeout(fitToScreen, 150);


const APP_VERSION = "37";
async function checkAppUpdate() {
  try {
    const res = await fetch("version.json?t=" + Date.now(), { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.version && String(data.version) !== APP_VERSION) {
      const url = new URL(window.location.href);
      url.searchParams.set("v", data.version);
      window.location.replace(url.toString());
    }
  } catch (e) {}
}
setInterval(checkAppUpdate, 15000);
setTimeout(checkAppUpdate, 2000);

const btnForceRefresh = document.getElementById("btnForceRefresh");
if (btnForceRefresh) {
  btnForceRefresh.onclick = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("v", Date.now());
    window.location.replace(url.toString());
  };
}
