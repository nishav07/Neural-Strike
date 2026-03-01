//satatesssss initialize ho rha hahi

const CFG = {
 
  SPAWN_INTERVAL_MIN:   900,
  SPAWN_INTERVAL_MAX:   2000,
  ENEMY_TTL:            55000, 
  ENEMY_WARN_AT:        0.65,  
  ENEMY_RADIUS:         48,


  AIM_LERP:             0.18,
  LOCK_DISTANCE:        90,


  SHOOT_COOLDOWN:       500,
  SHOOT_Y_THRESH:       0.30,


  PARTICLE_COUNT:       28,

 
  MAX_HEALTH:           10,     
  WAVE_INTERVAL:        25000,
  COMBO_TIMEOUT:        25000,

 
  TRAIL_FADE:           0.1,

  
  FPS_SMOOTH:           0.1,
};


const state = {
  
  running:        false,
  waitingForHand: false,  
  score:          0,
  health:         CFG.MAX_HEALTH,
  wave:           1,


  rawAimX:        0,
  rawAimY:        0,
  aimX:           0,         
  aimY:           0,
  handVisible:    false,
  usingMouse:     false,       


  isShooting:     false,      
  lastShot:       0,
  shootFlash:     0,           
  shotsFired:     0,
  shotsHit:       0,


  combo:          1,
  maxCombo:       1,
  lastComboHit:   0,


  lockedEnemy:    null,      

  enemies:        [],
  particles:      [],
  scorePopups:    [],

  lastFrameTime:  0,
  fps:            60,
  frameCount:     0,
  waveTimer:      0,
  spawnInterval:  1500,
  enemySpeed:     1.0,

  debugMode:      false,

  landmarks:      null,
};


const canvas          = document.getElementById('gameCanvas');
const ctx             = canvas.getContext('2d');
const video           = document.getElementById('webcamVideo');
const startScreen     = document.getElementById('startScreen');
const gameOverScreen  = document.getElementById('gameOverScreen');
const tutorialOverlay = document.getElementById('tutorialOverlay');
const hud             = document.getElementById('hud');
const scoreVal        = document.getElementById('scoreValue');
const comboVal        = document.getElementById('comboValue');
const waveVal         = document.getElementById('waveValue');
const finalScoreEl    = document.getElementById('finalScore');
const finalAccuracyEl = document.getElementById('finalAccuracy');
const finalComboEl    = document.getElementById('finalCombo');
const finalWaveEl     = document.getElementById('finalWave');
//cmeraa wala ptt
const camPanel        = document.getElementById('camPanel');
const camCanvas       = document.getElementById('camCanvas');
const camCtx          = camCanvas.getContext('2d');
const camBadge        = document.getElementById('camBadge');
const camGestureLabel = document.getElementById('camGestureLabel');
const readyBadge      = document.getElementById('readyToFireBadge');
const muzzleFlashEl   = document.getElementById('muzzleFlash');
const debugBtn        = document.getElementById('debugToggleBtn');
const fpsCounter      = document.getElementById('fpsCounter');
const accuracyDisplay = document.getElementById('accuracyDisplay');
const startBtn        = document.getElementById('startBtn');
const restartBtn      = document.getElementById('restartBtn');
const aimHint         = document.getElementById('aimHint');



const tutorialBox     = document.getElementById('tutorialBox');
const tutorialIconEl  = document.getElementById('tutorialIcon');
const tutorialTextEl  = document.getElementById('tutorialText');
const tutorialSubEl   = document.getElementById('tutorialSubText');
const tutorialBarFill = document.getElementById('tutorialBarFill');
const tutorialSkipBtn = document.getElementById('tutorialSkip');


const trailCanvas     = document.createElement('canvas');
trailCanvas.id        = 'glowTrail';
document.body.appendChild(trailCanvas);
const tCtx            = trailCanvas.getContext('2d');


const waveAnnEl       = document.createElement('div');
waveAnnEl.id          = 'waveAnnounce';
document.body.appendChild(waveAnnEl);

const comboAnnEl      = document.createElement('div');
comboAnnEl.id         = 'comboAnnounce';
document.body.appendChild(comboAnnEl);


let audioCtx = null;
function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playShootSound() {
  try {
    ensureAudio();
    const osc  = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const dist = audioCtx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i * 2) / 256 - 1;
      curve[i] = (Math.PI + 400) * x / (Math.PI + 400 * Math.abs(x));
    }
    dist.curve = curve;
    osc.connect(dist); dist.connect(gain); gain.connect(audioCtx.destination);
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(80, audioCtx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
    osc.start(); osc.stop(audioCtx.currentTime + 0.15);
  } catch(e){}
}

function playHitSound() {
  try {
    ensureAudio();
    const bufSize = audioCtx.sampleRate * 0.25;
    const buf  = audioCtx.createBuffer(1, bufSize, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++)
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.5);
    const src  = audioCtx.createBufferSource();
    const gain = audioCtx.createGain();
    const filt = audioCtx.createBiquadFilter();
    filt.type = 'bandpass'; filt.frequency.value = 220; filt.Q.value = 1.5;
    src.buffer = buf; src.connect(filt); filt.connect(gain); gain.connect(audioCtx.destination);
    gain.gain.setValueAtTime(0.6, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.25);
    src.start();
  } catch(e){}
}

function playMissSound() {
  try {
    ensureAudio();
    const osc  = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.type = 'triangle'; osc.frequency.value = 180;
    gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.1);
    osc.start(); osc.stop(audioCtx.currentTime + 0.1);
  } catch(e){}
}

