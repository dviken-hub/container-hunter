const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const targetIdEl = document.getElementById("targetId");
const timeReadout = document.getElementById("timeReadout");
const distanceReadout = document.getElementById("distanceReadout");
const wrongReadout = document.getElementById("wrongReadout");
const checkedReadout = document.getElementById("checkedReadout");
const assistToggle = document.getElementById("assistToggle");
const assistDistance = document.getElementById("assistDistance");
const runReadout = document.getElementById("runReadout");
const playerScreen = document.getElementById("playerScreen");
const playerNameInput = document.getElementById("playerNameInput");
const beginSessionButton = document.getElementById("beginSessionButton");
const introScreen = document.getElementById("introScreen");
const skipIntroCheckbox = document.getElementById("skipIntroCheckbox");
const continueIntroButton = document.getElementById("continueIntroButton");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const endScreen = document.getElementById("endScreen");
const sessionScreen = document.getElementById("sessionScreen");
const sessionSummary = document.getElementById("sessionSummary");
const summaryPlayer = document.getElementById("summaryPlayer");
const finalTime = document.getElementById("finalTime");
const finalDistance = document.getElementById("finalDistance");
const finalWrong = document.getElementById("finalWrong");
const finalChecked = document.getElementById("finalChecked");
const playAgainButton = document.getElementById("playAgainButton");
const newSessionButton = document.getElementById("newSessionButton");

const yard = {
  width: 1120,
  height: 720,
  margin: 36
};

const player = {
  x: 74,
  y: 74,
  angle: 0,
  width: 28,
  height: 36,
  speed: 190,
  collisionRadius: 18
};

const keys = {};
const stacks = [];
const containers = [];
const colors = ["#b83f35", "#2e6f9e", "#d8a227", "#2f7b5b", "#6d7785", "#c56934"];

window.__containerHunterDebug = {
  stacks,
  containers,
  get targetContainer() {
    return targetContainer;
  },
  get player() {
    return player;
  },
  collidesWithContainer(x, y) {
    return collidesWithContainer(x, y);
  }
};

let targetContainer = null;
let running = false;
let finished = false;
let startTime = 0;
let elapsed = 0;
let lastFrame = performance.now();
let distanceDriven = 0;
let wrongClicks = 0;
let stoppedReadTime = 0;
const checkedContainers = new Set();
const bypassedContainers = new Set();
const sessionRuns = [];
let currentRunIndex = 0;
let playerName = "Player 1";
const runsPerMode = 5;
const totalRuns = 10;
const skipIntroStorageKey = "containerHunterSkipIntro";

function generateContainerId(index) {
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const prefix =
    letters[(index * 7 + 18) % letters.length] +
    letters[(index * 11 + 2) % letters.length] +
    letters[(index * 5 + 13) % letters.length] +
    letters[(index * 3) % letters.length];
  const serial = String(800000 + Math.floor(Math.random() * 90000) + index * 37).padStart(6, "0");
  const checkDigit = (prefix.charCodeAt(0) + prefix.charCodeAt(2) + Number(serial.slice(-2))) % 10;
  return `${prefix}${serial}-${checkDigit}`;
}

function showPlayerScreen() {
  running = false;
  finished = false;
  endScreen.hidden = true;
  introScreen.hidden = true;
  sessionScreen.hidden = true;
  playerScreen.hidden = false;
  playerNameInput.value = playerName === "Player 1" ? "" : playerName;
  playerNameInput.focus();
}

function beginNamedSession() {
  playerName = playerNameInput.value.trim() || "Player 1";
  playerScreen.hidden = true;

  if (localStorage.getItem(skipIntroStorageKey) === "true") {
    startNewSession();
  } else {
    introScreen.hidden = false;
  }
}

function startNewSession() {
  if (skipIntroCheckbox.checked) {
    localStorage.setItem(skipIntroStorageKey, "true");
  }

  sessionRuns.length = 0;
  currentRunIndex = 0;
  playerScreen.hidden = true;
  introScreen.hidden = true;
  sessionScreen.hidden = true;
  setupRun();
}

