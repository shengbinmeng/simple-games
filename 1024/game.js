(() => {
  const SIZE = 4;
  const targetElement = document.querySelector("#target-select");
  const goalCopyElement = document.querySelector("#goal-copy");
  const bestTimeElement = document.querySelector("#best-time");
  const elapsedTimeElement = document.querySelector("#elapsed-time");
  const boardElement = document.querySelector("#board");
  const statusElement = document.querySelector("#status");
  const overlay = document.querySelector("#overlay");
  const overlayTitle = document.querySelector("#overlay-title");
  const overlayCopy = document.querySelector("#overlay-copy");
  const overlayMark = document.querySelector("#overlay-mark");
  const continueButton = document.querySelector("#continue-game");
  const viewBoardButton = document.querySelector("#view-board");
  const cells = [];

  let grid;
  let target = Number(targetElement.value);
  let bestTime = loadBestTime(target);
  let won = false;
  let previousEmpty = -1;
  let startedAt;
  let timerInterval;
  let movementAnimations = [];

  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.setAttribute("role", "gridcell");
    cell.setAttribute("aria-label", "Empty");
    boardElement.append(cell);
    cells.push(cell);
  }

  function timeText(seconds) {
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }

  function loadBestTime(value) {
    const stored = localStorage.getItem(`1024-best-time-${value}`);
    if (stored === null) return null;
    const parsed = Number(stored);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }

  function updateBestTime() {
    bestTimeElement.textContent = bestTime === null ? "--:--" : timeText(bestTime);
  }

  function updateElapsedTime() {
    elapsedTimeElement.textContent = timeText(Math.floor((Date.now() - startedAt) / 1000));
  }

  function updateGoalCopy() {
    goalCopyElement.textContent = `Slide the tiles. Match the numbers. Find your way to ${target}.`;
  }

  function addRandomTile() {
    const empty = [];
    grid.forEach((value, index) => {
      if (value === 0) empty.push(index);
    });
    if (!empty.length) return;
    const index = empty[Math.floor(Math.random() * empty.length)];
    grid[index] = Math.random() < 0.9 ? 2 : 4;
    previousEmpty = index;
  }

  function render() {
    grid.forEach((value, index) => {
      const cell = cells[index];
      cell.textContent = value ? value.toLocaleString() : "";
      cell.setAttribute("aria-label", value ? String(value) : "Empty");
      cell.className = "cell";
      if (value) cell.classList.add(value <= 1024 ? `tile-${value}` : "tile-high");
      if (index === previousEmpty && value) cell.classList.add("spawn");
    });
  }

  function animateMovement(origins) {
    movementAnimations.forEach((animation) => animation.cancel());
    movementAnimations = [];
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    origins.forEach((source, destination) => {
      if (source === undefined || source === destination || typeof cells[destination].animate !== "function") return;
      const sourceRect = cells[source].getBoundingClientRect();
      const destinationRect = cells[destination].getBoundingClientRect();
      const animation = cells[destination].animate([
        { translate: `${sourceRect.left - destinationRect.left}px ${sourceRect.top - destinationRect.top}px` },
        { translate: "0 0" },
      ], { duration: 240, easing: "cubic-bezier(.16, 1, .3, 1)" });
      movementAnimations.push(animation);
    });
  }

  function startGame() {
    movementAnimations.forEach((animation) => animation.cancel());
    movementAnimations = [];
    grid = Array(SIZE * SIZE).fill(0);
    won = false;
    previousEmpty = -1;
    startedAt = Date.now();
    if (timerInterval !== undefined) window.clearInterval(timerInterval);
    timerInterval = window.setInterval(updateElapsedTime, 1000);
    updateElapsedTime();
    overlay.hidden = true;
    overlay.classList.remove("win", "no-moves");
    statusElement.textContent = "Your next move is waiting.";
    updateBestTime();
    addRandomTile();
    addRandomTile();
    render();
  }

  function move(direction) {
    if (!overlay.hidden) return;
    const next = Array(SIZE * SIZE).fill(0);
    const origins = Array(SIZE * SIZE);
    let mergedTile = false;
    let moved = false;

    for (let line = 0; line < SIZE; line += 1) {
      const indices = [];
      for (let offset = 0; offset < SIZE; offset += 1) {
        let row;
        let col;
        if (direction === "left" || direction === "right") {
          row = line;
          col = direction === "left" ? offset : SIZE - 1 - offset;
        } else {
          row = direction === "up" ? offset : SIZE - 1 - offset;
          col = line;
        }
        indices.push(row * SIZE + col);
      }

      const sourceIndices = indices.filter((index) => grid[index] !== 0);
      const values = sourceIndices.map((index) => grid[index]);
      const merged = [];
      for (let i = 0; i < values.length; i += 1) {
        if (values[i] === values[i + 1]) {
          const value = values[i] * 2;
          const destination = indices[merged.length];
          origins[destination] = sourceIndices[i + 1];
          merged.push(value);
          mergedTile = true;
          i += 1;
        } else {
          origins[indices[merged.length]] = sourceIndices[i];
          merged.push(values[i]);
        }
      }
      indices.forEach((index, offset) => {
        next[index] = merged[offset] || 0;
        if (next[index] !== grid[index]) moved = true;
      });
    }

    if (!moved) return;
    grid = next;
    addRandomTile();
    render();
    animateMovement(origins);

    if (!won && grid.includes(target)) {
      won = true;
      const elapsedSeconds = Math.floor((Date.now() - startedAt) / 1000);
      elapsedTimeElement.textContent = timeText(elapsedSeconds);
      const newBest = bestTime === null || elapsedSeconds < bestTime;
      if (newBest) {
        bestTime = elapsedSeconds;
        localStorage.setItem(`1024-best-time-${target}`, String(bestTime));
        updateBestTime();
      }
      const recordCopy = newBest ? " New best time!" : ` Best time: ${timeText(bestTime)}.`;
      showOverlay("You win!", `You reached ${target} in ${timeText(elapsedSeconds)}.${recordCopy}`, "✦", true);
    } else if (!hasMoves()) {
      showOverlay("No more moves", "The board is full. Every great run starts with one more.", "↻");
    } else {
      statusElement.textContent = mergedTile ? "Nice merge." : "Good move. Keep it going.";
    }
  }

  function hasMoves() {
    if (grid.includes(0)) return true;
    for (let row = 0; row < SIZE; row += 1) {
      for (let col = 0; col < SIZE; col += 1) {
        const index = row * SIZE + col;
        if (col < SIZE - 1 && grid[index] === grid[index + 1]) return true;
        if (row < SIZE - 1 && grid[index] === grid[index + SIZE]) return true;
      }
    }
    return false;
  }

  function showOverlay(title, copy, mark, isWin = false) {
    overlayTitle.textContent = title;
    overlayCopy.textContent = copy;
    overlayMark.textContent = mark;
    continueButton.hidden = !isWin || targetElement.selectedIndex === targetElement.options.length - 1;
    overlay.classList.toggle("win", isWin);
    overlay.classList.toggle("no-moves", !isWin);
    viewBoardButton.hidden = isWin && targetElement.selectedIndex !== targetElement.options.length - 1;
    overlay.hidden = false;
    statusElement.textContent = title;
  }

  document.addEventListener("keydown", (event) => {
    const directions = {
      ArrowLeft: "left", a: "left", A: "left",
      ArrowRight: "right", d: "right", D: "right",
      ArrowUp: "up", w: "up", W: "up",
      ArrowDown: "down", s: "down", S: "down",
    };
    const direction = directions[event.key];
    if (direction) {
      event.preventDefault();
      move(direction);
    }
  });

  let touchStart = null;
  boardElement.addEventListener("pointerdown", (event) => {
    touchStart = { x: event.clientX, y: event.clientY };
  });
  boardElement.addEventListener("pointerup", (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
  });
  boardElement.addEventListener("pointercancel", () => { touchStart = null; });

  document.querySelector("#new-game").addEventListener("click", startGame);
  targetElement.addEventListener("change", () => {
    target = Number(targetElement.value);
    bestTime = loadBestTime(target);
    updateGoalCopy();
    startGame();
  });
  document.querySelector("#overlay-new-game").addEventListener("click", startGame);
  viewBoardButton.addEventListener("click", () => { overlay.hidden = true; });
  continueButton.addEventListener("click", () => {
    const nextTarget = targetElement.options[targetElement.selectedIndex + 1];
    if (!nextTarget) return;
    targetElement.selectedIndex += 1;
    target = Number(nextTarget.value);
    bestTime = loadBestTime(target);
    won = false;
    overlay.hidden = true;
    updateBestTime();
    updateGoalCopy();
    statusElement.textContent = `Next target: ${target}. Keep going!`;
  });

  startGame();
})();
