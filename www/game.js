(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const hudEl = document.getElementById("hud");
  const scoreEl = document.getElementById("score");
  const speedEl = document.getElementById("speed");
  const highScoreEl = document.getElementById("high-score");

  const touchControlsEl = document.getElementById("touch-controls");
  const startScreenEl = document.getElementById("start-screen");
  const gameOverScreenEl = document.getElementById("game-over-screen");
  const finalScoreEl = document.getElementById("final-score");
  const newRecordEl = document.getElementById("new-record");

  const btnStart = document.getElementById("btn-start");
  const btnRestart = document.getElementById("btn-restart");

  const BEST_KEY = "moto_racer_arcade_best_v1";
  const LOGICAL_W = 1280;
  const LOGICAL_H = 720;

  const input = { left: false, right: false, gas: false, brake: false };

  class SoundFX {
    constructor() {
      this.ctx = null;
      this.engineTimer = 0;
    }
    init() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }
    tone(freq, endFreq, dur, type = "sawtooth", vol = 0.04) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(35, endFreq), now + dur);
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }
    updateEngine(dt, speed) {
      if (!this.ctx || !state.running) return;
      this.engineTimer -= dt;
      if (this.engineTimer <= 0) {
        this.engineTimer = 0.14;
        const base = 75 + speed * 0.45;
        this.tone(base, base * 1.12, 0.1, "sawtooth", 0.025);
      }
    }
    pass() { this.tone(540, 820, 0.12, "triangle", 0.06); }
    crash() { this.tone(210, 50, 0.35, "square", 0.1); }
  }

  const sfx = new SoundFX();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener("resize", resize);
  resize();

  if ("ontouchstart" in window || navigator.maxTouchPoints > 0) {
    touchControlsEl.classList.remove("hidden");
  }

  function bindHold(id, key) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = (e) => {
      e.preventDefault();
      sfx.init();
      input[key] = true;
      el.classList.add("active");
    };
    const off = (e) => {
      e.preventDefault();
      input[key] = false;
      el.classList.remove("active");
    };
    el.addEventListener("touchstart", on, { passive: false });
    el.addEventListener("touchend", off, { passive: false });
    el.addEventListener("touchcancel", off, { passive: false });
    el.addEventListener("mousedown", on);
    window.addEventListener("mouseup", () => {
      input[key] = false;
      el.classList.remove("active");
    });
  }

  bindHold("btn-left", "left");
  bindHold("btn-right", "right");
  bindHold("btn-gas", "gas");
  bindHold("btn-brake", "brake");

  window.addEventListener("keydown", (e) => {
    sfx.init();
    if (e.code === "ArrowLeft" || e.code === "KeyA") input.left = true;
    if (e.code === "ArrowRight" || e.code === "KeyD") input.right = true;
    if (e.code === "ArrowUp" || e.code === "KeyW") input.gas = true;
    if (e.code === "ArrowDown" || e.code === "KeyS") input.brake = true;
  });

  window.addEventListener("keyup", (e) => {
    if (e.code === "ArrowLeft" || e.code === "KeyA") input.left = false;
    if (e.code === "ArrowRight" || e.code === "KeyD") input.right = false;
    if (e.code === "ArrowUp" || e.code === "KeyW") input.gas = false;
    if (e.code === "ArrowDown" || e.code === "KeyS") input.brake = false;
  });

  const state = {
    running: false,
    score: 0,
    best: Number(localStorage.getItem(BEST_KEY) || 0),
    speed: 0,
    roadOffset: 0,
    playerX: 0,
    traffic: [],
    spawnTimer: 0.5,
    lastTime: performance.now()
  };

  highScoreEl.textContent = `رکورد: ${state.best}`;

  function startGame() {
    sfx.init();
    state.running = true;
    state.score = 0;
    state.speed = 0;
    state.playerX = 0;
    state.traffic = [];
    state.spawnTimer = 0.5;
    startScreenEl.classList.add("hidden");
    gameOverScreenEl.classList.add("hidden");
    newRecordEl.classList.add("hidden");
    hudEl.classList.remove("hidden");
  }

  function endGame() {
    state.running = false;
    sfx.crash();
    const finalScore = Math.floor(state.score);
    let isNewRecord = false;
    if (finalScore > state.best) {
      state.best = finalScore;
      localStorage.setItem(BEST_KEY, String(state.best));
      isNewRecord = true;
    }
    highScoreEl.textContent = `رکورد: ${state.best}`;
    finalScoreEl.textContent = `امتیاز: ${finalScore}`;
    newRecordEl.classList.toggle("hidden", !isNewRecord);
    hudEl.classList.add("hidden");
    gameOverScreenEl.classList.remove("hidden");
  }

  btnStart.addEventListener("click", startGame);
  btnRestart.addEventListener("click", startGame);

  function update(dt) {
    if (!state.running) return;

    const targetSpeed = input.brake ? 75 : input.gas ? 350 : 170;
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 3.2);
    sfx.updateEngine(dt, state.speed);

    const steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    state.playerX += steer * dt * (1.25 + state.speed / 420);
    state.playerX = Math.max(-1.12, Math.min(1.12, state.playerX));

    if (Math.abs(state.playerX) > 0.94) {
      state.speed *= Math.pow(0.95, dt * 60);
    }

    state.roadOffset += state.speed * dt * 0.04;
    state.score += state.speed * dt * 0.25;

    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = 0.72 + Math.random() * 0.7;
      const lanes = [-0.62, -0.2, 0.2, 0.62];
      state.traffic.push({
        x: lanes[(Math.random() * lanes.length) | 0],
        z: 1.0,
        relSpeed: 0.32 + Math.random() * 0.32,
        color: Math.random() < 0.5 ? "#ef4444" : "#38bdf8",
        passed: false
      });
    }

    for (let i = state.traffic.length - 1; i >= 0; i--) {
      const m = state.traffic[i];
      const dz = ((state.speed / 280) - m.relSpeed) * dt * 0.65;
      m.z -= dz;

      if (!m.passed && m.z < 0.14) {
        m.passed = true;
        state.score += 150;
        sfx.pass();
      }

      if (m.z < 0.17 && m.z > 0.04 && Math.abs(m.x - state.playerX) < 0.2) {
        endGame();
        return;
      }

      if (m.z <= -0.05) {
        state.traffic.splice(i, 1);
      }
    }

    scoreEl.textContent = `امتیاز: ${Math.floor(state.score)}`;
    speedEl.textContent = `${Math.floor(state.speed * 0.85)} km/h`;
  }

  function draw() {
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    ctx.fillStyle = "#0b1020";
    ctx.fillRect(0, 0, viewW, viewH);

    // دوربین بدون زوم اضافه در حالت افقی و عمودی
    const scale = Math.min(viewW / LOGICAL_W, viewH / LOGICAL_H);
    const offsetX = (viewW - LOGICAL_W * scale) / 2;
    const offsetY = (viewH - LOGICAL_H * scale) / 2;

    ctx.save();
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    const horizon = LOGICAL_H * 0.36;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#0f172a");
    sky.addColorStop(1, "#38bdf8");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, LOGICAL_W, horizon);

    ctx.fillStyle = "#15803d";
    ctx.fillRect(0, horizon, LOGICAL_W, LOGICAL_H - horizon);

    const strips = 36;
    for (let i = strips; i >= 0; i--) {
      const t1 = i / strips;
      const t2 = (i + 1) / strips;
      const y1 = horizon + (LOGICAL_H - horizon) * Math.pow(t1, 1.5);
      const y2 = horizon + (LOGICAL_H - horizon) * Math.pow(t2, 1.5);

      const roadW1 = LOGICAL_W * (0.14 + t1 * 0.86);
      const roadW2 = LOGICAL_W * (0.14 + t2 * 0.86);
      const x1 = (LOGICAL_W - roadW1) / 2;
      const x2 = (LOGICAL_W - roadW2) / 2;

      const stripe = ((i + Math.floor(state.roadOffset * 6)) % 2) === 0;
      ctx.fillStyle = stripe ? "#334155" : "#273244";
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x1 + roadW1, y1);
      ctx.lineTo(x2 + roadW2, y2);
      ctx.lineTo(x2, y2);
      ctx.closePath();
      ctx.fill();
    }

    const sorted = [...state.traffic].sort((a, b) => b.z - a.z);
    for (const m of sorted) {
      const p = Math.max(0.05, Math.min(1, 1 - m.z));
      const roadW = LOGICAL_W * (0.14 + p * 0.86);
      const mx = LOGICAL_W / 2 + m.x * (roadW * 0.42);
      const my = horizon + (LOGICAL_H - horizon) * Math.pow(p, 1.5);
      const size = 14 + p * 54;

      ctx.fillStyle = m.color;
      ctx.fillRect(mx - size * 0.35, my - size, size * 0.7, size);
      ctx.fillStyle = "#facc15";
      ctx.fillRect(mx - size * 0.2, my - size * 1.25, size * 0.4, size * 0.28);
    }

    const px = LOGICAL_W / 2 + state.playerX * (LOGICAL_W * 0.36);
    const py = LOGICAL_H - 95;
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(px - 22, py - 58, 44, 58);
    ctx.fillStyle = "#111827";
    ctx.fillRect(px - 14, py - 78, 28, 22);

    ctx.restore();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - state.lastTime) / 1000);
    state.lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();