function setupRun() {
  stacks.length = 0;
  containers.length = 0;
  wrongClicks = 0;
  distanceDriven = 0;
  stoppedReadTime = 0;
  checkedContainers.clear();
  bypassedContainers.clear();
  elapsed = 0;
  running = false;
  finished = false;
  player.x = 74;
  player.y = 74;
  player.angle = 0;

  const rows = 5;
  const cols = 8;
  const containerWidth = 78;
  const containerHeight = 36;
  const gapX = 50;
  const gapY = 72;
  const startX = 110;
  const startY = 104;
  let nextId = 0;

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const stackIndex = row * cols + col;
      const stackSize = stackIndex < 20 ? 2 : 1;
      const stackOffset = (row % 2) * 8;
      const stack = {
        x: startX + col * (containerWidth + gapX),
        y: startY + row * (containerHeight + gapY) + stackOffset,
        width: containerWidth,
        height: containerHeight,
        color: colors[(row + col) % colors.length],
        boxes: []
      };

      for (let level = 0; level < stackSize; level++) {
        const box = {
          id: generateContainerId(nextId),
          level,
          position: level === 0 ? "bottom" : "top",
          stack
        };
        stack.boxes.push(box);
        containers.push(box);
        nextId++;
      }

      stacks.push(stack);
    }
  }

  targetContainer = containers[Math.floor(Math.random() * containers.length)];
  targetIdEl.textContent = targetContainer.id;
  updateSessionMode();
  updateHud();
  endScreen.hidden = true;
}

function updateSessionMode() {
  const assisted = currentRunIndex >= runsPerMode;
  assistToggle.checked = assisted;
  assistToggle.disabled = true;
  runReadout.textContent = `${playerName} - Run ${currentRunIndex + 1} / ${totalRuns}`;
}

function startRun() {
  if (running || finished) return;
  running = true;
  startTime = performance.now() - elapsed * 1000;
}

function finishRun() {
  running = false;
  finished = true;
  sessionRuns.push({
    run: currentRunIndex + 1,
    mode: assistToggle.checked ? "Assisted" : "Unassisted",
    time: elapsed,
    distance: distanceDriven,
    wrong: wrongClicks,
    checked: checkedContainers.size,
    bypassed: bypassedContainers.size
  });
  finalTime.textContent = formatTime(elapsed);
  finalDistance.textContent = formatMeters(distanceDriven);
  finalWrong.textContent = wrongClicks;
  finalChecked.textContent = checkedContainers.size;
  playAgainButton.textContent = sessionRuns.length >= totalRuns ? "Session summary" : "Next run";
  endScreen.hidden = false;
}

function continueSession() {
  endScreen.hidden = true;

  if (sessionRuns.length >= totalRuns) {
    showSessionSummary();
    return;
  }

  currentRunIndex++;
  setupRun();
}

function showSessionSummary() {
  sessionSummary.innerHTML = "";
  summaryPlayer.textContent = playerName;
  addSummaryGroup("Unassisted runs", sessionRuns.slice(0, runsPerMode));
  addSummaryGroup("Assisted runs", sessionRuns.slice(runsPerMode));
  addSessionTotals();
  sessionScreen.hidden = false;
}

function addSummaryGroup(title, runs) {
  const heading = document.createElement("h3");
  heading.className = "summary-heading";
  heading.textContent = title;
  sessionSummary.appendChild(heading);

  runs.forEach(result => {
    const card = document.createElement("article");
    card.className = "run-card";
    card.innerHTML = `
      <h3>Run ${result.run}</h3>
      <dl>
        <div><dt>Time</dt><dd>${formatTime(result.time)}</dd></div>
        <div><dt>Distance</dt><dd>${formatMeters(result.distance)}</dd></div>
        <div><dt>Wrong</dt><dd>${result.wrong}</dd></div>
        <div><dt>Checked</dt><dd>${result.checked}</dd></div>
      </dl>
    `;
    sessionSummary.appendChild(card);
  });
}