function playDamageSound() {
  try {
    ensureAudio();
    const osc  = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.type = 'sine'; osc.frequency.value = 160;
    gain.gain.setValueAtTime(0.5, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
    osc.start(); osc.stop(audioCtx.currentTime + 0.4);
  } catch(e){}
}

function startAmbient() {
  try {
    ensureAudio();
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const filt = audioCtx.createBiquadFilter();
    filt.type = 'lowpass'; filt.frequency.value = 500;
    osc1.connect(filt); osc2.connect(filt); filt.connect(gain); gain.connect(audioCtx.destination);
    osc1.type = 'sine'; osc1.frequency.value = 55;
    osc2.type = 'sine'; osc2.frequency.value = 82;
    gain.gain.value = 0.04;
    osc1.start(); osc2.start();
  } catch(e){}
}

let mediapipeReady = false;

function initMediaPipe() {
  const hands = new Hands({
    locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${f}`,
  });
  hands.setOptions({
    maxNumHands: 1,
    modelComplexity: 1,
    minDetectionConfidence: 0.7,
    minTrackingConfidence: 0.6,
  });
  hands.onResults(onHandResults);

  const camera = new Camera(video, {
    onFrame: async () => {
      if (state.running || tutorialOverlay.style.display !== 'none')
        await hands.send({ image: video });
    },
    width: 640, height: 480,
  });
  camera.start()
    .then(() => {
      mediapipeReady = true;
      camBadge.textContent = 'LIVE';
      camBadge.classList.add('active');
      console.log('[MediaPipe] Camera ready');
    })
    .catch(err => {
      console.warn('[MediaPipe] Camera unavailable — mouse fallback active', err);
      camBadge.textContent = 'OFFLINE';
    });
}


function onHandResults(results) {
  if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
    state.handVisible = false;
    state.landmarks = null;
    if (!state.usingMouse) {
      camGestureLabel.textContent = 'No hand detected';
      camBadge.textContent = 'SEARCHING';
      camBadge.classList.remove('active');
    }
    drawCamPreview(null);
    return;
  }

  state.handVisible = true;
  state.usingMouse  = false;
  const lm = results.multiHandLandmarks[0];
  state.landmarks = lm;

  if (state.waitingForHand) {
    startActualGame();
    return;
  }

  if (!state.running) return;

 
  const W = window.innerWidth;
  const H = window.innerHeight;
  state.rawAimX = (1 - lm[8].x) * W;
  state.rawAimY = lm[8].y * H;

  const wristY       = lm[0].y;
  const handHigh     = wristY < CFG.SHOOT_Y_THRESH;
  const fingersUp    =
    lm[8].y  < lm[6].y &&
    lm[12].y < lm[10].y &&
    lm[16].y < lm[14].y &&
    lm[20].y < lm[18].y;
  const shootGesture = handHigh || fingersUp;

  const now = Date.now();
  if (shootGesture && !state.isShooting && (now - state.lastShot) > CFG.SHOOT_COOLDOWN) {
    triggerShoot();
  }
  state.isShooting = shootGesture;

  camBadge.textContent = 'LIVE';
  camBadge.classList.add('active');
  camGestureLabel.textContent = shootGesture
    ? '⚡ SHOOT GESTURE ACTIVE'
    : `✋ Index: (${(lm[8].x).toFixed(2)}, ${(lm[8].y).toFixed(2)})`;

  drawCamPreview(lm);
}



function drawCamPreview(landmarks) {
  const CW = camCanvas.width;
  const CH = camCanvas.height;
  camCtx.clearRect(0, 0, CW, CH);


  if (video.readyState >= 2) {
    camCtx.save();
    camCtx.scale(-1, 1);
    camCtx.drawImage(video, -CW, 0, CW, CH);
    camCtx.restore();
  } else {
   
    camCtx.fillStyle = '#020a18';
    camCtx.fillRect(0, 0, CW, CH);
    camCtx.fillStyle = 'rgba(0,245,255,0.15)';
    camCtx.font = '11px Rajdhani';
    camCtx.textAlign = 'center';
    camCtx.fillText('Camera not active', CW / 2, CH / 2);
  }

  if (!landmarks) return;

  
  const CONNECTIONS = [
    [0,1],[1,2],[2,3],[3,4],       
    [0,5],[5,6],[6,7],[7,8],      
    [0,9],[9,10],[10,11],[11,12],  
    [0,13],[13,14],[14,15],[15,16],
    [0,17],[17,18],[18,19],[19,20],
    [5,9],[9,13],[13,17],        
  ];

  const mapLM = (lm) => ({
    x: (1 - lm.x) * CW,
    y: lm.y * CH,
  });

  camCtx.strokeStyle = 'rgba(0,245,255,0.45)';
  camCtx.lineWidth = 1.2;
  for (const [a, b] of CONNECTIONS) {
    const pa = mapLM(landmarks[a]);
    const pb = mapLM(landmarks[b]);
    camCtx.beginPath();
    camCtx.moveTo(pa.x, pa.y);
    camCtx.lineTo(pb.x, pb.y);
    camCtx.stroke();
  }


  for (let i = 0; i < landmarks.length; i++) {
    const p = mapLM(landmarks[i]);
    
    if (i === 8) {
      camCtx.fillStyle = state.isShooting ? '#ff4444' : '#00f5ff';
      camCtx.shadowBlur = 6;
      camCtx.shadowColor = state.isShooting ? '#ff4444' : '#00f5ff';
      camCtx.beginPath();
      camCtx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      camCtx.fill();
      camCtx.shadowBlur = 0;
    } else if (i === 0) {
      camCtx.fillStyle = '#ffe900';
      camCtx.beginPath();
      camCtx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      camCtx.fill();
    } else {
      camCtx.fillStyle = 'rgba(0,245,255,0.5)';
      camCtx.beginPath();
      camCtx.arc(p.x, p.y, 2, 0, Math.PI * 2);
      camCtx.fill();
    }
  }


  const tip = mapLM(landmarks[8]);
  camCtx.fillStyle = state.isShooting ? '#ff4444' : '#00f5ff';
  camCtx.font = 'bold 9px Orbitron';
  camCtx.textAlign = 'left';
  camCtx.fillText('AIM', tip.x + 5, tip.y - 4);
}


const TUTORIAL_STEPS = [
  {
    icon: '<i class="fa-solid fa-crosshairs"></i>',
    text: 'MOVE TO AIM',
    sub: 'Your index finger tip controls the crosshair.\nPoint your index finger at enemies.',
    duration: 3000,
  },
  {
    icon: '<i class="fa-solid fa-hand"></i>',
    text: 'RAISE TO SHOOT',
    sub: 'Raise your hand fully above your head — OR extend all fingers — to fire.\nCooldown: 0.5 seconds between shots.',
    duration: 3500,
  },
  {
    icon: '<i class="fa-solid fa-skull"></i>',
    text: 'DESTROY ENEMIES',
    sub: 'Each enemy has 5 seconds. Let one escape and you lose a life.\nGet combos for faster kills!',
    duration: 3000,
  },
];

let tutorialTimerId = null;
let tutorialStep    = 0;
let tutorialStart   = 0;

function startTutorial(onComplete) {
  tutorialOverlay.classList.remove('hidden');
  tutorialStep = 0;
  showTutorialStep(onComplete);
}

function showTutorialStep(onComplete) {
  if (tutorialStep >= TUTORIAL_STEPS.length) {
    endTutorial(onComplete);
    return;
  }
  const step = TUTORIAL_STEPS[tutorialStep];
  tutorialIconEl.innerHTML  = step.icon;
  tutorialTextEl.textContent = step.text;
  tutorialSubEl.innerHTML    = step.sub.replace(/\n/g, '<br>');
  tutorialStart = Date.now();

  // Animate progress bar
  tutorialBarFill.style.transition = 'none';
  tutorialBarFill.style.width = '0%';
  void tutorialBarFill.offsetWidth;
  tutorialBarFill.style.transition = `width ${step.duration}ms linear`;
  tutorialBarFill.style.width = '100%';

  tutorialTimerId = setTimeout(() => {
    tutorialStep++;
    showTutorialStep(onComplete);
  }, step.duration);
}

function endTutorial(onComplete) {
  tutorialOverlay.classList.add('hidden');
  clearTimeout(tutorialTimerId);
  if (onComplete) onComplete();
}

tutorialSkipBtn && tutorialSkipBtn.addEventListener('click', () => {
  clearTimeout(tutorialTimerId);
  endTutorial(startActualGame);
});


let enemyIdCounter = 0;

function spawnEnemy() {
  const W = window.innerWidth;
  const H = window.innerHeight;

  const margin = 0.15;
  const x = W * margin + Math.random() * W * (1 - margin * 2);
  const y = H * margin + Math.random() * H * (1 - margin * 2);


  const angle = Math.random() * Math.PI * 2;
  const spd   = (0.4 + Math.random() * 0.7) * state.enemySpeed;


  const palettes = [
    { core: '#ff0055', glow: 'rgba(255,0,85,',    ring: '#ff66aa', label: 'PINK' },
    { core: '#ff6600', glow: 'rgba(255,102,0,',   ring: '#ffaa44', label: 'ORANGE' },
    { core: '#ffee00', glow: 'rgba(255,238,0,',   ring: '#ffff88', label: 'YELLOW' },
    { core: '#00ffaa', glow: 'rgba(0,255,170,',   ring: '#88ffdd', label: 'TEAL' },
    { core: '#aa00ff', glow: 'rgba(170,0,255,',   ring: '#dd88ff', label: 'PURPLE' },
  ];
  const pal = palettes[Math.floor(Math.random() * palettes.length)];


  const size = 42 + Math.random() * 18;  

  state.enemies.push({
    id:      ++enemyIdCounter,
    x, y,
    vx:      Math.cos(angle) * spd,
    vy:      Math.sin(angle) * spd,
    r:       size,
    born:    Date.now(),
    wobble:  Math.random() * Math.PI * 2,
    pal,
    size,              
    locked:  false,
    warned:  false,
    spawnFlash: Date.now(), 
  });
}


function destroyEnemy(idx) {
  const e = state.enemies[idx];
  if (!e) return;

  spawnExplosionDOM(e.x, e.y);
  spawnParticles(e.x, e.y, e.pal.core);
  spawnScorePopup(e.x, e.y, state.combo);

  const now = Date.now();
  if (now - state.lastComboHit < CFG.COMBO_TIMEOUT) {
    state.combo = Math.min(state.combo + 1, 10);
  } else {
    state.combo = 1;
  }
  state.lastComboHit = now;
  if (state.combo > state.maxCombo) state.maxCombo = state.combo;

  const pts = 10 * state.combo;
  state.score += pts;
  state.shotsHit++;

  if (state.combo >= 3) showComboAnnounce(state.combo);
  updateHUD();
  playHitSound();
  triggerShake();

 
  state.shootFlash = Date.now();

  state.enemies.splice(idx, 1);
}

function tickEnemies(now) {
  const W = window.innerWidth;
  const H = window.innerHeight;

  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    e.x += e.vx;
    e.y += e.vy;
    e.wobble += 0.04;

    
    if (e.x < e.r) { e.x = e.r; e.vx = Math.abs(e.vx); }
    if (e.x > W - e.r) { e.x = W - e.r; e.vx = -Math.abs(e.vx); }
    if (e.y < e.r) { e.y = e.r; e.vy = Math.abs(e.vy); }
    if (e.y > H - e.r) { e.y = H - e.r; e.vy = -Math.abs(e.vy); }

  
    if (now - e.born >= CFG.ENEMY_TTL) {
      state.enemies.splice(i, 1);
      takeDamage(); 
    }
  }
}

/** Check if crosshair is over any enemy, set locked flag */
function updateEnemyLockState() {
  state.lockedEnemy = null;
  for (const e of state.enemies) {
    const dist = Math.hypot(state.aimX - e.x, state.aimY - e.y);
    e.locked = dist <= CFG.LOCK_DISTANCE;
    if (e.locked) state.lockedEnemy = e;
  }
}

// ============================================================
// 9. PARTICLE SYSTEM
// ============================================================
function spawnParticles(x, y, color) {
  for (let i = 0; i < CFG.PARTICLE_COUNT; i++) {
    const angle = (Math.PI * 2 * i) / CFG.PARTICLE_COUNT + Math.random() * 0.4;
    const spd   = 2 + Math.random() * 7;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd,
      r:  1.5 + Math.random() * 3.5,
      alpha: 1,
      color,
      decay: 0.025 + Math.random() * 0.03,
    });
  }
}

function tickParticles() {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx; p.y += p.vy;
    p.vx *= 0.91; p.vy *= 0.91;
    p.alpha -= p.decay;
    if (p.alpha <= 0) state.particles.splice(i, 1);
  }
}

function drawParticles() {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.shadowBlur  = 8;
    ctx.shadowColor = p.color;
    ctx.fillStyle   = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

/** Floating score text */
function spawnScorePopup(x, y, combo) {
  const pts = 10 * combo;
  state.scorePopups.push({
    x, y: y - 20,
    text: `+${pts}${combo > 1 ? ` ×${combo}` : ''}`,
    alpha: 1,
    vy: -1.4,
  });
}

function tickScorePopups() {
  for (let i = state.scorePopups.length - 1; i >= 0; i--) {
    const p = state.scorePopups[i];
    p.y    += p.vy;
    p.alpha -= 0.018;
    if (p.alpha <= 0) state.scorePopups.splice(i, 1);
  }
}

function drawScorePopups() {
  for (const p of state.scorePopups) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.fillStyle   = '#39ff14';
    ctx.shadowBlur  = 10;
    ctx.shadowColor = '#39ff14';
    ctx.font        = 'bold 20px Orbitron';
    ctx.textAlign   = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(p.text, p.x, p.y);
    ctx.restore();
  }
}

// ============================================================
// 10. COLLISION DETECTION
// ============================================================
function checkHit(ax, ay) {
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e    = state.enemies[i];
    const dist = Math.hypot(ax - e.x, ay - e.y);
    if (dist <= e.size + 10) {
      destroyEnemy(i);
      return true;
    }
  }
  return false;
}

// ============================================================
// 11. CANVAS RENDERING
// ============================================================

function resizeCanvases() {
  canvas.width = trailCanvas.width = window.innerWidth;
  canvas.height = trailCanvas.height = window.innerHeight;
  // Cam preview fixed size
  camCanvas.width  = 400;
  camCanvas.height = 400;
}

// ---- Background ----
function drawBackground(W, H) {
  // Slightly brighter navy — enemies pop strongly against this
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
  bg.addColorStop(0, '#0c1f3a');
  bg.addColorStop(1, '#050810');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Grid overlay
  ctx.save();
  ctx.globalAlpha = 0.03;
  ctx.strokeStyle = '#00f5ff';
  ctx.lineWidth   = 0.5;
  const gs = 80;
  for (let gx = 0; gx < W; gx += gs) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }
  for (let gy = 0; gy < H; gy += gs) {
    ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
  }
  ctx.restore();

  // Scanlines
  ctx.save();
  ctx.globalAlpha = 0.02;
  ctx.fillStyle   = '#00f5ff';
  for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 1);
  ctx.restore();

  // Edge glow
  const edgeA = 0.04 + 0.015 * Math.sin(Date.now() * 0.001);
  ctx.save();
  ctx.globalAlpha = edgeA;
  const eGrd = ctx.createLinearGradient(0, 0, W, 0);
  eGrd.addColorStop(0, '#00f5ff'); eGrd.addColorStop(0.5, 'transparent'); eGrd.addColorStop(1, '#00f5ff');
  ctx.fillStyle = eGrd;
  ctx.fillRect(0, 0, W, 2);
  ctx.fillRect(0, H - 2, W, 2);
  ctx.restore();
}

// ---- Enemy ----
function drawEnemy(e) {
  const { x, y, size, pal, wobble, locked } = e;
  const t      = Date.now();
  const age    = t - e.born;
  const pulse  = 1 + 0.08 * Math.sin(wobble * 2);
  const warn   = age / CFG.ENEMY_TTL;        // 0 → 1
  const spawnAge = Math.min(1, (t - e.spawnFlash) / 400); // pop-in 0→1

  ctx.save();
  ctx.globalAlpha = spawnAge; // smooth pop-in

  // ══════════════════════════════════════
  // 1. MASSIVE outer glow halo — can't miss
  // ══════════════════════════════════════
  const haloR = size * 3.5 * pulse;
  const halo  = ctx.createRadialGradient(x, y, size * 0.3, x, y, haloR);
  halo.addColorStop(0,   pal.glow + '0.55)');
  halo.addColorStop(0.4, pal.glow + '0.25)');
  halo.addColorStop(1,   pal.glow + '0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fill();

  // ══════════════════════════════════════
  // 2. Solid OPAQUE background circle — so enemy reads clearly on dark bg
  // ══════════════════════════════════════
  ctx.shadowBlur  = 30;
  ctx.shadowColor = pal.core;
  ctx.fillStyle   = '#0a0a1a';
  ctx.beginPath();
  ctx.arc(x, y, size * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // ══════════════════════════════════════
  // 3. Bright filled color disc
  // ══════════════════════════════════════
  const disc = ctx.createRadialGradient(x - size * 0.3, y - size * 0.3, 0, x, y, size * pulse);
  disc.addColorStop(0,   '#ffffff');
  disc.addColorStop(0.2, pal.ring);
  disc.addColorStop(0.7, pal.core);
  disc.addColorStop(1,   '#000');
  ctx.fillStyle   = disc;
  ctx.shadowBlur  = 20;
  ctx.shadowColor = pal.core;
  ctx.beginPath();
  ctx.arc(x, y, size * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  // ══════════════════════════════════════
  // 4. Thick bright outer stroke border — clearly visible
  // ══════════════════════════════════════
  ctx.strokeStyle = locked ? '#ffffff' : pal.ring;
  ctx.lineWidth   = locked ? 4 : 3;
  ctx.shadowBlur  = locked ? 25 : 14;
  ctx.shadowColor = locked ? '#ffffff' : pal.ring;
  ctx.beginPath();
  ctx.arc(x, y, size * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // ══════════════════════════════════════
  // 5. Spinning dashed outer ring
  // ══════════════════════════════════════
  ctx.strokeStyle = pal.ring;
  ctx.lineWidth   = 2;
  ctx.globalAlpha *= 0.7;
  ctx.setLineDash([8, 6]);
  ctx.lineDashOffset = -(t * 0.05);
  ctx.beginPath();
  ctx.arc(x, y, size * pulse * 1.28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = spawnAge;

  // ══════════════════════════════════════
  // 6. ☠ BIG skull emoji / text in center
  // ══════════════════════════════════════
  const iconSize = Math.round(size * 0.95);
  ctx.fillStyle    = 'rgba(0,0,0,0.75)';
  ctx.shadowBlur   = 0;
  ctx.font         = `bold ${iconSize}px serif`;
  ctx.textAlign    = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('💀', x, y + 2);

  // ══════════════════════════════════════
  // 7. LOCKED — red ring & outline
  // ══════════════════════════════════════
  if (locked) {
    // Dashed targeting circle at lock radius
    ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 0.01);
    ctx.strokeStyle = '#ff3333';
    ctx.lineWidth   = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.lineDashOffset = -(t * 0.035);
    ctx.beginPath();
    ctx.arc(x, y, CFG.LOCK_DISTANCE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = spawnAge;

    // Bright red outer ring
    ctx.strokeStyle = '#ff4444';
    ctx.lineWidth   = 3;
    ctx.shadowBlur  = 20;
    ctx.shadowColor = '#ff0000';
    ctx.beginPath();
    ctx.arc(x, y, size * pulse + 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // ══════════════════════════════════════
  // 8. TTL countdown arc + warning flash
  // ══════════════════════════════════════
  if (warn > CFG.ENEMY_WARN_AT) {
    const intensity = (warn - CFG.ENEMY_WARN_AT) / (1 - CFG.ENEMY_WARN_AT);

    // Red pulsing danger glow
    ctx.globalAlpha = intensity * 0.45 * (0.5 + 0.5 * Math.sin(t * 0.018));
    ctx.fillStyle   = '#ff2200';
    ctx.shadowBlur  = 20;
    ctx.shadowColor = '#ff2200';
    ctx.beginPath();
    ctx.arc(x, y, size * 1.6 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.globalAlpha = spawnAge;

    // Warning timer arc
    ctx.globalAlpha = intensity * 0.9;
    ctx.strokeStyle = `rgba(255,40,0,${intensity})`;
    ctx.lineWidth   = 3;
    ctx.shadowBlur  = 12;
    ctx.shadowColor = '#ff2200';
    const remaining = 1 - warn;
    ctx.beginPath();
    ctx.arc(x, y, size + 8, -Math.PI / 2, -Math.PI / 2 + remaining * Math.PI * 2);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // --- Debug: hitbox circle ---
  if (state.debugMode) {
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = '#ffe900';
    ctx.lineWidth   = 1;
    ctx.setLineDash([4,4]);
    ctx.beginPath();
    ctx.arc(x, y, e.size + 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle   = 'rgba(255,233,0,0.12)';
    ctx.beginPath();
    ctx.arc(x, y, e.size + 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();
}

// ---- Crosshair (drawn on canvas for pixel-perfect position) ----
function drawCrosshair() {
  if (!state.running || (!state.handVisible && !state.usingMouse)) return;

  const x    = state.aimX;
  const y    = state.aimY;
  const t    = Date.now();
  const spin = (t * 0.0008) % (Math.PI * 2);

  // Color logic
  const recentHit   = (t - state.shootFlash) < 300;
  const locked      = state.lockedEnemy !== null;
  const readyToFire = state.isShooting;

  let color, glowColor;
  if (recentHit)       { color = '#39ff14'; glowColor = '#39ff14'; }
  else if (readyToFire){ color = '#ff4444'; glowColor = '#ff2222'; }
  else if (locked)     { color = '#ff6666'; glowColor = '#ff3333'; }
  else                 { color = '#ffffff'; glowColor = '#00f5ff'; }

  const outerR  = 26 + (readyToFire ? 6 : 0);
  const glowStr = readyToFire ? 20 : locked ? 14 : 8;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);

  // --- Outer pulsing ring ---
  const pulseR = outerR + 4 * Math.sin(t * 0.006);
  ctx.shadowBlur  = glowStr;
  ctx.shadowColor = glowColor;
  ctx.strokeStyle = color;
  ctx.lineWidth   = readyToFire ? 2.5 : 1.8;
  ctx.globalAlpha = 0.8 + 0.2 * Math.sin(t * 0.005);
  ctx.beginPath();
  ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
  ctx.stroke();

  // --- Inner ring (no rotation affected by outer) ---
  ctx.rotate(-spin); // counter-rotate inner elements
  ctx.globalAlpha = 1;
  ctx.shadowBlur  = 6;
  ctx.lineWidth   = 1.5;
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.stroke();

  // --- Cross lines ---
  const lineLen = 16;
  const gap     = 14;
  ctx.lineWidth = 1.5;
  ctx.shadowBlur = 8;

  // Top
  ctx.beginPath(); ctx.moveTo(0, -gap); ctx.lineTo(0, -gap - lineLen); ctx.stroke();
  // Bottom
  ctx.beginPath(); ctx.moveTo(0,  gap); ctx.lineTo(0,  gap + lineLen); ctx.stroke();
  // Left
  ctx.beginPath(); ctx.moveTo(-gap, 0); ctx.lineTo(-gap - lineLen, 0); ctx.stroke();
  // Right
  ctx.beginPath(); ctx.moveTo( gap, 0); ctx.lineTo( gap + lineLen, 0); ctx.stroke();

  // --- Center dot ---
  ctx.fillStyle   = color;
  ctx.shadowBlur  = 10;
  ctx.shadowColor = glowColor;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();


  if (state.debugMode) {
    ctx.shadowBlur  = 0;
    ctx.globalAlpha = 0.2;
    ctx.strokeStyle = '#ffe900';
    ctx.lineWidth   = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2); 
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 0.08;
    ctx.fillStyle = '#ffe900';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  ctx.restore();


  if (locked && !readyToFire) {
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle   = '#ff6666';
    ctx.shadowBlur  = 8;
    ctx.shadowColor = '#ff3333';
    ctx.font        = 'bold 11px Orbitron';
    ctx.textAlign   = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('LOCKED', x, y + 42);
    ctx.restore();
  }
}


function drawTrail() {
  const W = trailCanvas.width;
  const H = trailCanvas.height;


  tCtx.fillStyle = `rgba(5,8,16,${CFG.TRAIL_FADE})`;
  tCtx.fillRect(0, 0, W, H);

  if ((!state.handVisible && !state.usingMouse) || !state.running) return;

  const t = Date.now();
  const locked = state.lockedEnemy !== null;
  const ready  = state.isShooting;

  const trailColor = ready
    ? `rgba(255,68,68,0.7)`
    : locked
      ? `rgba(255,120,120,0.65)`
      : `rgba(0,245,255,0.65)`;

  const grd = tCtx.createRadialGradient(
    state.aimX, state.aimY, 0,
    state.aimX, state.aimY, 22
  );
  grd.addColorStop(0, trailColor);
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  tCtx.fillStyle = grd;
  tCtx.beginPath();
  tCtx.arc(state.aimX, state.aimY, 22, 0, Math.PI * 2);
  tCtx.fill();
}


function renderFrame() {
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  drawBackground(W, H);
  for (const e of state.enemies) drawEnemy(e);
  drawParticles();
  drawScorePopups();
  drawCrosshair();
}



function updateHUD() {
  scoreVal.textContent = state.score;
  comboVal.textContent = `x${state.combo}`;
  waveVal.textContent  = state.wave;

  if (state.combo > 1) {
    comboVal.classList.remove('bump');
    void comboVal.offsetWidth;
    comboVal.classList.add('bump');
  }

  // Hearts
  document.querySelectorAll('.heart-icon').forEach((h, i) => {
    if (i < state.health) h.classList.remove('lost');
    else if (!h.classList.contains('lost')) h.classList.add('lost');
  });

  // Accuracy
  const acc = state.shotsFired > 0
    ? Math.round((state.shotsHit / state.shotsFired) * 100)
    : 0;
  accuracyDisplay.textContent = `ACC: ${acc}%`;
}


function updateShootBadge() {
  if (state.isShooting && state.running && (state.handVisible || state.usingMouse)) {
    readyBadge.classList.remove('hidden');
    readyBadge.style.left = state.aimX + 'px';
    readyBadge.style.top  = (state.aimY - 60) + 'px';
  } else {
    readyBadge.classList.add('hidden');
  }
}

function triggerShoot() {
  state.lastShot = Date.now();
  state.shotsFired++;

  playShootSound();

 
  muzzleFlashEl.classList.remove('hidden');
  muzzleFlashEl.style.setProperty('--fx', (state.aimX / window.innerWidth * 100) + '%');
  muzzleFlashEl.style.setProperty('--fy', (state.aimY / window.innerHeight * 100) + '%');
  muzzleFlashEl.classList.remove('flash');
  void muzzleFlashEl.offsetWidth;
  muzzleFlashEl.classList.add('flash');

  const hit = checkHit(state.aimX, state.aimY);
  if (!hit) playMissSound();

  updateHUD();
}

function takeDamage() {
  if (!state.running) return;
  state.health = Math.max(0, state.health - 1);
  state.combo  = 1;
  playDamageSound();
  updateHUD();

  document.body.classList.remove('damage');
  void document.body.offsetWidth;
  document.body.classList.add('damage');
  setTimeout(() => document.body.classList.remove('damage'), 450);


  if (state.health <= 0) {
    setTimeout(endGame, 600);
  }
}

function triggerShake() {
  document.body.classList.remove('shake');
  void document.body.offsetWidth;
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 250);
}

function spawnExplosionDOM(x, y) {
  const el = document.createElement('div');
  el.className  = 'explosion-el';
  el.innerHTML  = '<i class="fa-solid fa-explosion"></i>';
  el.style.left = x + 'px';
  el.style.top  = y + 'px';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 520);
}

function showWaveAnnounce(wave) {
  waveAnnEl.textContent = `WAVE ${wave}`;
  waveAnnEl.classList.remove('show');
  void waveAnnEl.offsetWidth;
  waveAnnEl.classList.add('show');
}

function showComboAnnounce(combo) {
  comboAnnEl.textContent = `${combo}× COMBO!`;
  comboAnnEl.classList.remove('show');
  void comboAnnEl.offsetWidth;
  comboAnnEl.classList.add('show');
}

function updateFPS(now) {
  const dt  = now - state.lastFrameTime || 16;
  state.lastFrameTime = now;
  const fps = 1000 / dt;
  state.fps = state.fps * (1 - CFG.FPS_SMOOTH) + fps * CFG.FPS_SMOOTH;
  state.frameCount++;
  if (state.frameCount % 30 === 0) {
    fpsCounter.textContent = `FPS: ${Math.round(state.fps)}`;
  }
}


function lerpAim() {
  if (state.usingMouse) {
   
    state.aimX += (state.rawAimX - state.aimX) * 0.5;
    state.aimY += (state.rawAimY - state.aimY) * 0.5;
  } else {
    state.aimX += (state.rawAimX - state.aimX) * CFG.AIM_LERP;
    state.aimY += (state.rawAimY - state.aimY) * CFG.AIM_LERP;
  }
}


let animId       = null;
let spawnTimerId = null;

function gameLoop(timestamp) {
  if (!state.running) return;

  updateFPS(timestamp);

  const now = Date.now();


  if (now - state.waveTimer > CFG.WAVE_INTERVAL) {
    state.wave++;
    state.waveTimer    = now;
    state.enemySpeed  += 0.22;
    state.spawnInterval = Math.max(450, state.spawnInterval - 120);
    showWaveAnnounce(state.wave);
    waveVal.textContent = state.wave;
  }

 
  if (state.combo > 1 && (now - state.lastComboHit) > CFG.COMBO_TIMEOUT) {
    state.combo = 1;
    updateHUD();
  }

 
  lerpAim();

 
  tickEnemies(now);
  tickParticles();
  tickScorePopups();
  updateEnemyLockState();

 
  renderFrame();
  drawTrail();
  updateShootBadge();

  animId = requestAnimationFrame(gameLoop);
}

function scheduleSpawn() {
  if (!state.running) return;
  spawnEnemy();
  const jitter = CFG.SPAWN_INTERVAL_MIN +
    Math.random() * (state.spawnInterval - CFG.SPAWN_INTERVAL_MIN);
  spawnTimerId = setTimeout(scheduleSpawn, jitter);
}



function startGame() {
 
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');

 
  if (!mediapipeReady) initMediaPipe();
  ensureAudio();

 
  showWaitingForHand();
}


function showWaitingForHand() {
  tutorialOverlay.classList.remove('hidden');
  tutorialIconEl.innerHTML   = '<i class="fa-solid fa-hand" style="animation:tutoIconFloat 1s ease-in-out infinite alternate"></i>';
  tutorialTextEl.textContent = 'HAATH DIKHAO';
  tutorialSubEl.innerHTML    = 'Apna haath camera ke saamne rakhein.<br>Jab haath detect hoga — game apne aap shuru ho jaayega!<br><br><small style="color:#ffe900">Mouse bhi kaam karta hai — canvas pe move karo</small>';
  tutorialBarFill.style.width = '0%';
  tutorialBarFill.style.transition = 'none';

  state.waitingForHand = true;
}

function startActualGame() {
  if (state.running) return;          
  state.waitingForHand = false;

 
  Object.assign(state, {
    running:       true,
    score:         0,
    health:        CFG.MAX_HEALTH,
    combo:         1,
    maxCombo:      1,
    wave:          1,
    enemies:       [],
    particles:     [],
    scorePopups:   [],
    lastShot:      0,
    lastComboHit:  0,
    spawnInterval: 1500,
    waveTimer:     Date.now(),
    enemySpeed:    1.0,
    shotsFired:    0,
    shotsHit:      0,
    shootFlash:    0,
    lockedEnemy:   null,
    aimX:          window.innerWidth  / 2,
    aimY:          window.innerHeight / 2,
    rawAimX:       window.innerWidth  / 2,
    rawAimY:       window.innerHeight / 2,
  });

  // Show game UI, hide overlays
  tutorialOverlay.classList.add('hidden');
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  camPanel.classList.remove('hidden');
  muzzleFlashEl.classList.remove('hidden');
  debugBtn.classList.remove('hidden');
  aimHint.classList.remove('hidden');
  accuracyDisplay.classList.remove('hidden');

  updateHUD();
  resizeCanvases();
  tCtx.clearRect(0, 0, trailCanvas.width, trailCanvas.height);
  startAmbient();

  if (animId) cancelAnimationFrame(animId);
  clearTimeout(spawnTimerId);

  state.lastFrameTime = performance.now();
  animId = requestAnimationFrame(gameLoop);

  // 3 enemies turant spawn — game shuru hote hi dikhengi
  spawnEnemy(); spawnEnemy(); spawnEnemy();
  scheduleSpawn();
  showWaveAnnounce(1);
}

function endGame() {
  state.running = false;
  clearTimeout(spawnTimerId);

  hud.classList.add('hidden');
  camPanel.classList.add('hidden');
  debugBtn.classList.add('hidden');
  aimHint.classList.add('hidden');
  accuracyDisplay.classList.add('hidden');
  readyBadge.classList.add('hidden');

  const acc = state.shotsFired > 0
    ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  finalScoreEl.textContent    = state.score;
  finalAccuracyEl.textContent = `${acc}%`;
  finalComboEl.textContent    = `x${state.maxCombo}`;
  finalWaveEl.textContent     = state.wave;

  gameOverScreen.classList.remove('hidden');
}

window.addEventListener('resize', resizeCanvases);
resizeCanvases();

startBtn.addEventListener('click',   startGame);
restartBtn.addEventListener('click', () => {
  state.running = false;      
  state.waitingForHand = false;
  startGame();
});

debugBtn.addEventListener('click', () => {
  state.debugMode = !state.debugMode;
  debugBtn.classList.toggle('active', state.debugMode);
  debugBtn.innerHTML = state.debugMode
    ? '<i class="fa-solid fa-bug"></i> HITBOXES ON'
    : '<i class="fa-solid fa-bug"></i> HITBOXES';
});


canvas.addEventListener('mousemove', (e) => {
  if (state.waitingForHand) {
    state.usingMouse = true;
    state.handVisible = false;
    startActualGame();
    return;
  }
  if (!state.running) return;
  state.rawAimX    = e.clientX;
  state.rawAimY    = e.clientY;
  state.handVisible = false;
  state.usingMouse  = true;
});

canvas.addEventListener('click', (e) => {
  if (state.waitingForHand) {
    state.usingMouse = true;
    startActualGame();
    return;
  }
  if (!state.running) return;
  state.rawAimX = e.clientX;
  state.rawAimY = e.clientY;
  state.usingMouse = true;
  const now = Date.now();
  if ((now - state.lastShot) > CFG.SHOOT_COOLDOWN) {
    state.isShooting = true;
    triggerShoot();
    setTimeout(() => { state.isShooting = false; }, 300);
  }
});

// ---- Touch ----
canvas.addEventListener('touchmove', (e) => {
  if (!state.running) return;
  e.preventDefault();
  const t = e.touches[0];
  state.rawAimX    = t.clientX;
  state.rawAimY    = t.clientY;
  state.usingMouse = true;
  state.handVisible = false;
}, { passive: false });

canvas.addEventListener('touchstart', (e) => {
  if (!state.running) return;
  e.preventDefault();
  const t = e.touches[0];
  state.rawAimX    = t.clientX;
  state.rawAimY    = t.clientY;
  state.usingMouse = true;
  const now = Date.now();
  if ((now - state.lastShot) > CFG.SHOOT_COOLDOWN) {
    state.isShooting = true;
    triggerShoot();
    setTimeout(() => { state.isShooting = false; }, 300);
  }
}, { passive: false });

// ---- Spacebar ----
document.addEventListener('keydown', (e) => {
  if (e.code === 'Space' && state.running) {
    e.preventDefault();
    const now = Date.now();
    if ((now - state.lastShot) > CFG.SHOOT_COOLDOWN) {
      state.isShooting = true;
      triggerShoot();
      setTimeout(() => { state.isShooting = false; }, 300);
    }
  }
  // D = toggle debug
  if (e.code === 'KeyD' && state.running) {
    debugBtn.click();
  }
});

// Hide OS cursor over game canvas
canvas.addEventListener('mouseenter', () => { if (state.running) canvas.style.cursor = 'none'; });
canvas.addEventListener('mouseleave', () => { canvas.style.cursor = ''; });

console.log('%c[Hand Strike Arena v2] Ready. Click "Enter Arena".', 'color:#00f5ff;font-weight:bold;font-size:14px');
console.log('%cTip: Press D to toggle debug hitboxes.', 'color:#ffe900;font-size:12px');