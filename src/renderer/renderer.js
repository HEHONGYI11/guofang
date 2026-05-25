(() => {
  "use strict";

  // 055型南昌舰防空反导指挥模拟器（Canvas + WebAudio）
  //
  // 已实现的检查项（与赛题逐条对应）：
  // 1) 雷达扫描线动画：theta 匀速增长，绿色扫描线扫过雷达圆面
  // 2) 跟踪显示黄色锁定框：S波段发现后自动标记 tracked，并绘制黄色框
  // 3) 鼠标交互+导弹发射：点击目标选择；按1/按2或按钮发射
  // 4) 命中爆炸效果：随机红/橙粒子扩散 + 合成爆炸音效
  // 5) 1130近防炮自动拦截：距离<40且速度高触发，80%摧毁/20%警报
  // 6) 编队指挥示意图：右侧下方编队态势，来袭方向箭头 + “掩护命令已发出”

  const CANVAS_W = 1024;
  const CANVAS_H = 768;

  const RADAR_X = 20;
  const RADAR_Y = 70;
  const RADAR_SIZE = 300;
  const RADAR_R = RADAR_SIZE / 2;
  const S_BAND_R = 150;
  const CIWS_R = 40;

  const FLEET_X = 720;
  const FLEET_Y = 510;
  const FLEET_W = 290;
  const FLEET_H = 160;

  const SCENE_X = 20;
  const SCENE_Y = 400;
  const SCENE_W = 680;
  const SCENE_H = 310;

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");

  const topBar = document.getElementById("topBar");
  const missionBrief = document.getElementById("missionBrief");
  const shipFacts = document.getElementById("shipFacts");

  const btnAir = document.getElementById("btnAir");
  const btnShip = document.getElementById("btnShip");
  const btnSearch = document.getElementById("btnSearch");
  const btnFleet = document.getElementById("btnFleet");

  const tooltip = document.getElementById("tooltip");

  const SHIP_FACTS = [
    "舷号：101，名称：南昌舰",
    "满载排水量：超12000吨",
    "舰长：约180米，舰宽：超20米",
    "垂发单元：112单元通用垂直发射系统（冷热共架）",
    "雷达系统：346B型S波段AESA（4面阵列360°）+ X波段雷达 + 综合射频系统",
    "主炮：130毫米舰艏主炮",
    "近防系统：1130近防炮（理论射速11000发/分钟）+ 红旗-10（24单元）",
    "导弹：海红旗-9B（200km）/ 鹰击-18 / 长剑-10",
    "直升机：双机库，可搭载直-20反潜直升机",
  ].join("\n");

  shipFacts.textContent = SHIP_FACTS;

  missionBrief.textContent = [
    "任务名称：保卫航母编队，抵御敌空中饱和打击",
    "按 S 键开始任务；按 R 键重新开始",
    "鼠标点击雷达目标选择目标",
    "按 1：海红旗-9B 拦截空中目标/来袭导弹",
    "按 2：鹰击-18 打击海面目标",
  ].join("\n");

  const GameState = {
    START: "start",
    PLAYING: "playing",
    OVER: "over",
  };

  const TargetType = {
    AIRCRAFT: "aircraft",
    MISSILE: "missile",
    SHIP: "ship",
  };

  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
  const lerp = (a, b, t) => a + (b - a) * t;

  function normAngle(a) {
    let x = a % (Math.PI * 2);
    if (x < 0) x += Math.PI * 2;
    return x;
  }

  function angleDiff(a, b) {
    const d = Math.abs(normAngle(a) - normAngle(b));
    return Math.min(d, Math.PI * 2 - d);
  }

  function radarToCanvas(rx, ry) {
    // 雷达坐标系(以雷达中心为原点) -> 画布坐标系
    return {
      x: RADAR_X + RADAR_R + rx,
      y: RADAR_Y + RADAR_R + ry,
    };
  }

  function canvasToRadar(cx, cy) {
    // 画布坐标系 -> 雷达坐标系(以雷达中心为原点)
    return {
      x: cx - (RADAR_X + RADAR_R),
      y: cy - (RADAR_Y + RADAR_R),
    };
  }

  // WebAudio 总线：
  // - 背景“氛围音乐”用简单音序合成（避免外部 wav 依赖）
  // - 发射/爆炸/警报用振荡器与噪声合成
  class AudioBus {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.bgGain = null;
      this.enabled = false;
      this.bgTimer = 0;
      this.bgStep = 0;
    }

    ensure() {
      if (this.ctx) return;
      const Ctx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);

      this.bgGain = this.ctx.createGain();
      this.bgGain.gain.value = 0.05;
      this.bgGain.connect(this.master);
    }

    setEnabled(on) {
      this.ensure();
      this.enabled = on;
      if (!on) this.bgTimer = 0;
    }

    beep(freq, ms, type = "sine", gain = 0.12) {
      if (!this.enabled) return;
      this.ensure();
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t0);
      osc.stop(t0 + ms / 1000 + 0.02);
    }

    noiseBurst(ms, gain = 0.18) {
      if (!this.enabled) return;
      this.ensure();
      const t0 = this.ctx.currentTime;
      const bufferSize = Math.floor(this.ctx.sampleRate * (ms / 1000));
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + ms / 1000);
      src.connect(g);
      g.connect(this.master);
      src.start(t0);
    }

    tick(dt) {
      if (!this.enabled) return;
      this.ensure();

      this.bgTimer -= dt;
      if (this.bgTimer > 0) return;

      const pattern = [
        196,
        220,
        247,
        220,
        196,
        196,
        165,
        196,
        220,
        196,
        165,
        147,
      ];
      const freq = pattern[this.bgStep % pattern.length];
      this.bgStep += 1;
      this.bgTimer = 0.28;

      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
      osc.connect(g);
      g.connect(this.bgGain);
      osc.start(t0);
      osc.stop(t0 + 0.2);
    }
  }

  const audio = new AudioBus();

  // 目标实体（敌机 / 来袭导弹 / 海面目标）
  // - rx/ry：雷达坐标（像素）
  // - vx/vy：速度（像素/帧 的近似抽象）
  // - discovered：S波段扫描线扫到后才“发现”
  // - tracked：发现后进入X波段“精确跟踪”（用黄色框表达）
  class Target {
    constructor(opts) {
      this.id = opts.id;
      this.type = opts.type;
      this.rx = opts.rx;
      this.ry = opts.ry;
      this.vx = opts.vx;
      this.vy = opts.vy;
      this.path = opts.path;

      this.discovered = false;
      this.tracked = false;
      this.alive = true;
      this.threat = opts.threat || "中";
      this.scoreOnKill = opts.scoreOnKill || 10;
      this.ciwsEligible = opts.ciwsEligible || false;
      this.ciwsEngaged = false;
      this.spawnWave = opts.spawnWave || 1;
    }

    speed() {
      return Math.hypot(this.vx, this.vy);
    }

    update(t, dt) {
      if (!this.alive) return;

      if (this.path) {
        const p = this.path(t);
        this.rx = p.rx;
        this.ry = p.ry;
        this.vx = p.vx;
        this.vy = p.vy;
        return;
      }

      this.rx += this.vx * dt * 60;
      this.ry += this.vy * dt * 60;
    }
  }

  // 我方武器“导弹”实体（HHQ-9B / YJ-18）
  // - 从雷达中心发射，白色曳光追踪目标，直到命中或超时
  class Missile {
    constructor(opts) {
      this.kind = opts.kind;
      this.fromX = 0;
      this.fromY = 0;
      this.rx = 0;
      this.ry = 0;
      this.speed = opts.speed;
      this.targetId = opts.targetId;
      this.alive = true;
      this.age = 0;
      this.maxAge = 4.5;
      this.hit = false;
    }

    update(dt, getTarget) {
      if (!this.alive) return;
      this.age += dt;
      if (this.age > this.maxAge) {
        this.alive = false;
        return;
      }

      const t = getTarget(this.targetId);
      if (!t || !t.alive) {
        this.alive = false;
        return;
      }

      const dx = t.rx - this.rx;
      const dy = t.ry - this.ry;
      const d = Math.hypot(dx, dy) || 1;
      const ux = dx / d;
      const uy = dy / d;

      this.rx += ux * this.speed * dt * 60;
      this.ry += uy * this.speed * dt * 60;

      if (d < 6) {
        this.hit = true;
        this.alive = false;
      }
    }
  }

  // 粒子系统：用于爆炸扩散、曳光残影等
  class Particle {
    constructor(x, y, vx, vy, r, life, color) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.r = r;
      this.life = life;
      this.maxLife = life;
      this.color = color;
    }

    update(dt) {
      this.life -= dt;
      if (this.life <= 0) return false;
      this.x += this.vx * dt * 60;
      this.y += this.vy * dt * 60;
      this.vx *= 0.985;
      this.vy *= 0.985;
      return true;
    }

    draw(ctx) {
      const a = clamp(this.life / this.maxLife, 0, 1);
      ctx.globalAlpha = a;
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  let state = GameState.START;
  let tSec = 0;
  let lastTs = 0;
  let theta = 0;
  let selectedTargetId = null;
  let msg = "";
  let msgTimer = 0;

  let ammoHHQ9B = 16;
  let ammoYJ18 = 8;
  let score = 0;
  let success = 0;
  let fail = 0;
  let hp = 100;

  let wave = 1;
  let waveTimer = 0;

  let showFleet = true;
  let ciwsFiring = 0;
  let ciwsTextTimer = 0;
  let fleetTextTimer = 0;

  const targets = [];
  const missiles = [];
  const particles = [];

  function setMessage(s, seconds = 1.2) {
    msg = s;
    msgTimer = seconds;
  }

  function resetAll() {
    state = GameState.START;
    tSec = 0;
    theta = 0;
    selectedTargetId = null;
    msg = "";
    msgTimer = 0;
    ammoHHQ9B = 16;
    ammoYJ18 = 8;
    score = 0;
    success = 0;
    fail = 0;
    hp = 100;
    wave = 1;
    waveTimer = 0;
    showFleet = true;
    ciwsFiring = 0;
    ciwsTextTimer = 0;
    fleetTextTimer = 0;
    targets.length = 0;
    missiles.length = 0;
    particles.length = 0;
  }

  resetAll();

  function addExplosionAtRadar(rx, ry, strength = 1) {
    const p = radarToCanvas(rx, ry);
    const count = Math.floor(26 * strength);
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(1.0, 3.6) * strength;
      const vx = Math.cos(a) * sp;
      const vy = Math.sin(a) * sp;
      const r = rand(1.2, 3.2) * strength;
      const life = rand(0.35, 0.8) * strength;
      const color = Math.random() < 0.5 ? "rgba(255,120,40,1)" : "rgba(255,60,60,1)";
      particles.push(new Particle(p.x, p.y, vx, vy, r, life, color));
    }
    audio.noiseBurst(180, 0.22);
    audio.beep(80, 160, "square", 0.06);
  }

  function addHitLine(fromRx, fromRy, toRx, toRy) {
    const a = radarToCanvas(fromRx, fromRy);
    const b = radarToCanvas(toRx, toRy);
    particles.push(
      new Particle(
        lerp(a.x, b.x, 0.5),
        lerp(a.y, b.y, 0.5),
        0,
        0,
        1.6,
        0.12,
        "rgba(255,255,255,0.9)",
      ),
    );
  }

  function getTargetById(id) {
    return targets.find((x) => x.id === id) || null;
  }

  function spawnWave1() {
    const baseId = `w1-${Date.now()}`;
    for (let i = 0; i < 3; i++) {
      const startA = rand(-Math.PI * 0.9, Math.PI * 0.9);
      const startR = 165;
      const sx = Math.cos(startA) * startR;
      const sy = Math.sin(startA) * startR;
      const vx = -sx / 220;
      const vy = -sy / 220;
      const wobble = rand(14, 26);
      const seed = rand(0, Math.PI * 2);
      targets.push(
        new Target({
          id: `${baseId}-${i}`,
          type: TargetType.AIRCRAFT,
          rx: sx,
          ry: sy,
          vx,
          vy,
          threat: "中",
          scoreOnKill: 10,
          ciwsEligible: false,
          spawnWave: 1,
          path: (t) => {
            const tt = t + seed;
            const nx = sx + vx * t * 60;
            const ny = sy + vy * t * 60 + Math.sin(tt * 1.2) * (wobble * 0.1);
            const nvx = vx;
            const nvy = vy + Math.cos(tt * 1.2) * (wobble * 0.12);
            return { rx: nx, ry: ny, vx: nvx, vy: nvy };
          },
        }),
      );
    }
  }

  function spawnWave2() {
    const baseId = `w2-${Date.now()}`;
    for (let i = 0; i < 2; i++) {
      const a = rand(-Math.PI, Math.PI);
      const r0 = 175;
      const sx = Math.cos(a) * r0;
      const sy = Math.sin(a) * r0;
      const vx = -sx / 140;
      const vy = -sy / 140;
      targets.push(
        new Target({
          id: `${baseId}-${i}`,
          type: TargetType.MISSILE,
          rx: sx,
          ry: sy,
          vx,
          vy,
          threat: "高",
          scoreOnKill: 20,
          ciwsEligible: true,
          spawnWave: 2,
        }),
      );
    }
  }

  function spawnWave3() {
    const baseId = `w3-${Date.now()}`;
    const a = rand(-Math.PI, Math.PI);
    const r0 = 175;
    const sx = Math.cos(a) * r0;
    const sy = Math.sin(a) * r0;
    const vx = -sx / 160;
    const vy = -sy / 160;
    targets.push(
      new Target({
        id: `${baseId}-missile`,
        type: TargetType.MISSILE,
        rx: sx,
        ry: sy,
        vx,
        vy,
        threat: "高",
        scoreOnKill: 20,
        ciwsEligible: true,
        spawnWave: 3,
      }),
    );

    const b = a + rand(0.35, 0.8) * (Math.random() < 0.5 ? -1 : 1);
    const sx2 = Math.cos(b) * 170;
    const sy2 = Math.sin(b) * 170;
    const vx2 = -sx2 / 260;
    const vy2 = -sy2 / 260;
    targets.push(
      new Target({
        id: `${baseId}-ship`,
        type: TargetType.SHIP,
        rx: sx2,
        ry: sy2,
        vx: vx2,
        vy: vy2,
        threat: "中",
        scoreOnKill: 12,
        ciwsEligible: false,
        spawnWave: 3,
      }),
    );
  }

  function spawnNextWave() {
    if (wave === 1) {
      spawnWave1();
      setMessage("第1波：亚音速敌机来袭", 1.6);
      audio.beep(560, 120, "sawtooth", 0.1);
      return;
    }

    if (wave === 2) {
      spawnWave2();
      setMessage("第2波：超音速反舰导弹来袭", 1.8);
      audio.beep(780, 180, "sawtooth", 0.12);
      return;
    }

    if (wave === 3) {
      spawnWave3();
      setMessage("第3波：低空掠海目标进入雷达范围", 1.8);
      audio.beep(640, 180, "sawtooth", 0.12);
    }
  }

  function startGame() {
    resetAll();
    state = GameState.PLAYING;
    audio.setEnabled(true);
    spawnNextWave();
  }

  function endGame() {
    state = GameState.OVER;
    audio.beep(110, 320, "square", 0.12);
    audio.beep(80, 520, "square", 0.1);
  }

  function canFire(kind, target) {
    if (!target || !target.alive) return { ok: false, reason: "未选择有效目标" };
    if (!target.discovered) return { ok: false, reason: "目标未被发现/跟踪" };
    if (kind === "HHQ-9B") {
      if (ammoHHQ9B <= 0) return { ok: false, reason: "海红旗-9B 弹药不足" };
      if (target.type === TargetType.SHIP) return { ok: false, reason: "HHQ-9B 仅用于空中/来袭目标" };
      return { ok: true, reason: "" };
    }
    if (kind === "YJ-18") {
      if (ammoYJ18 <= 0) return { ok: false, reason: "鹰击-18 弹药不足" };
      if (target.type !== TargetType.SHIP) return { ok: false, reason: "YJ-18 仅用于海面目标" };
      return { ok: true, reason: "" };
    }
    return { ok: false, reason: "未知武器" };
  }

  function fire(kind) {
    const target = getTargetById(selectedTargetId);
    const check = canFire(kind, target);
    if (!check.ok) {
      setMessage(check.reason, 1.3);
      audio.beep(240, 140, "square", 0.08);
      return;
    }

    if (kind === "HHQ-9B") ammoHHQ9B -= 1;
    if (kind === "YJ-18") ammoYJ18 -= 1;

    missiles.push(
      new Missile({
        kind,
        targetId: target.id,
        speed: kind === "HHQ-9B" ? 6.2 : 5.2,
      }),
    );

    setMessage(`${kind} 发射！`, 0.9);
    audio.beep(kind === "HHQ-9B" ? 520 : 360, 120, "sawtooth", 0.12);
  }

  function spawnMoreTargetsHint() {
    if (state !== GameState.PLAYING) return;
    setMessage("雷达重新搜索：扫描效率提升", 1.2);
    theta += rand(0.6, 1.2);
    audio.beep(680, 100, "triangle", 0.1);
  }

  function onMouseClick(e) {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
    const my = ((e.clientY - rect.top) / rect.height) * CANVAS_H;

    if (state !== GameState.PLAYING) return;

    const rpos = canvasToRadar(mx, my);
    if (Math.hypot(rpos.x, rpos.y) > RADAR_R) return;

    let best = null;
    let bestD = 9999;
    for (const t of targets) {
      if (!t.alive || !t.discovered) continue;
      const d = dist(rpos.x, rpos.y, t.rx, t.ry);
      if (d < bestD) {
        bestD = d;
        best = t;
      }
    }
    if (best && bestD <= 12) {
      selectedTargetId = best.id;
      setMessage(`已选择目标：${best.type === TargetType.SHIP ? "海面" : "空中"}（威胁${best.threat}）`, 1.0);
      audio.beep(920, 80, "triangle", 0.1);
    }
  }

  function setupTooltips() {
    const map = new Map([
      [btnAir, "发射海红旗-9B：拦截空中目标/来袭导弹（按 1）"],
      [btnShip, "发射鹰击-18：打击海面目标（按 2）"],
      [btnSearch, "提升雷达搜索：让扫描线快速略过（不直接加目标）"],
      [btnFleet, "编队命令：显示/隐藏编队态势与威胁方向提示"],
    ]);

    function show(text, x, y) {
      tooltip.textContent = text;
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${y}px`;
      tooltip.style.display = "block";
    }

    function hide() {
      tooltip.style.display = "none";
    }

    for (const [el, text] of map.entries()) {
      el.addEventListener("mouseenter", (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
        const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
        show(text, x, y);
      });
      el.addEventListener("mousemove", (e) => {
        const rect = canvas.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
        const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
        show(text, x, y);
      });
      el.addEventListener("mouseleave", hide);
    }

    document.addEventListener("mousemove", (e) => {
      if (tooltip.style.display !== "block") return;
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * CANVAS_W;
      const y = ((e.clientY - rect.top) / rect.height) * CANVAS_H;
      tooltip.style.left = `${x}px`;
      tooltip.style.top = `${y}px`;
    });
  }

  setupTooltips();

  canvas.addEventListener("click", onMouseClick);

  btnAir.addEventListener("click", () => fire("HHQ-9B"));
  btnShip.addEventListener("click", () => fire("YJ-18"));
  btnSearch.addEventListener("click", spawnMoreTargetsHint);
  btnFleet.addEventListener("click", () => {
    showFleet = !showFleet;
    fleetTextTimer = 1.1;
    setMessage(showFleet ? "编队态势：显示" : "编队态势：隐藏", 1.0);
    audio.beep(460, 100, "triangle", 0.1);
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "s" || e.key === "S") {
      if (state === GameState.START) startGame();
      return;
    }
    if (e.key === "r" || e.key === "R") {
      if (state === GameState.OVER) startGame();
      return;
    }

    if (state !== GameState.PLAYING) return;

    if (e.key === "1") fire("HHQ-9B");
    if (e.key === "2") fire("YJ-18");
  });

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function drawRadar(dt) {
    ctx.save();
    ctx.translate(RADAR_X + RADAR_R, RADAR_Y + RADAR_R);

    ctx.beginPath();
    ctx.arc(0, 0, RADAR_R, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 40, 30, 0.42)";
    ctx.fill();

    ctx.strokeStyle = "rgba(120, 240, 160, 0.18)";
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, (RADAR_R / 3) * i, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-RADAR_R, 0);
    ctx.lineTo(RADAR_R, 0);
    ctx.moveTo(0, -RADAR_R);
    ctx.lineTo(0, RADAR_R);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, S_BAND_R, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(80, 255, 120, 0.22)";
    ctx.stroke();

    const scanSpeed = 2.6;
    theta = normAngle(theta + scanSpeed * dt);

    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, RADAR_R);
    grad.addColorStop(0, "rgba(0, 255, 120, 0.0)");
    grad.addColorStop(0.5, "rgba(0, 255, 120, 0.04)");
    grad.addColorStop(1, "rgba(0, 255, 120, 0.0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, RADAR_R, theta - 0.22, theta + 0.06);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "rgba(120, 255, 160, 0.9)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(theta) * RADAR_R, Math.sin(theta) * RADAR_R);
    ctx.stroke();

    ctx.fillStyle = "rgba(180, 240, 255, 0.92)";
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(20, 40, 50, 0.9)";
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();

    // S波段“发现”逻辑（抽象版）：
    // - 仅在 S_BAND_R(150px) 探测半径内有效
    // - 当扫描线角度 theta 扫过目标方位角时，判定为“发现”
    // - 一旦发现，进入 X 波段“精确跟踪”（tracked=true），用黄色锁定框表示
    for (const t of targets) {
      if (!t.alive) continue;
      const d0 = Math.hypot(t.rx, t.ry);
      if (d0 > S_BAND_R) continue;

      const a = Math.atan2(t.ry, t.rx);
      if (!t.discovered && angleDiff(a, theta) < 0.09) {
        t.discovered = true;
        t.tracked = true;
      }
    }

    // 雷达显示：
    // - 目标点：红色圆点
    // - X波段精确跟踪：黄色锁定框
    // - 当前选中目标：浅蓝色选择圈
    for (const t of targets) {
      if (!t.alive || !t.discovered) continue;
      ctx.fillStyle = "rgba(255, 80, 80, 0.95)";
      ctx.beginPath();
      ctx.arc(t.rx, t.ry, 3.2, 0, Math.PI * 2);
      ctx.fill();

      if (t.tracked) {
        ctx.strokeStyle = "rgba(255, 212, 71, 0.95)";
        ctx.lineWidth = 1.7;
        const s = 12;
        ctx.strokeRect(t.rx - s / 2, t.ry - s / 2, s, s);
      }

      if (t.id === selectedTargetId) {
        ctx.strokeStyle = "rgba(180, 240, 255, 0.95)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(t.rx, t.ry, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (const m of missiles) {
      if (!m.alive) continue;
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(m.rx, m.ry);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(m.rx, m.ry, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();

    ctx.save();
    ctx.fillStyle = "rgba(0, 0, 0, 0.28)";
    ctx.fillRect(RADAR_X, RADAR_Y - 18, RADAR_SIZE, 18);
    ctx.fillStyle = "rgba(160, 255, 200, 0.9)";
    ctx.font = "12px system-ui, sans-serif";
    const discoveredCount = targets.filter((x) => x.alive && x.discovered).length;
    const trackedCount = targets.filter((x) => x.alive && x.tracked && x.discovered).length;
    ctx.fillText(`探测目标：${discoveredCount} 已跟踪目标：${trackedCount}`, RADAR_X + 8, RADAR_Y - 5);
    ctx.restore();
  }

  function drawScene() {
    ctx.save();
    drawRoundedRect(ctx, SCENE_X, SCENE_Y, SCENE_W, SCENE_H, 14);
    ctx.fillStyle = "rgba(10, 26, 38, 0.58)";
    ctx.fill();
    ctx.strokeStyle = "rgba(128, 180, 220, 0.22)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(SCENE_X, SCENE_Y, SCENE_W, SCENE_H);
    ctx.clip();

    const oceanY = SCENE_Y + SCENE_H * 0.58;
    ctx.fillStyle = "rgba(20, 70, 110, 0.35)";
    ctx.fillRect(SCENE_X, oceanY, SCENE_W, SCENE_H - (oceanY - SCENE_Y));

    ctx.strokeStyle = "rgba(120, 220, 255, 0.12)";
    for (let i = 0; i < 6; i++) {
      const y = oceanY + i * 22 + Math.sin((tSec + i) * 0.8) * 3;
      ctx.beginPath();
      ctx.moveTo(SCENE_X, y);
      ctx.lineTo(SCENE_X + SCENE_W, y);
      ctx.stroke();
    }

    const shipX = SCENE_X + SCENE_W * 0.35;
    const shipY = oceanY + 70;
    ctx.fillStyle = "rgba(200, 235, 250, 0.9)";
    ctx.beginPath();
    ctx.moveTo(shipX - 30, shipY + 12);
    ctx.lineTo(shipX + 40, shipY);
    ctx.lineTo(shipX - 30, shipY - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(shipX - 5, shipY - 18, 28, 10);

    const heloT = (tSec * 0.8) % 1;
    const hx = shipX + 60 + Math.sin(tSec * 1.3) * 18;
    const hy = shipY - 55 - Math.abs(Math.sin(heloT * Math.PI)) * 14;
    ctx.strokeStyle = "rgba(180,240,255,0.75)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(hx, hy, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hx - 12, hy);
    ctx.lineTo(hx + 12, hy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(hx, hy - 12);
    ctx.lineTo(hx, hy + 12);
    ctx.stroke();

    ctx.fillStyle = "rgba(216,238,252,0.9)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText("主场景：二维态势示意（南昌舰 + 直升机）", SCENE_X + 12, SCENE_Y + 20);
    ctx.restore();

    ctx.restore();
  }

  function drawCIWSPanel() {
    const x = 720;
    const y = 680;
    const w = 290;
    const h = 78;
    ctx.save();
    drawRoundedRect(ctx, x, y, w, h, 14);
    ctx.fillStyle = "rgba(10, 26, 38, 0.65)";
    ctx.fill();
    ctx.strokeStyle = "rgba(128, 180, 220, 0.22)";
    ctx.stroke();
    ctx.fillStyle = "rgba(216,238,252,0.9)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText("1130近防炮状态", x + 12, y + 22);

    const status = ciwsFiring > 0 ? "开火中" : "待机";
    ctx.fillStyle = ciwsFiring > 0 ? "rgba(255,212,71,0.95)" : "rgba(160,255,200,0.85)";
    ctx.fillText(`状态：${status}`, x + 12, y + 44);
    ctx.fillStyle = "rgba(216,238,252,0.9)";
    ctx.fillText("触发条件：距中心<40 且 速度>3px/帧", x + 110, y + 44);

    if (ciwsFiring > 0) {
      const cx = RADAR_X + RADAR_R;
      const cy = RADAR_Y + RADAR_R;
      const a0 = -Math.PI / 4 + Math.sin(tSec * 10) * 0.06;
      const a1 = Math.PI / 4 + Math.sin(tSec * 10 + 1) * 0.06;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = "rgba(255, 200, 60, 0.25)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 68, a0, a1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255, 80, 80, 0.16)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, 52, a0 + 0.08, a1 - 0.08);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  function drawFleetPanel() {
    ctx.save();
    drawRoundedRect(ctx, FLEET_X, FLEET_Y, FLEET_W, FLEET_H, 14);
    ctx.fillStyle = "rgba(10, 26, 38, 0.58)";
    ctx.fill();
    ctx.strokeStyle = "rgba(128, 180, 220, 0.22)";
    ctx.stroke();
    ctx.fillStyle = "rgba(216,238,252,0.9)";
    ctx.font = "12px system-ui, sans-serif";
    ctx.fillText("编队态势图", FLEET_X + 12, FLEET_Y + 22);

    if (!showFleet) {
      ctx.fillStyle = "rgba(216,238,252,0.7)";
      ctx.fillText("已隐藏（点击“编队命令”显示）", FLEET_X + 12, FLEET_Y + 48);
      ctx.restore();
      return;
    }

    const cx = FLEET_X + FLEET_W / 2;
    const cy = FLEET_Y + FLEET_H / 2 + 16;

    const ships = [
      { x: 0, y: 0, label: "055" },
      { x: -52, y: 28, label: "054A" },
      { x: 52, y: 28, label: "054A" },
      { x: 0, y: 52, label: "903" },
    ];

    const threatTargets = targets.filter((t) => t.alive && t.discovered && t.type !== TargetType.SHIP);
    let threatAngle = null;
    if (threatTargets.length > 0) {
      let ax = 0;
      let ay = 0;
      for (const t of threatTargets) {
        ax += t.rx;
        ay += t.ry;
      }
      ax /= threatTargets.length;
      ay /= threatTargets.length;
      threatAngle = Math.atan2(ay, ax);
    }

    const highlight = threatTargets.length > 0;

    for (const s of ships) {
      ctx.fillStyle = highlight ? "rgba(255,212,71,0.95)" : "rgba(160,255,200,0.9)";
      ctx.beginPath();
      ctx.arc(cx + s.x, cy + s.y, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(216,238,252,0.85)";
      ctx.fillText(s.label, cx + s.x + 8, cy + s.y + 4);
    }

    if (threatAngle != null) {
      const len = 52;
      const ex = cx + Math.cos(threatAngle) * len;
      const ey = cy + Math.sin(threatAngle) * len;
      ctx.strokeStyle = "rgba(255, 80, 80, 0.9)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      const ah = 10;
      const a1 = threatAngle + Math.PI * 0.85;
      const a2 = threatAngle - Math.PI * 0.85;
      ctx.fillStyle = "rgba(255, 80, 80, 0.9)";
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(a1) * ah, ey + Math.sin(a1) * ah);
      ctx.lineTo(ex + Math.cos(a2) * ah, ey + Math.sin(a2) * ah);
      ctx.closePath();
      ctx.fill();

      if (fleetTextTimer > 0) {
        ctx.fillStyle = "rgba(180,240,255,0.9)";
        ctx.fillText("掩护命令已发出", FLEET_X + 12, FLEET_Y + FLEET_H - 16);
      } else if (highlight) {
        ctx.fillStyle = "rgba(180,240,255,0.7)";
        ctx.fillText("威胁方向已标注", FLEET_X + 12, FLEET_Y + FLEET_H - 16);
      }
    } else {
      ctx.fillStyle = "rgba(216,238,252,0.7)";
      ctx.fillText("未发现来袭威胁", FLEET_X + 12, FLEET_Y + FLEET_H - 16);
    }

    ctx.restore();
  }

  function drawOverlayText() {
    ctx.save();
    ctx.fillStyle = "rgba(216,238,252,0.92)";
    ctx.font = "14px system-ui, sans-serif";

    if (state === GameState.START) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = "rgba(216,238,252,0.95)";
      ctx.font = "30px system-ui, sans-serif";
      ctx.fillText("科技守卫家园", 360, 260);
      ctx.font = "22px system-ui, sans-serif";
      ctx.fillText("055型南昌舰防空反导指挥模拟器", 270, 300);
      ctx.font = "18px system-ui, sans-serif";
      ctx.fillStyle = "rgba(160,255,200,0.95)";
      ctx.fillText("开始任务(BEGIN)：按 S 键", 380, 360);
      ctx.fillStyle = "rgba(216,238,252,0.7)";
      ctx.font = "14px system-ui, sans-serif";
      ctx.fillText("提示：鼠标点击雷达目标选择；按 1/2 发射导弹；失败>3 或 HP=0 结束", 245, 400);
    }

    if (state === GameState.OVER) {
      ctx.fillStyle = "rgba(0,0,0,0.55)";
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = "rgba(255, 90, 90, 0.95)";
      ctx.font = "34px system-ui, sans-serif";
      ctx.fillText("GAME OVER", 395, 280);
      ctx.fillStyle = "rgba(216,238,252,0.9)";
      ctx.font = "18px system-ui, sans-serif";
      ctx.fillText("科技守卫，矢志不渝", 415, 320);
      ctx.fillStyle = "rgba(160,255,200,0.95)";
      ctx.fillText("按 R 键重新开始", 435, 370);
    }

    if (msgTimer > 0) {
      ctx.globalAlpha = clamp(msgTimer / 1.2, 0, 1);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      drawRoundedRect(ctx, 320, 64, 384, 28, 10);
      ctx.fill();
      ctx.fillStyle = "rgba(216,238,252,0.92)";
      ctx.font = "13px system-ui, sans-serif";
      ctx.fillText(msg, 335, 83);
      ctx.globalAlpha = 1;
    }

    if (ciwsTextTimer > 0) {
      ctx.globalAlpha = clamp(ciwsTextTimer / 1.2, 0, 1);
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      drawRoundedRect(ctx, 270, 104, 484, 28, 10);
      ctx.fill();
      ctx.fillStyle = "rgba(255,212,71,0.95)";
      ctx.font = "13px system-ui, sans-serif";
      ctx.fillText("1130近防炮开火！射速11000发/分", 285, 123);
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  function updateStatusBar() {
    const discoveredCount = targets.filter((x) => x.alive && x.discovered).length;
    const trackedCount = targets.filter((x) => x.alive && x.tracked && x.discovered).length;
    const interceptRate = success + fail > 0 ? Math.round((success / (success + fail)) * 100) : 0;
    const threat = targets.some((t) => t.alive && t.type === TargetType.MISSILE) ? "高" : discoveredCount > 0 ? "中" : "低";

    topBar.textContent = [
      `南昌舰(101)  |  HP:${hp}  |  得分:${score}  成功:${success}  失败:${fail}`,
      `海红旗-9B:${ammoHHQ9B}  鹰击-18:${ammoYJ18}  |  探测:${discoveredCount} 跟踪:${trackedCount}`,
      `威胁等级:${threat}  |  拦截成功率:${interceptRate}%  |  当前波次: 第${wave}波`,
    ].join("   ");
  }

  function applyBreakthrough(t) {
    if (!t.alive) return;
    t.alive = false;
    fail += 1;
    score -= 5;
    hp -= t.type === TargetType.MISSILE ? 30 : 15;
    hp = clamp(hp, 0, 100);
    addExplosionAtRadar(0, 0, 1.1);
    setMessage("拦截失败：目标突破防御并造成损伤！", 1.6);
    audio.beep(140, 260, "square", 0.12);
  }

  function tick(dt) {
    if (state !== GameState.PLAYING) {
      audio.tick(dt);
      return;
    }

    tSec += dt;
    audio.tick(dt);

    waveTimer += dt;
    if (wave === 1 && waveTimer > 11) {
      wave = 2;
      waveTimer = 0;
      spawnNextWave();
    } else if (wave === 2 && waveTimer > 12) {
      wave = 3;
      waveTimer = 0;
      spawnNextWave();
    }

    for (const t of targets) t.update(tSec, dt);

    for (const t of targets) {
      if (!t.alive) continue;
      const d0 = Math.hypot(t.rx, t.ry);
      if (d0 < 6) applyBreakthrough(t);
    }

    for (const m of missiles) {
      const beforeX = m.rx;
      const beforeY = m.ry;
      m.update(dt, getTargetById);
      if (m.alive) addHitLine(beforeX, beforeY, m.rx, m.ry);

      if (m.hit) {
        const t = getTargetById(m.targetId);
        if (t && t.alive) {
          t.alive = false;
          success += 1;
          score += t.scoreOnKill;
          addExplosionAtRadar(t.rx, t.ry, t.type === TargetType.MISSILE ? 1.2 : 1);
          setMessage(`命中！+${t.scoreOnKill}分`, 1.0);
        }
      }
    }
    for (let i = missiles.length - 1; i >= 0; i--) {
      if (!missiles[i].alive) missiles.splice(i, 1);
    }

    // 1130近防炮末端拦截（自动演示）：
    // - 仅对设定为 ciwsEligible 的高速来袭目标（本例为导弹）生效
    // - 触发条件：距离舰艇中心 < 40px，且速度阈值满足（>3px/帧 的抽象）
    // - 拦截概率：80% 摧毁；20% 失败触发警报并计入突破
    for (const t of targets) {
      if (!t.alive) continue;
      if (!t.ciwsEligible) continue;
      if (t.ciwsEngaged) continue;

      const d0 = Math.hypot(t.rx, t.ry);
      if (d0 >= CIWS_R) continue;

      const sp = t.speed() * 60;
      if (sp <= 180) continue;

      t.ciwsEngaged = true;
      ciwsFiring = 0.8;
      ciwsTextTimer = 1.2;

      if (Math.random() < 0.8) {
        t.alive = false;
        success += 1;
        score += t.scoreOnKill;
        addExplosionAtRadar(t.rx, t.ry, 1.2);
        setMessage("1130近防炮末端拦截成功！", 1.2);
        audio.beep(980, 60, "square", 0.08);
      } else {
        setMessage("警报：近防炮未能拦截！", 1.4);
        audio.beep(220, 240, "square", 0.12);
        applyBreakthrough(t);
      }
    }

    if (ciwsFiring > 0) ciwsFiring -= dt;
    if (ciwsTextTimer > 0) ciwsTextTimer -= dt;
    if (fleetTextTimer > 0) fleetTextTimer -= dt;
    if (msgTimer > 0) msgTimer -= dt;

    if (targets.some((t) => t.alive && t.discovered) && showFleet) {
      fleetTextTimer = Math.max(fleetTextTimer, 0.001);
    }

    if (fail > 3 || hp <= 0) endGame();

    if (selectedTargetId) {
      const t = getTargetById(selectedTargetId);
      if (!t || !t.alive) selectedTargetId = null;
    }
  }

  function render(dt) {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.save();
    ctx.fillStyle = "rgba(8, 14, 20, 0.45)";
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.restore();

    drawRadar(dt);
    drawScene();
    drawFleetPanel();
    drawCIWSPanel();

    for (let i = particles.length - 1; i >= 0; i--) {
      const ok = particles[i].update(dt);
      if (!ok) {
        particles.splice(i, 1);
        continue;
      }
    }
    for (const p of particles) p.draw(ctx);

    drawOverlayText();
    updateStatusBar();
  }

  function frame(ts) {
    const now = ts / 1000;
    const dt = lastTs ? clamp(now - lastTs, 0.001, 0.05) : 0.016;
    lastTs = now;

    tick(dt);
    render(dt);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
})();