function addSessionTotals() {
  const unassistedRuns = sessionRuns.slice(0, runsPerMode);
  const assistedRuns = sessionRuns.slice(runsPerMode);
  const unassistedTime = average(unassistedRuns.map(result => result.time));
  const assistedTime = average(assistedRuns.map(result => result.time));
  const timeSaved = unassistedTime > 0
    ? Math.max(0, ((unassistedTime - assistedTime) / unassistedTime) * 100)
    : 0;
  const assistedBypassed = assistedRuns.reduce((total, result) => total + result.bypassed, 0);
  const averageBypassed = assistedRuns.length > 0 ? assistedBypassed / assistedRuns.length : 0;

  const block = document.createElement("section");
  block.className = "session-totals";
  block.innerHTML = `
    <h3>Session totals</h3>
    <div>
      <span>Time saved with assist</span>
      <strong>${formatPercent(timeSaved)}</strong>
    </div>
    <div>
      <span>Search stops avoided</span>
      <strong>${assistedBypassed}</strong>
    </div>
    <div>
      <span>Average bypassed per assisted run</span>
      <strong>${averageBypassed.toFixed(1)}</strong>
    </div>
  `;
  sessionSummary.appendChild(block);
}

function average(values) {
  if (values.length === 0) return 0;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function formatPercent(value) {
  const clamped = Number.isFinite(value) ? value : 0;
  return `${clamped.toFixed(1)}%`;
}

function formatTime(seconds) {
  return `${seconds.toFixed(1)}s`;
}

function formatMeters(distance) {
  return `${Math.round(distance / 7)} m`;
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function containerCenter(container) {
  const stack = container.stack || container;
  return {
    x: stack.x + stack.width / 2,
    y: stack.y + stack.height / 2
  };
}

function stackBounds(stack, padding = 0) {
  const topOffset = (stack.boxes.length - 1) * 4;
  return {
    left: stack.x - padding,
    top: stack.y - topOffset - padding,
    right: stack.x + stack.width + topOffset + padding,
    bottom: stack.y + stack.height + padding
  };
}

function containerBounds(container, padding = 0) {
  const offset = container.level * 4;
  const stack = container.stack;
  return {
    left: stack.x + offset - padding,
    top: stack.y - offset - padding,
    right: stack.x + offset + stack.width + padding,
    bottom: stack.y - offset + stack.height + padding
  };
}

function collidesWithContainer(x, y) {
  return stacks.some(stack => {
    const bounds = stackBounds(stack, player.collisionRadius);
    return x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom;
  });
}

function distanceToContainer(container) {
  return distance(player, containerCenter(container));
}

function canRead(container) {
  return distanceToContainer(container) < 105;
}

function updateHud() {
  timeReadout.textContent = formatTime(elapsed);
  distanceReadout.textContent = formatMeters(distanceDriven);
  wrongReadout.textContent = wrongClicks;
  checkedReadout.textContent = checkedContainers.size;

  if (assistToggle.checked && targetContainer) {
    assistDistance.textContent = formatMeters(distanceToContainer(targetContainer));
  } else {
    assistDistance.textContent = "--";
  }
}

function movePlayer(dt) {
  let dx = 0;
  let dy = 0;

  if (keys.ArrowLeft || keys.KeyA) dx -= 1;
  if (keys.ArrowRight || keys.KeyD) dx += 1;
  if (keys.ArrowUp || keys.KeyW) dy -= 1;
  if (keys.ArrowDown || keys.KeyS) dy += 1;

  if (dx === 0 && dy === 0) return false;

  const length = Math.hypot(dx, dy);
  dx /= length;
  dy /= length;

  const oldX = player.x;
  const oldY = player.y;
  const step = player.speed * dt;
  const nextX = Math.max(yard.margin, Math.min(yard.width - yard.margin, player.x + dx * step));
  const nextY = Math.max(yard.margin, Math.min(yard.height - yard.margin, player.y + dy * step));

  if (!collidesWithContainer(nextX, player.y)) {
    player.x = nextX;
  }

  if (!collidesWithContainer(player.x, nextY)) {
    player.y = nextY;
  }

  player.angle = Math.atan2(dy, dx) + Math.PI / 2;
  distanceDriven += Math.hypot(player.x - oldX, player.y - oldY);
  return Math.hypot(player.x - oldX, player.y - oldY) > 0.4;
}

function updateCheckedContainers(dt, isMoving) {
  const readableContainers = containers.filter(canRead);

  if (isMoving) {
    if (assistToggle.checked) {
      readableContainers.forEach(container => {
        if (container !== targetContainer && !checkedContainers.has(container.id)) {
          bypassedContainers.add(container.id);
        }
      });
    }
    stoppedReadTime = 0;
    return;
  }

  if (readableContainers.length === 0) {
    stoppedReadTime = 0;
    return;
  }

  stoppedReadTime += dt;
  if (stoppedReadTime < 0.35) return;

  readableContainers.forEach(container => {
    checkedContainers.add(container.id);
    bypassedContainers.delete(container.id);
  });
}

function drawYard() {
  ctx.fillStyle = "#596268";
  ctx.fillRect(0, 0, yard.width, yard.height);

  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.lineWidth = 2;
  for (let x = 60; x < yard.width; x += 100) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, yard.height);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(0, 42, yard.width, 4);
  ctx.fillRect(0, yard.height - 46, yard.width, 4);

  ctx.fillStyle = "#e7d65d";
  ctx.font = "700 13px Arial";
  ctx.fillText("GATE 04", 26, 30);
  ctx.fillText("STACK BLOCK C", 26, yard.height - 18);
}

function drawStack(stack) {
  const readable = stack.boxes.some(canRead);

  stack.boxes.forEach(box => {
    const offset = box.level * 4;
    const targetVisible = assistToggle.checked && box === targetContainer && readable;

    ctx.fillStyle = box.level === 0 ? stack.color : shade(stack.color, -18);
    ctx.fillRect(stack.x + offset, stack.y - offset, stack.width, stack.height);
    ctx.strokeStyle = targetVisible ? "#f4c84a" : "rgba(0,0,0,0.38)";
    ctx.lineWidth = targetVisible ? 5 : 2;
    ctx.strokeRect(stack.x + offset, stack.y - offset, stack.width, stack.height);

    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1;
    for (let rib = 12; rib < stack.width; rib += 14) {
      ctx.beginPath();
      ctx.moveTo(stack.x + offset + rib, stack.y - offset + 4);
      ctx.lineTo(stack.x + offset + rib, stack.y - offset + stack.height - 4);
      ctx.stroke();
    }

    drawBoxMarker(stack, box, offset);
  });

  if (readable) {
    stack.boxes.forEach(drawContainerLabel);
  }
}

function drawBoxMarker(stack, box, offset) {
  const markerX = box.position === "top" ? stack.x + offset + stack.width - 15 : stack.x + offset + 15;
  const markerY = box.position === "top" ? stack.y - offset + 10 : stack.y - offset + stack.height - 10;

  ctx.save();
  ctx.translate(markerX, markerY);
  ctx.fillStyle = "#fff7dc";
  ctx.strokeStyle = "rgba(0,0,0,0.55)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (box.position === "top") {
    ctx.moveTo(0, -7);
    ctx.lineTo(8, 7);
    ctx.lineTo(-8, 7);
  } else {
    ctx.moveTo(0, 7);
    ctx.lineTo(8, -7);
    ctx.lineTo(-8, -7);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawContainerLabel(box) {
  const stack = box.stack;
  const x = stack.x + stack.width / 2 + box.level * 4;
  const y = box.position === "top" && stack.boxes.length > 1
    ? stack.y - 24
    : stack.y + stack.height + (stack.boxes.length > 1 ? 18 : 16);
  const label = `${box.position === "top" ? "^T" : "vB"} ${box.id}`;

  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#fff7dc";
  ctx.strokeStyle = "rgba(0,0,0,0.5)";
  ctx.lineWidth = 1;
  ctx.fillRect(-64, -12, 128, 24);
  ctx.strokeRect(-64, -12, 128, 24);
  ctx.fillStyle = "#182229";
  ctx.font = "800 12px Courier New";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 0, 1);
  ctx.restore();
}

function shade(hex, amount) {
  const value = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (value >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((value >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (value & 255) + amount));
  return `rgb(${r}, ${g}, ${b})`;
}

function drawPlayer() {
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);

  ctx.fillStyle = "#f2bd43";
  ctx.fillRect(-player.width / 2, -player.height / 2, player.width, player.height);
  ctx.fillStyle = "#26323a";
  ctx.fillRect(-player.width / 2 + 4, -player.height / 2 + 4, player.width - 8, 10);
  ctx.fillStyle = "#3b464e";
  ctx.fillRect(-player.width / 2 - 4, -9, 5, 12);
  ctx.fillRect(player.width / 2 - 1, -9, 5, 12);
  ctx.fillRect(-player.width / 2 - 4, 9, 5, 12);
  ctx.fillRect(player.width / 2 - 1, 9, 5, 12);
  ctx.fillStyle = "#d64b3a";
  ctx.fillRect(-7, 6, 14, 15);

  ctx.restore();
}

function drawAssistArrow() {
  if (!assistToggle.checked || !targetContainer || finished) return;

  const target = containerCenter(targetContainer);
  const angle = Math.atan2(target.y - player.y, target.x - player.x);
  const arrowX = player.x + Math.cos(angle) * 58;
  const arrowY = player.y + Math.sin(angle) * 58;

  ctx.save();
  ctx.translate(arrowX, arrowY);
  ctx.rotate(angle);
  ctx.fillStyle = "#f4c84a";
  ctx.strokeStyle = "#1f2a32";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-12, -12);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-12, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawStartPrompt() {
  if (running || finished || elapsed > 0) return;

  ctx.fillStyle = "rgba(20, 27, 31, 0.62)";
  ctx.fillRect(0, 0, yard.width, yard.height);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.font = "900 34px Arial";
  ctx.fillText("Start run", yard.width / 2, yard.height / 2 - 18);
  ctx.font = "700 16px Arial";
  ctx.fillText("Use arrows or WASD, then click the matching container.", yard.width / 2, yard.height / 2 + 18);
  ctx.textAlign = "left";
}

function draw() {
  drawYard();
  stacks.forEach(drawStack);
  drawAssistArrow();
  drawPlayer();
  drawStartPrompt();
}

function gameLoop(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;

  if (running) {
    elapsed = (now - startTime) / 1000;
    const isMoving = movePlayer(dt);
    updateCheckedContainers(dt, isMoving);
  }

  updateHud();
  draw();
  requestAnimationFrame(gameLoop);
}

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height
  };
}

