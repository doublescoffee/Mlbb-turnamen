const DEFAULT_STATE = {
  title: "KNOCKOUT",
  subtitle: "MLBB TOURNAMENT • ALL MATCH BO3",
  teams: ["ONIC ESPORTS", "RRQ HOSHI", "EVOS GLORY", "TEAM LIQUID ID", "BIGETRON ALPHA"],
  roundFormats: { 0: "BO3", 1: "BO3", 2: "BO5" },
  results: {
    "r0-m0": { s1: 2, s2: 0 },
    "r0-m1": { s1: 1, s2: 2 }
  }
};

function loadState() {
  try {
    const raw = localStorage.getItem("mlbb_bracket_state");
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return DEFAULT_STATE;
}

function buildTreeStructure(teams, roundFormats, results) {
  const rounds = [];
  let currentEntries = teams.map((name, idx) => ({
    type: "team",
    name,
    seed: idx + 1,
    yCenter: idx * 78 + 38
  }));

  let rIndex = 0;
  while (currentEntries.length > 1) {
    const isOdd = currentEntries.length % 2 === 1;
    const limit = isOdd ? currentEntries.length - 1 : currentEntries.length;
    const nodes = [];
    const nextEntries = [];
    const bo = roundFormats[rIndex] || (currentEntries.length === 2 ? "BO5" : "BO3");

    for (let i = 0; i < limit; i += 2) {
      const a = currentEntries[i];
      const b = currentEntries[i + 1];
      const id = `r${rIndex}-m${i / 2}`;
      const res = results[id] || { s1: null, s2: null };
      const yCenter = (a.yCenter + b.yCenter) / 2;

      let winner = null;
      if (res.s1 !== null && res.s2 !== null && res.s1 !== res.s2) {
        winner = res.s1 > res.s2 ? a.name : b.name;
      }

      const node = {
        id,
        type: "match",
        round: rIndex,
        bo,
        t1: a.name || "TBD",
        t2: b.name || "TBD",
        s1: res.s1,
        s2: res.s2,
        winner,
        yCenter,
        fromA: a,
        fromB: b
      };
      nodes.push(node);
      nextEntries.push({
        type: "matchRef",
        name: winner || "TBD",
        yCenter,
        sourceNode: node
      });
    }

    if (isOdd) {
      const last = currentEntries[currentEntries.length - 1];
      const passNode = {
        id: `r${rIndex}-pass`,
        type: "pass",
        round: rIndex,
        name: last.name || "TBD",
        yCenter: last.yCenter,
        fromA: last
      };
      nodes.push(passNode);
      nextEntries.push({
        type: "matchRef",
        name: last.name || "TBD",
        yCenter: last.yCenter,
        sourceNode: passNode
      });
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

function renderBracket() {
  const state = loadState();
  document.getElementById("tourneyTitle").textContent = state.title || "KNOCKOUT STAGE";
  document.getElementById("tourneySub").textContent = state.subtitle || "MLBB TOURNAMENT";
  document.getElementById("canvasTitle").textContent = state.title || "KNOCKOUT";

  const stage = document.getElementById("treeStage");
  stage.innerHTML = "";

  const { rounds, champion } = buildTreeStructure(state.teams, state.roundFormats, state.results);
  const colWidth = 268;
  const cardWidth = 196;
  const maxY = Math.max(260, state.teams.length * 78 + 20);
  const totalWidth = (rounds.length + 1) * colWidth + 20;

  stage.style.width = `${totalWidth}px`;
  stage.style.height = `${maxY}px`;

  const SVG_NS = "http://" + "www.w3.org/2000/svg";
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "connector-svg");
  svg.setAttribute("width", totalWidth);
  svg.setAttribute("height", maxY);
  stage.appendChild(svg);

  let matchCounter = 1;

  rounds.forEach((round, rIdx) => {
    const x = rIdx * colWidth;
    const roundTitle = getRoundName(rIdx, rounds.length);

    round.nodes.forEach((node) => {
      if (node.type === "match") {
        const box = document.createElement("div");
        box.className = "match-box";
        box.style.left = `${x}px`;
        box.style.top = `${node.yCenter - 36}px`;

        const w1 = node.winner && node.winner === node.t1;
        const w2 = node.winner && node.winner === node.t2;

        box.innerHTML = `
          <div class="match-label">MATCH ${matchCounter++} • ${roundTitle}</div>
          <div class="team-row ${w1 ? "winner" : w2 ? "loser" : ""} ${node.t1 === "TBD" ? "tbd" : ""}">
            <span class="team-name">${node.t1}</span>
            <span class="team-score">${node.s1 !== null ? node.s1 : "-"}</span>
          </div>
          <div class="team-row ${w2 ? "winner" : w1 ? "loser" : ""} ${node.t2 === "TBD" ? "tbd" : ""}">
            <span class="team-name">${node.t2}</span>
            <span class="team-score">${node.s2 !== null ? node.s2 : "-"}</span>
          </div>
        `;
        stage.appendChild(box);
        node.xRight = x + cardWidth;
        node.yAnchor = node.yCenter - 2;
      } else if (node.type === "pass") {
        if (rIdx === 0) {
          const solo = document.createElement("div");
          solo.className = "solo-node";
          solo.style.left = `${x}px`;
          solo.style.top = `${node.yCenter - 16}px`;
          solo.innerHTML = `
            <div class="match-label">SEED #${state.teams.length}</div>
            <div class="solo-card"><span class="team-name">${node.name}</span></div>
          `;
          stage.appendChild(solo);
          node.xRight = x + cardWidth;
          node.yAnchor = node.yCenter + 6;
        } else {
          node.xRight = node.fromA.sourceNode.xRight;
          node.yAnchor = node.fromA.sourceNode.yAnchor;
        }
      }

      if (rIdx > 0 && node.type === "match") {
        const srcA = node.fromA.sourceNode;
        const srcB = node.fromB.sourceNode;
        const midX = x - 36;
        const targetY = node.yAnchor;

        drawElbow(svg, srcA.xRight, srcA.yAnchor, midX, targetY, x, Boolean(srcA.winner || srcA.type === "pass"));
        drawElbow(svg, srcB.xRight, srcB.yAnchor, midX, targetY, x, Boolean(srcB.winner || srcB.type === "pass"));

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

    const pill = document.createElement("div");
    pill.className = "bo-pill";
    pill.style.left = `${finalNode.xRight + 36}px`;
    pill.style.top = `${champY}px`;
    pill.textContent = finalNode.bo;
    stage.appendChild(pill);

    const champCard = document.createElement("div");
    champCard.className = "champ-card";
    champCard.style.left = `${champX}px`;
    champCard.style.top = `${champY - 38}px`;
    champCard.innerHTML = `
      <div class="champ-crown">🏆</div>
      <div class="champ-title">CHAMPION</div>
      <div class="champ-name">${finalNode.winner || "MENUNGGU FINAL"}</div>
    `;
    stage.appendChild(champCard);
  }
}

function drawElbow(svg, x1, y1, midX, y2, x2, isWin) {
  const path = document.createElementNS(SVG_NS, "path");
  const d = `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`;
  path.setAttribute("d", d);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", isWin ? "#e5c687" : "#4f6369");
  path.setAttribute("stroke-width", isWin ? "2.2" : "1.5");
  svg.appendChild(path);
}

function drawStraight(svg, x1, y, x2, isWin) {
  const line = document.createElementNS(SVG_NS, "line");
  line.setAttribute("x1", x1);
  line.setAttribute("y1", y);
  line.setAttribute("x2", x2);
  line.setAttribute("y2", y);
  line.setAttribute("stroke", isWin ? "#e5c687" : "#4f6369");
  line.setAttribute("stroke-width", isWin ? "2.2" : "1.5");
  svg.appendChild(line);
}

let zoomLevel = 1;
let isFitMode = true;
const canvasEl = document.getElementById("bracketCanvas");
const holderEl = document.getElementById("scaleHolder");
const viewportEl = document.getElementById("viewport");
const btnFit = document.getElementById("btnFit");

function applyZoom(scale) {
  zoomLevel = Math.max(0.28, scale);
  canvasEl.style.transform = `scale(${zoomLevel})`;
  const w = canvasEl.scrollWidth || 860;
  const h = canvasEl.scrollHeight || 460;
  holderEl.style.width = `${Math.round(w * zoomLevel)}px`;
  holderEl.style.height = `${Math.round(h * zoomLevel)}px`;
  document.getElementById("btnZoomReset").textContent = `${Math.round(zoomLevel * 100)}%`;
}

function fitToScreen() {
  isFitMode = true;
  btnFit.classList.add("active");
  canvasEl.style.transform = "scale(1)";
  const availW = viewportEl.clientWidth - 24;
  const fullW = canvasEl.scrollWidth || 860;
  const fitScale = Math.min(1, +(availW / fullW).toFixed(3));
  applyZoom(fitScale);
}

btnFit.onclick = fitToScreen;

document.getElementById("btnZoomIn").onclick = () => {
  isFitMode = false;
  btnFit.classList.remove("active");
  applyZoom(Math.min(1.6, +(zoomLevel + 0.12).toFixed(2)));
};
document.getElementById("btnZoomOut").onclick = () => {
  isFitMode = false;
  btnFit.classList.remove("active");
  applyZoom(Math.max(0.3, +(zoomLevel - 0.12).toFixed(2)));
};
document.getElementById("btnZoomReset").onclick = () => {
  isFitMode = false;
  btnFit.classList.remove("active");
  applyZoom(1);
};

document.getElementById("btnExportPng").onclick = async () => {
  const prevScale = zoomLevel;
  canvasEl.style.transform = "scale(1)";
  holderEl.style.width = `${canvasEl.offsetWidth}px`;
  holderEl.style.height = `${canvasEl.offsetHeight}px`;
  const canvas = await html2canvas(canvasEl, { backgroundColor: "#071316", scale: 2 });
  applyZoom(prevScale);
  const link = document.createElement("a");
  link.download = "mlbb-bracket.png";
  link.href = canvas.toDataURL("image/png");
  link.click();
};

window.addEventListener("resize", () => {
  if (isFitMode) fitToScreen();
});

renderBracket();
fitToScreen(); setTimeout(fitToScreen, 200);
