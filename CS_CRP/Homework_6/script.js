(() => {
  "use strict";

  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const scoreEl = $("score"), bestEl = $("best"), livesEl = $("lives");
  const overlay = $("overlay"), mainBtn = $("mainBtn");
  const pauseBtn = $("pauseBtn"), restartBtn = $("restartBtn");
  const muteBtn = $("muteBtn"), resetDataBtn = $("resetDataBtn");

  const W = 800, H = 480;
  const STORE_KEY = "treasureCatcherDataV1";
  const PLAYER_W = 92, PLAYER_H = 24;
  const keys = { left: false, right: false };
  let state = "menu";
  let score = 0, lives = 3, best = 0, muted = false;
  let player = { x: W / 2 - PLAYER_W / 2, y: H - 58, targetX: W / 2 - PLAYER_W / 2 };
  let objects = [], particles = [], stars = [];
  let spawnClock = 0, lastTime = 0, elapsed = 0, flash = 0;
  let audioCtx = null;
  let pointerDown = false;

  function loadData() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data && Number.isFinite(data.best) && data.best >= 0) best = Math.floor(data.best);
      if (data && typeof data.muted === "boolean") muted = data.muted;
    } catch (_) {
      best = 0; muted = false;
    }
  }
  function saveData() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ best, muted })); }
    catch (_) { /* The game remains playable if storage is blocked or full. */ }
  }
  function updateHUD() {
    scoreEl.textContent = score;
    bestEl.textContent = best;
    livesEl.textContent = Array.from({ length: 3 }, (_, i) => i < lives ? "♥" : "♡").join(" ");
    muteBtn.textContent = muted ? "♫̸" : "♫";
    muteBtn.setAttribute("aria-label", muted ? "Turn sound on" : "Turn sound off");
  }
  function showOverlay(icon, eyebrow, title, copy, buttonText) {
    $("panelIcon").textContent = icon;
    $("panelEyebrow").textContent = eyebrow;
    $("panelTitle").innerHTML = title;
    $("panelCopy").textContent = copy;
    mainBtn.innerHTML = `${buttonText} <span>→</span>`;
    overlay.classList.remove("hidden");
  }
  function hideOverlay() { overlay.classList.add("hidden"); }
  function sound(freq, duration = .09, type = "sine") {
    if (muted) return;
    try {
      audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(.0001, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(.12, audioCtx.currentTime + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, audioCtx.currentTime + duration);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + duration + .02);
    } catch (_) { /* Audio is optional; visual feedback still works. */ }
  }
  function resetRound() {
    score = 0; lives = 3; objects = []; particles = [];
    spawnClock = .45; elapsed = 0; flash = 0;
    player.x = player.targetX = W / 2 - PLAYER_W / 2;
    updateHUD();
  }
  function startGame() {
    resetRound(); state = "playing"; hideOverlay();
    pauseBtn.disabled = false; pauseBtn.textContent = "Ⅱ Pause";
    sound(520, .12);
  }
  function endGame() {
    state = "over"; pauseBtn.disabled = true;
    if (score > best) { best = score; saveData(); }
    updateHUD(); sound(125, .28, "triangle");
    showOverlay("✦", "ROUND COMPLETE", "A fine treasure haul.", `You collected ${score} points. Best score: ${best}.`, "Play again");
  }
  function togglePause() {
    if (state === "playing") {
      state = "paused"; pauseBtn.textContent = "▶ Resume";
      showOverlay("Ⅱ", "TAKE YOUR TIME", "Game paused.", "Your treasure and lives are safe. Resume when ready.", "Resume");
    } else if (state === "paused") {
      state = "playing"; hideOverlay(); pauseBtn.textContent = "Ⅱ Pause"; lastTime = performance.now();
    }
  }
  function addParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, speed = 45 + Math.random() * 145;
      particles.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
        life: .35 + Math.random() * .45, max: .8, size: 2 + Math.random() * 4, color });
    }
  }
  function spawnObject() {
    const bombChance = Math.min(.32, .20 + elapsed * .0015);
    const bomb = Math.random() < bombChance;
    const r = bomb ? 17 : 14;
    objects.push({ x: 28 + Math.random() * (W - 56), y: -24, r,
      type: bomb ? "bomb" : "coin", vy: (bomb ? 185 : 165) + Math.min(150, elapsed * 2.1) + Math.random() * 35,
      spin: Math.random() * Math.PI * 2 });
  }
  function circleRectHit(o, rect) {
    const cx = Math.max(rect.x, Math.min(o.x, rect.x + rect.w));
    const cy = Math.max(rect.y, Math.min(o.y, rect.y + rect.h));
    const dx = o.x - cx, dy = o.y - cy;
    return dx * dx + dy * dy < o.r * o.r;
  }
  function update(dt) {
    if (state !== "playing") return;
    elapsed += dt;
    if (keys.left) player.targetX -= 430 * dt;
    if (keys.right) player.targetX += 430 * dt;
    player.targetX = Math.max(8, Math.min(W - PLAYER_W - 8, player.targetX));
    player.x += (player.targetX - player.x) * Math.min(1, dt * 14);

    spawnClock -= dt;
    if (spawnClock <= 0) {
      spawnObject();
      spawnClock = Math.max(.38, .92 - elapsed * .004) + Math.random() * .25;
    }
    const basket = { x: player.x, y: player.y - 7, w: PLAYER_W, h: PLAYER_H + 12 };
    for (let i = objects.length - 1; i >= 0; i--) {
      const o = objects[i]; o.y += o.vy * dt; o.spin += dt * 3;
      if (circleRectHit(o, basket)) {
        if (o.type === "coin") {
          score += 10; addParticles(o.x, o.y, "#ffd166", 13); sound(720 + Math.min(score, 500), .08);
        } else {
          lives--; flash = .22; addParticles(o.x, o.y, "#ff756f", 18); sound(155, .18, "sawtooth");
        }
        objects.splice(i, 1); updateHUD();
        if (lives <= 0) { endGame(); return; }
      } else if (o.y - o.r > H + 5) objects.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]; p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= .97; p.vy = p.vy * .97 + 80 * dt; p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    flash = Math.max(0, flash - dt);
  }

  function drawBackground() {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#12243b"); grad.addColorStop(1, "#091525");
    ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
    for (const s of stars) {
      ctx.globalAlpha = s.a * (.75 + .25 * Math.sin(elapsed * 1.4 + s.phase));
      ctx.fillStyle = "#d7e4f7"; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(134,164,202,.07)"; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    ctx.fillStyle = "rgba(255,200,87,.07)"; ctx.fillRect(0, H - 24, W, 24);
  }
  function drawCoin(o) {
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(Math.sin(o.spin) * .2);
    ctx.shadowColor = "#ffc857"; ctx.shadowBlur = 17;
    ctx.fillStyle = "#e6a832"; ctx.beginPath(); ctx.arc(0, 0, o.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#ffe39a"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, o.r - 4, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "#fff0bd"; ctx.font = "bold 17px Georgia"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", 0, 1);
    ctx.restore();
  }
  function drawBomb(o) {
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.shadowColor = "#ff625e"; ctx.shadowBlur = 13;
    ctx.fillStyle = "#273448"; ctx.beginPath(); ctx.arc(0, 2, o.r, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#aab8c9"; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = "#ff9a70"; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(5, -13); ctx.quadraticCurveTo(12, -24, 18, -18); ctx.stroke();
    ctx.fillStyle = "#ffce75"; ctx.beginPath(); ctx.arc(19, -19, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#dbe5f2"; ctx.font = "bold 15px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("!", 0, 2);
    ctx.restore();
  }
  function drawBasket() {
    const x = player.x, y = player.y;
    ctx.save(); ctx.shadowColor = "rgba(255,174,67,.25)"; ctx.shadowBlur = 15;
    ctx.fillStyle = "#b87537"; ctx.beginPath(); ctx.moveTo(x + 5, y); ctx.lineTo(x + PLAYER_W - 5, y);
    ctx.lineTo(x + PLAYER_W - 15, y + PLAYER_H); ctx.lineTo(x + 15, y + PLAYER_H); ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0; ctx.strokeStyle = "#f0bd70"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x + 2, y); ctx.lineTo(x + PLAYER_W - 2, y); ctx.stroke();
    ctx.strokeStyle = "rgba(255,225,169,.55)"; ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) { const xx = x + i * PLAYER_W / 6; ctx.beginPath(); ctx.moveTo(xx, y + 5); ctx.lineTo(xx - 4, y + PLAYER_H - 2); ctx.stroke(); }
    ctx.restore();
  }
  function draw() {
    drawBackground();
    for (const o of objects) o.type === "coin" ? drawCoin(o) : drawBomb(o);
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1; drawBasket();
    if (flash > 0) { ctx.fillStyle = `rgba(255,70,70,${flash * .35})`; ctx.fillRect(0, 0, W, H); }
  }
  function frame(now) {
    const dt = Math.min(.033, Math.max(0, (now - lastTime) / 1000 || 0));
    lastTime = now; update(dt); draw(); requestAnimationFrame(frame);
  }
  function setTargetFromPointer(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    const x = (event.clientX - rect.left) * scaleX;
    player.targetX = Math.max(8, Math.min(W - PLAYER_W - 8, x - PLAYER_W / 2));
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = true;
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = true;
    if (e.key === "Escape" && (state === "playing" || state === "paused")) togglePause();
    if (e.key === "Enter" && state === "menu") startGame();
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key.toLowerCase() === "a") keys.left = false;
    if (e.key === "ArrowRight" || e.key.toLowerCase() === "d") keys.right = false;
  });
  window.addEventListener("blur", () => { keys.left = keys.right = false; if (state === "playing") togglePause(); });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { keys.left = keys.right = false; if (state === "playing") togglePause(); }
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (state !== "playing") return;
    pointerDown = true; canvas.setPointerCapture?.(e.pointerId); setTargetFromPointer(e);
  });
  canvas.addEventListener("pointermove", (e) => { if (pointerDown && state === "playing") setTargetFromPointer(e); });
  canvas.addEventListener("pointerup", () => { pointerDown = false; });
  canvas.addEventListener("pointercancel", () => { pointerDown = false; });

  mainBtn.addEventListener("click", () => {
    if (state === "paused") togglePause();
    else startGame();
  });
  pauseBtn.addEventListener("click", togglePause);
  restartBtn.addEventListener("click", startGame);
  muteBtn.addEventListener("click", () => { muted = !muted; saveData(); updateHUD(); if (!muted) sound(620, .08); });
  resetDataBtn.addEventListener("click", () => {
    const confirmed = window.confirm("Reset your saved best score and sound setting?");
    if (!confirmed) return;
    best = 0; muted = false; saveData(); updateHUD();
  });

  loadData();
  for (let i = 0; i < 85; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, r: .5 + Math.random() * 1.5, a: .15 + Math.random() * .5, phase: Math.random() * 6 });
  updateHUD();
  showOverlay("✦", "READY, TREASURE HUNTER?", "Let's collect<br>some gold.", "Catch coins and avoid bombs. You have three lives.", "Start game");
  requestAnimationFrame((t) => { lastTime = t; frame(t); });
})();