function clickedContainer(point) {
  const labelHit = containers.findLast(container => canRead(container) && pointInLabel(point, container));
  return labelHit || null;
}

function labelBounds(container) {
  const stack = container.stack;
  const x = stack.x + stack.width / 2 + container.level * 4;
  const y = container.position === "top" && stack.boxes.length > 1
    ? stack.y - 24
    : stack.y + stack.height + (stack.boxes.length > 1 ? 18 : 16);

  return {
    left: x - 64,
    top: y - 12,
    right: x + 64,
    bottom: y + 12
  };
}

function pointInLabel(point, container) {
  const bounds = labelBounds(container);
  return point.x >= bounds.left && point.x <= bounds.right && point.y >= bounds.top && point.y <= bounds.bottom;
}

function keyboardControlsAllowed() {
  const activeTag = document.activeElement ? document.activeElement.tagName : "";
  return playerScreen.hidden &&
    introScreen.hidden &&
    endScreen.hidden &&
    sessionScreen.hidden &&
    activeTag !== "INPUT" &&
    activeTag !== "TEXTAREA";
}

window.addEventListener("keydown", event => {
  if (!keyboardControlsAllowed()) return;

  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD", "KeyW", "KeyS"].includes(event.code)) {
    event.preventDefault();
    keys[event.code] = true;
    startRun();
  }
});

window.addEventListener("keyup", event => {
  keys[event.code] = false;
});

canvas.addEventListener("click", event => {
  if (finished || !keyboardControlsAllowed()) return;

  startRun();
  const container = clickedContainer(canvasPoint(event));
  if (!container || !canRead(container)) return;

  if (container === targetContainer) {
    finishRun();
  } else {
    wrongClicks++;
  }
});

beginSessionButton.addEventListener("click", beginNamedSession);
playerNameInput.addEventListener("keydown", event => {
  if (event.key === "Enter") beginNamedSession();
});
continueIntroButton.addEventListener("click", startNewSession);
startButton.addEventListener("click", startRun);
restartButton.addEventListener("click", showPlayerScreen);
playAgainButton.addEventListener("click", continueSession);
newSessionButton.addEventListener("click", showPlayerScreen);
assistToggle.addEventListener("change", updateHud);

showPlayerScreen();
requestAnimationFrame(gameLoop);
