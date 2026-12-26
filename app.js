(() => {
  "use strict";

  const games = [
    { id: "duck-dash", title: "Duck Dash", description: "Dodge, dash, and grab the golden eggs.", category: "Action", icon: "🦆", rating: "4.9", type: "dodge", controls: "Move with ← → or A / D · Collect eggs, dodge rocks", help: "← → or A / D to move", featured: true },
    { id: "hoop-flock", title: "Hoop Flock", description: "Take flight and thread the hoops.", category: "Arcade", icon: "🐤", rating: "4.8", type: "flap", controls: "Tap, click, or press Space to flap", help: "SPACE / CLICK to flap", featured: true },
    { id: "turbo-treads", title: "Turbo Treads", description: "Weave through traffic. How far can you go?", category: "Racing", icon: "🏎️", rating: "4.8", type: "racing", controls: "← → or A / D to steer · Avoid traffic", help: "← → or A / D to steer", featured: true },
    { id: "penalty-panic", title: "Penalty Panic", description: "Pick your spot and beat the keeper.", category: "Sports", icon: "⚽", rating: "4.7", type: "penalty", controls: "Click or tap a target to shoot", help: "CLICK / TAP to shoot", featured: true },
    { id: "tile-tumble", title: "Tile Tumble", description: "Slide, merge, and reach the 2048 tile.", category: "Puzzle", icon: "🔢", rating: "4.9", type: "puzzle", controls: "Arrow keys or swipe to move tiles", help: "ARROWS / SWIPE to move", featured: true },
    { id: "maze-of-mallard", title: "Maze of Mallard", description: "Find the key. Make it to the pond.", category: "Adventure", icon: "🗺️", rating: "4.8", type: "maze", controls: "Arrow keys or WASD · Find the key, then the pond", help: "ARROWS / WASD to move", featured: true }
  ];
  const categories = ["All games", "Racing", "Sports", "Action", "Arcade", "Puzzle", "Adventure"];
  const glyphs = { "All games": "✦", Racing: "⌁", Sports: "⚽", Action: "⚡", Arcade: "◈", Puzzle: "▦", Adventure: "⌖" };
  const grid = document.querySelector("#game-grid");
  const searchInput = document.querySelector("#search");
  const filterRow = document.querySelector("#filter-row");
  const nav = document.querySelector("#category-nav");
  const dialog = document.querySelector("#game-dialog");
  const canvas = document.querySelector("#game-canvas");
  const ctx = canvas.getContext("2d");
  const overlay = document.querySelector("#game-overlay");
  const scoreNode = document.querySelector("#game-score");
  let category = "All games";
  let search = "";
  let activeGame = null;
  let gameState = null;
  let animation = 0;
  let lastTime = 0;
  let keys = new Set();
  let pointerX = null;

  function renderNavigation() {
    nav.innerHTML = categories.slice(1).map(name => `<button class="nav-item" data-category="${name}"><span class="nav-icon">${glyphs[name]}</span> ${name}</button>`).join("");
    filterRow.innerHTML = categories.map(name => `<button class="filter-chip${name === category ? " selected" : ""}" data-category="${name}">${glyphs[name]}&nbsp; ${name}</button>`).join("");
    document.querySelectorAll("[data-category]").forEach(button => button.addEventListener("click", () => {
      category = button.dataset.category;
      if (button.closest("#category-nav")) search = "";
      render();
    }));
  }

  function visibleGames() {
    return games.filter(game => (category === "All games" ||
      (category === "Featured" && game.featured) ||
      category === "Recently added" ||
      game.category === category) &&
      `${game.title} ${game.description} ${game.category}`.toLowerCase().includes(search));
  }

  function render() {
    renderNavigation();
    const found = visibleGames();
    grid.innerHTML = found.map(game => `<article class="game-card" role="button" tabindex="0" data-game="${game.id}" aria-label="Play ${game.title}">
      <div class="game-thumb thumb-${game.category.toLowerCase()}">
        <span class="game-category">${game.category}</span><span class="thumb-art" aria-hidden="true">${game.icon}</span><span class="play-badge">▶ PLAY NOW</span>
      </div><div class="game-info"><div><h3>${game.title}</h3><p>${game.description}</p></div><div class="game-rating">★ <span>${game.rating}</span></div></div>
    </article>`).join("");
    grid.querySelectorAll(".game-card").forEach(card => {
      card.addEventListener("click", () => startGame(games.find(game => game.id === card.dataset.game)));
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); startGame(games.find(game => game.id === card.dataset.game)); }
      });
    });
    document.querySelector("#empty-state").hidden = found.length > 0;
    document.querySelector("#clear-filter").hidden = category === "All games" && !search;
    document.querySelector("#results-count").textContent = `${found.length} GAME${found.length === 1 ? "" : "S"}`;
    document.querySelector("#game-count").textContent = `${games.length}`;
    document.querySelectorAll(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.category === category));
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (activeGame) draw(performance.now());
  }

  function startGame(game) {
    activeGame = game;
    document.querySelector("#game-title").textContent = game.title;
    document.querySelector("#game-help").textContent = game.help;
    document.querySelector("#game-instructions").textContent = game.controls;
    overlay.hidden = true;
    pointerX = null;
    dialog.showModal();
    resetGame();
    requestAnimationFrame(() => { resizeCanvas(); canvas.focus(); });
  }

  function resetGame() {
    cancelAnimationFrame(animation);
    keys.clear();
    lastTime = 0;
    overlay.hidden = true;
    gameState = createState(activeGame.type);
    scoreNode.textContent = "0";
    animation = requestAnimationFrame(draw);
  }

  function createState(type) {
    const state = { type, score: 0, over: false, time: 0, entities: [], player: { x: .5, y: .78, vy: 0, lane: 1 }, spawned: 0 };
    if (type === "puzzle") { state.board = Array.from({ length: 4 }, () => [0, 0, 0, 0]); addTile(state.board); addTile(state.board); }
    if (type === "maze") {
      state.maze = [
        "#############", "#S#.....#...#", "#.#.###.#.#.#", "#...#...#.#.#",
        "###.#.###.#.#", "#...#.....#.#", "#.#####.###.#", "#.....#...#.#",
        "#.###.#.#.#.#", "#...#...#...E", "#############"
      ];
      state.mx = 1; state.my = 1; state.hasKey = false;
      state.keyX = 7; state.keyY = 5;
    }
    return state;
  }

  function canvasSize() { const rect = canvas.getBoundingClientRect(); return { w: rect.width, h: rect.height }; }
  function draw(time) {
    if (!activeGame || !gameState || dialog.open === false) return;
    const { w, h } = canvasSize();
    if (w < 1 || h < 1) { animation = requestAnimationFrame(draw); return; }
    const dt = Math.min((time - (lastTime || time)) / 1000, .04);
    lastTime = time;
    const s = gameState;
    if (!s.over && s.type !== "puzzle" && s.type !== "maze" && s.type !== "penalty") updateArcade(s, dt, w, h);
    ctx.clearRect(0, 0, w, h);
    if (s.type === "dodge") drawDodge(w, h, s);
    else if (s.type === "flap") drawFlap(w, h, s);
    else if (s.type === "racing") drawRacing(w, h, s);
    else if (s.type === "penalty") drawPenalty(w, h, s);
    else if (s.type === "puzzle") drawPuzzle(w, h, s);
    else if (s.type === "maze") drawMaze(w, h, s);
    scoreNode.textContent = `${s.score}`;
    if (!s.over && s.type !== "puzzle" && s.type !== "maze" && s.type !== "penalty") animation = requestAnimationFrame(draw);
  }

  function updateArcade(s, dt, w, h) {
    s.time += dt;
    const player = s.player;
    const laneCount = s.type === "racing" ? 3 : 5;
    if (pointerX !== null) player.lane = Math.max(0, Math.min(laneCount - 1, Math.floor(pointerX / w * laneCount)));
    if (keys.has("ArrowLeft") || keys.has("a")) player.lane = Math.max(0, player.lane - dt * 3.3);
    if (keys.has("ArrowRight") || keys.has("d")) player.lane = Math.min(laneCount - 1, player.lane + dt * 3.3);
    player.x += ((player.lane / (laneCount - 1)) - player.x) * Math.min(1, dt * 9);
    if (s.type === "flap") {
      if (keys.has(" ") && !s.spaceDown) { player.vy = -330; s.spaceDown = true; }
      if (!keys.has(" ")) s.spaceDown = false;
      player.vy += 760 * dt; player.y += player.vy * dt;
    }
    s.spawned += dt;
    const interval = s.type === "flap" ? 1.65 : s.type === "racing" ? .85 : .68;
    if (s.spawned > interval) {
      s.spawned = 0;
      const lane = Math.floor(Math.random() * laneCount);
      s.entities.push({ lane, y: -.08, kind: s.type === "dodge" && Math.random() > .58 ? "egg" : "hazard", passed: false });
    }
    const speed = s.type === "flap" ? .29 : .4 + Math.min(s.time * .008, .26);
    for (const entity of s.entities) {
      entity.y += speed * dt;
      if (!entity.passed && entity.y > (s.type === "flap" ? .70 : .78)) {
        entity.passed = true;
        if (s.type !== "dodge" || entity.kind === "hazard") s.score++;
      }
      const delta = Math.abs(entity.lane - player.x * (laneCount - 1));
      const playerY = s.type === "flap" ? player.y : .82;
      if (!s.over && delta < .48 && Math.abs(entity.y - playerY) < .07) {
        if (s.type === "dodge" && entity.kind === "egg") { entity.passed = true; entity.y = 2; s.score += 5; }
        else endGame(s, s.type === "flap" ? "SPLASH!" : "GAME OVER", s.type === "dodge" ? "A rock got you. Want another run?" : "Nice run! Ready for another?");
      }
    }
    s.entities = s.entities.filter(e => e.y < 1.12);
    if (s.type === "flap" && (player.y < .03 || player.y > .94)) endGame(s, "SPLASH!", "The pond is right there. Give it another go!");
    if (s.type === "dodge") s.score += dt * .7;
  }

  function drawBackdrop(w, h, color = "#111e32") {
    ctx.fillStyle = color; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "#ffffff0a"; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 38) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 38) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  }

  function drawDodge(w, h, s) {
    drawBackdrop(w, h, "#18283a");
    ctx.fillStyle = "#20374a"; ctx.fillRect(w * .1, 0, w * .8, h);
    ctx.strokeStyle = "#496271"; ctx.setLineDash([10, 14]); ctx.lineWidth = 2;
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(w * (.1 + .16 * i), 0); ctx.lineTo(w * (.1 + .16 * i), h); ctx.stroke(); } ctx.setLineDash([]);
    s.entities.forEach(e => drawEmoji(e.kind === "egg" ? "🥚" : "🪨", w * (.18 + e.lane * .16), e.y * h, Math.max(22, w * .05)));
    drawEmoji("🦆", w * (.18 + s.player.x * .64), h * .82, Math.max(30, w * .07));
  }

  function drawFlap(w, h, s) {
    const gradient = ctx.createLinearGradient(0, 0, 0, h); gradient.addColorStop(0, "#294469"); gradient.addColorStop(1, "#76bdd4");
    drawBackdrop(w, h, "#1d3b60"); ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h);
    s.entities.forEach(e => {
      const x = w * (.12 + e.lane * .19), gap = Math.max(100, h * .26), top = e.y * h;
      ctx.fillStyle = "#76d3a0"; ctx.fillRect(x, 0, 48, Math.max(0, top - gap / 2)); ctx.fillRect(x, top + gap / 2, 48, h);
      ctx.fillStyle = "#9ce6b3"; ctx.fillRect(x - 5, top - gap / 2 - 12, 58, 12); ctx.fillRect(x - 5, top + gap / 2, 58, 12);
      if (!e.passed && Math.abs(s.player.x * (w - 40) - x) < 40 && Math.abs(s.player.y * h - top) > gap / 2) endGame(s, "SPLASH!", "The pond is right there. Give it another go!");
    });
    ctx.fillStyle = "#b1e7a0"; ctx.fillRect(0, h - 22, w, 22);
    drawEmoji("🐤", s.player.x * (w - 50) + 25, s.player.y * h, 34);
    ctx.fillStyle = "#fff9"; ctx.font = "12px DM Sans"; ctx.textAlign = "center"; ctx.fillText("TAP OR SPACE TO FLAP", w / 2, 27);
  }

  function drawRacing(w, h, s) {
    drawBackdrop(w, h, "#132a31");
    ctx.fillStyle = "#245648"; ctx.fillRect(0, 0, w, h);
    const roadW = w * .58, roadX = (w - roadW) / 2;
    ctx.fillStyle = "#293541"; ctx.fillRect(roadX, 0, roadW, h);
    ctx.fillStyle = "#eecc78"; ctx.fillRect(roadX, 0, 4, h); ctx.fillRect(roadX + roadW - 4, 0, 4, h);
    ctx.strokeStyle = "#b7c5c966"; ctx.setLineDash([20, 18]); ctx.lineWidth = 3;
    for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(roadX + roadW * i / 3, 0); ctx.lineTo(roadX + roadW * i / 3, h); ctx.stroke(); } ctx.setLineDash([]);
    s.entities.forEach(e => drawEmoji("🚙", roadX + roadW * (e.lane + .5) / 3, e.y * h, 31));
    const x = roadX + roadW * (s.player.x * 2 + .5) / 3;
    drawEmoji("🏎️", x, h * .82, 38);
    s.entities.forEach(e => { if (Math.abs(e.lane - Math.round(s.player.x * 2)) < .4 && Math.abs(e.y - .82) < .09) endGame(s, "CRASH!", "Traffic happens. Jump back in for another lap."); });
  }

  function drawPenalty(w, h, s) {
    drawBackdrop(w, h, "#1e593f");
    ctx.fillStyle = "#286c4a"; ctx.fillRect(w * .07, h * .1, w * .86, h * .84);
    ctx.strokeStyle = "#c3ebbc80"; ctx.lineWidth = 2; ctx.strokeRect(w * .13, h * .15, w * .74, h * .72);
    ctx.beginPath(); ctx.arc(w / 2, h * .7, h * .17, Math.PI, 0); ctx.stroke();
    const gx = w * .32, gy = h * .17, gw = w * .36, gh = h * .26;
    ctx.strokeStyle = "#e9f4dc"; ctx.lineWidth = 5; ctx.strokeRect(gx, gy, gw, gh);
    ctx.strokeStyle = "#ffffff45"; ctx.lineWidth = 1;
    for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.moveTo(gx + gw * i / 8, gy); ctx.lineTo(gx + gw * i / 8, gy + gh); ctx.stroke(); }
    for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(gx, gy + gh * i / 5); ctx.lineTo(gx + gw, gy + gh * i / 5); ctx.stroke(); }
    drawEmoji("🧤", w * .5, h * .34, 39);
    if (s.kick) { drawEmoji("⚽", s.kick.x * w, s.kick.y * h, 26); ctx.fillStyle = "#e8f0de"; ctx.font = "700 14px DM Sans"; ctx.textAlign = "center"; ctx.fillText(s.kick.goal ? "GOAL!" : "SAVED!", w / 2, h * .56); }
    else { drawEmoji("⚽", w / 2, h * .73, 28); ctx.fillStyle = "#fff"; ctx.font = "12px DM Sans"; ctx.textAlign = "center"; ctx.fillText("PICK A CORNER!", w / 2, h * .9); }
  }

  function addTile(board) {
    const empty = [];
    board.forEach((row, y) => row.forEach((v, x) => { if (!v) empty.push([x, y]); }));
    if (empty.length) { const [x, y] = empty[Math.floor(Math.random() * empty.length)]; board[y][x] = Math.random() < .9 ? 2 : 4; }
  }
  function moveBoard(board, dir) {
    const before = JSON.stringify(board);
    let points = 0;
    for (let i = 0; i < 4; i++) {
      const coords = [];
      for (let j = 0; j < 4; j++) coords.push(dir === "left" || dir === "right" ? [dir === "left" ? j : 3 - j, i] : [i, dir === "up" ? j : 3 - j]);
      const vals = coords.map(([x, y]) => board[y][x]).filter(Boolean), merged = [];
      for (let j = 0; j < vals.length; j++) {
        if (vals[j] === vals[j + 1]) { merged.push(vals[j] * 2); points += vals[j] * 2; j++; }
        else merged.push(vals[j]);
      }
      coords.forEach(([x, y], j) => { board[y][x] = merged[j] || 0; });
    }
    if (before !== JSON.stringify(board)) addTile(board);
    return { moved: before !== JSON.stringify(board), points };
  }
  function drawPuzzle(w, h, s) {
    drawBackdrop(w, h, "#1b1a22");
    const size = Math.min(w * .79, h * .78, 430), x0 = (w - size) / 2, y0 = (h - size) / 2 + 5, gap = size * .025, tile = (size - gap * 5) / 4;
    ctx.fillStyle = "#554a40"; roundedRect(x0, y0, size, size, 12, true);
    const colors = { 2: "#eee4da", 4: "#ede0c8", 8: "#f2b179", 16: "#f59563", 32: "#f67c5f", 64: "#f65e3b", 128: "#edcf72", 256: "#edcc61", 512: "#edc850", 1024: "#edc53f", 2048: "#edc22e" };
    s.board.forEach((row, y) => row.forEach((value, x) => {
      const px = x0 + gap + x * (tile + gap), py = y0 + gap + y * (tile + gap);
      ctx.fillStyle = value ? (colors[value] || "#3c3a32") : "#6b6054"; roundedRect(px, py, tile, tile, 7, true);
      if (value) { ctx.fillStyle = value < 8 ? "#64584d" : "#fff8ed"; ctx.font = `700 ${value > 99 ? tile * .3 : tile * .39}px Space Grotesk`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(`${value}`, px + tile / 2, py + tile / 2 + 1); }
    }));
    ctx.textBaseline = "alphabetic";
    if (s.board.flat().includes(2048)) endGame(s, "NICE MERGE!", "You made it to 2048. Keep going or start fresh!");
    else if (!s.board.some(row => row.includes(0)) && !["left", "right", "up", "down"].some(d => canMove(s.board, d))) endGame(s, "NO MORE MOVES", "The board is full. Give it another shuffle.");
  }
  function canMove(board, dir) { const copy = board.map(row => [...row]); return moveBoard(copy, dir).moved; }
  function roundedRect(x, y, w, h, r, fill) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); if (fill) ctx.fill(); else ctx.stroke(); }

  function drawMaze(w, h, s) {
    drawBackdrop(w, h, "#152a28");
    const rows = s.maze, cell = Math.min(w / 15, h / 12), ox = (w - cell * 13) / 2, oy = (h - cell * 11) / 2;
    rows.forEach((row, y) => [...row].forEach((ch, x) => {
      const px = ox + x * cell, py = oy + y * cell;
      ctx.fillStyle = ch === "#" ? "#31544a" : "#1c352f"; ctx.fillRect(px, py, cell - 1, cell - 1);
      if (ch === "E") drawEmoji("🪷", px + cell / 2, py + cell / 2, cell * .65);
    }));
    if (!s.hasKey) drawEmoji("🔑", ox + s.keyX * cell + cell / 2, oy + s.keyY * cell + cell / 2, cell * .55);
    drawEmoji("🦆", ox + s.mx * cell + cell / 2, oy + s.my * cell + cell / 2, cell * .68);
    ctx.fillStyle = "#dcf3d5"; ctx.font = "12px DM Sans"; ctx.textAlign = "center"; ctx.fillText(s.hasKey ? "KEY FOUND — REACH THE POND!" : "FIND THE KEY!", w / 2, Math.max(18, oy - 12));
  }
  function drawEmoji(emoji, x, y, size) {
    ctx.font = `${size}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(emoji, x, y); ctx.textBaseline = "alphabetic";
  }
  function endGame(s, title, text) {
    if (s.over) return;
    s.over = true;
    overlay.innerHTML = `<div class="overlay-card"><div class="overlay-icon">${title.includes("GOAL") || title.includes("MERGE") ? "🎉" : "🦆"}</div><h2>${title}</h2><p>${text}<br>Your score: <strong>${Math.floor(s.score)}</strong></p><button class="primary-button" id="play-again">Play again <span>↻</span></button></div>`;
    overlay.hidden = false;
    overlay.querySelector("#play-again").addEventListener("click", resetGame);
  }

  function gameKeydown(event) {
    if (!dialog.open || !activeGame) return;
    const key = event.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", "arrowdown", " "].includes(key)) event.preventDefault();
    keys.add(key === " " ? " " : key);
    if (activeGame.type === "puzzle" && ["arrowleft", "arrowright", "arrowup", "arrowdown"].includes(key)) {
      const direction = { arrowleft: "left", arrowright: "right", arrowup: "up", arrowdown: "down" }[key];
      const result = moveBoard(gameState.board, direction);
      if (result.moved) gameState.score += result.points;
      draw(performance.now());
    } else if (activeGame.type === "maze" && ["arrowleft", "arrowright", "arrowup", "arrowdown", "w", "a", "s", "d"].includes(key)) {
      moveMaze({ arrowleft: "left", a: "left", arrowright: "right", d: "right", arrowup: "up", w: "up", arrowdown: "down", s: "down" }[key]);
    } else if (activeGame.type === "penalty" && key === " ") shootPenalty(.5, .25);
  }
  function gameKeyup(event) { keys.delete(event.key.toLowerCase()); }
  function moveMaze(direction) {
    const s = gameState; if (s.over) return;
    const delta = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[direction];
    const nx = s.mx + delta[0], ny = s.my + delta[1];
    if (s.maze[ny][nx] === "#") return;
    s.mx = nx; s.my = ny; s.score++;
    if (nx === s.keyX && ny === s.keyY) s.hasKey = true;
    if (s.maze[ny][nx] === "E") {
      if (s.hasKey) endGame(s, "POND FOUND!", "You made it through the maze!"); else s.score--;
    }
    draw(performance.now());
  }
  function shootPenalty(x, y) {
    const s = gameState; if (s.kick || s.over) return;
    const keeperX = .33 + Math.random() * .34, keeperY = .25 + Math.random() * .13;
    const goal = Math.abs(x - keeperX) > .16 || y < keeperY - .09;
    s.kick = { x, y: Math.min(.62, y + .25), goal };
    if (goal) s.score++;
    draw(performance.now());
    if (goal) setTimeout(() => { if (gameState === s && !s.over) s.kick = null; }, 700);
    else endGame(s, "SAVED!", "The keeper guessed right. Take another shot!");
  }

  searchInput.addEventListener("input", () => { search = searchInput.value.trim().toLowerCase(); render(); });
  searchInput.addEventListener("keydown", event => { if (event.key === "Escape") { searchInput.value = ""; search = ""; render(); } });
  document.addEventListener("keydown", event => { if (event.key === "/" && document.activeElement !== searchInput && !dialog.open) { event.preventDefault(); searchInput.focus(); } gameKeydown(event); });
  document.addEventListener("keyup", gameKeyup);
  canvas.addEventListener("pointermove", event => { if (activeGame?.type === "dodge" || activeGame?.type === "racing") pointerX = event.offsetX; });
  canvas.addEventListener("pointerdown", event => {
    if (!activeGame || !gameState || gameState.over) return;
    if (activeGame.type === "flap") { gameState.player.vy = -330; }
    else if (activeGame.type === "penalty") { const rect = canvas.getBoundingClientRect(); shootPenalty((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height); }
    else if (activeGame.type === "puzzle") {
      const rect = canvas.getBoundingClientRect(), dx = event.clientX - rect.left - rect.width / 2, dy = event.clientY - rect.top - rect.height / 2;
      const result = moveBoard(gameState.board, Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down"));
      if (result.moved) gameState.score += result.points;
      draw(performance.now());
    } else if (activeGame.type === "maze") {
      const rect = canvas.getBoundingClientRect(), dx = event.clientX - rect.left - rect.width / 2, dy = event.clientY - rect.top - rect.height / 2;
      moveMaze(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : (dy < 0 ? "up" : "down"));
    }
  });
  document.querySelector("#restart-game").addEventListener("click", resetGame);
  document.querySelector("#close-game").addEventListener("click", () => dialog.close());
  document.querySelector("#fullscreen-game").addEventListener("click", async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.querySelector(".game-frame").requestFullscreen();
    } catch (error) { console.error("Fullscreen is unavailable in this browser.", error); }
  });
  dialog.addEventListener("close", () => { cancelAnimationFrame(animation); activeGame = null; gameState = null; });
  window.addEventListener("resize", resizeCanvas);
  document.querySelector("#jump-in").addEventListener("click", () => document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" }));
  document.querySelector("#clear-filter").addEventListener("click", () => { category = "All games"; search = ""; searchInput.value = ""; render(); });
  document.querySelector("#reset-search").addEventListener("click", () => { category = "All games"; search = ""; searchInput.value = ""; render(); });
  render();
})();
