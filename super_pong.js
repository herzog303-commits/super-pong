// =============================================
// SUPER PONG  —  Code.org Game Lab
// =============================================
// Controls:
//   Player 1 (left paddle) : W = up,  S = down
//   Player 2 (right paddle): UP = up, DOWN = down
// =============================================

// ---------- CONSTANTS ----------
var CW        = 400;   // canvas width
var CH        = 400;   // canvas height
var PW        = 12;    // paddle width
var PH_BASE   = 70;    // paddle base height
var BR_BASE   = 8;     // ball base radius
var BALL_SPD  = 4;     // starting ball speed
var PAD_SPD   = 6;     // starting paddle speed
var MAX_SPD   = 14;    // hard speed cap

// ---------- GAME STATE ----------
var gState   = "menu";  // "menu" | "playing" | "tvoff" | "highscore"
var pMode    = 1;        // 1 = vs CPU,  2 = vs human
var menuSel  = 1;
var winner   = 0;

// ---------- PADDLES ----------
var p1 = {};
var p2 = {};

// ---------- BALLS ----------
var balls = [];

// ---------- PARTICLES ----------
var particles = [];

// ---------- RALLY ----------
var rally      = 0;    // bounces without scoring
var rainbowHue = 0;

// ---------- AI ----------
var aiWillMiss   = false;
var aiMissTarget = 50;   // y-position AI deliberately sprints to when missing

// ---------- PAUSE ----------
var paused   = false;

// ---------- FIRE EFFECT ----------
var fireTime = 0;   // ever-increasing counter drives pulse/flicker math

// ---------- CHEATS ----------
var cheatBounce      = false;
var cheatDubb        = false;  // P1 paddle splits into two stacked paddles
var cheatDubbPoints  = 0;      // points remaining before dubb expires
var cheatKeyBuf    = "";
var cheatMsg       = "";
var cheatMsgTimer  = 0;
var _helpTimer     = 0;   // frames to show help overlay (type "help" in-game)

// ---------- BACKGROUND MODES ----------
var bgMode       = "black"; // "black" | "night" | "day"
var bgPointsLeft = 0;       // mode lasts this many points then reverts
var stars        = [];      // static star positions for night mode
var shooters     = [];      // active shooting stars
var shootTimer   = 90;      // frames until next shooting star
var animTick     = 0;       // general frame counter for animations
var ufo          = null;    // alien UFO object for night mode

// ---------- TV-OFF EFFECT ----------
var tvFrame    = 0;
var cursorBlink = 0;

// ---------- HIGH SCORES ----------
var highScores = [];
var hsInitials = "";
var hsWinScore = 0;
var profanity  = ["ASS","FUK","SEX","DIK","CUM","FAG","NIG","KKK","SHT","FUC","PIS","TIT","FK","FU"];

// =============================================
//  COLOR HELPERS
// =============================================
function hue2rgb(p, q, t) {
  if (t < 0) t += 1;
  if (t > 1) t -= 1;
  if (t < 1/6) return p + (q - p) * 6 * t;
  if (t < 1/2) return q;
  if (t < 2/3) return p + (q - p) * (2/3 - t) * 6;
  return p;
}

function hslToRgb(h, s, l) {
  h = h / 360;
  var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  var p = 2 * l - q;
  return {
    r: Math.round(hue2rgb(p, q, h + 1/3) * 255),
    g: Math.round(hue2rgb(p, q, h)       * 255),
    b: Math.round(hue2rgb(p, q, h - 1/3) * 255)
  };
}

function rainbowFill(hueOffset) {
  var c = hslToRgb((rainbowHue + hueOffset) % 360, 1, 0.6);
  fill(c.r, c.g, c.b);
}

// =============================================
//  PADDLE HELPERS
// =============================================
function getPH(paddle) {
  // During mega-ball rally — both paddles go MASSIVE
  if (rally >= 30) return PH_BASE * 2.5;

  // Score-based adjustments
  if (paddle.score >= 30) return PH_BASE;            // ring of fire: back to normal
  if (paddle.score >= 20) return PH_BASE / 2;        // very small
  if (paddle.score >= 10) return PH_BASE * (7 / 8);  // slightly smaller
  return PH_BASE;
}

function getPS(paddle) {
  if (paddle.score >= 30) return PAD_SPD * 0.5;  // ring of fire: half speed
  if (paddle.score >= 20) return PAD_SPD * 2;    // tiny paddle: 2× speed
  return PAD_SPD;
}

// =============================================
//  ROUNDED PADDLE DRAWING
// =============================================
function drawRoundedPaddle(cx, cy, w, h) {
  // "Stadium" shape: rect body + semicircle caps
  var r = w / 2;
  noStroke();
  rect(cx - w / 2, cy - h / 2 + r, w, h - 2 * r);
  ellipse(cx, cy - h / 2 + r, w, w);
  ellipse(cx, cy + h / 2 - r, w, w);
}

// =============================================
//  PARTICLES
// =============================================
function spawnParticle(x, y, type) {
  var angle = randomNumber(0, 359) * Math.PI / 180;
  var spd   = randomNumber(5, 30) / 10;
  var life  = randomNumber(12, 30);
  var c;
  if (type === "fire") {
    c = hslToRgb(randomNumber(0, 40), 1, 0.55);
  } else {
    c = hslToRgb(randomNumber(0, 359), 1, 0.75);
  }
  particles.push({
    x: x, y: y,
    vx: Math.cos(angle) * spd,
    vy: Math.sin(angle) * spd,
    life: life, maxLife: life,
    sz: randomNumber(2, 6),
    r: c.r, g: c.g, b: c.b,
    type: type
  });
}

function updateParticles() {
  for (var i = particles.length - 1; i >= 0; i--) {
    var pt = particles[i];
    pt.x  += pt.vx;
    pt.y  += pt.vy;
    pt.vy += (pt.type === "fire") ? -0.25 : 0.12;
    pt.sz *= 0.92;
    pt.life--;
    if (pt.life <= 0 || pt.sz < 0.4) particles.splice(i, 1);
  }
}

function drawParticles() {
  noStroke();
  for (var i = 0; i < particles.length; i++) {
    var pt = particles[i];
    fill(pt.r, pt.g, pt.b);
    ellipse(pt.x, pt.y, pt.sz, pt.sz);
  }
}

// =============================================
//  INIT / RESET
// =============================================
//  AUDIO  —  Code.org Game Lab playSound() system
//  (Web Audio API is not available in Code.org's sandbox)
// =============================================
// TIP: Upload your own MP3 to your Code.org project and add the filename below!
var MUSIC_TRACKS = [
  "https://soundimage.org/wp-content/uploads/2017/03/8-Bit-Techno.mp3",
  "https://soundimage.org/wp-content/uploads/2025/10/8-Bit-Perplexion_LoFi.ogg",
  "https://soundimage.org/wp-content/uploads/2025/10/The-8-Bit-Mystery.ogg",
  "https://soundimage.org/wp-content/uploads/2025/10/The-Arcade-Spaceman.ogg"
];
var FANFARE_URL   = "https://audio.code.org/win3.mp3";
var MUSIC_URL     = MUSIC_TRACKS[0];
var _musicOn      = false;
var _soundMuted   = false;   // M key toggles this
var _lastTrackIdx = -1;      // avoid replaying same track

var SFX_UFO_URL   = "https://soundimage.org/wp-content/uploads/2016/04/Mad-Voltage.mp3";
var SFX_POINT_URL = "http://soundimage.org/wp-content/uploads/2016/04/Laser-Ricochet.mp3";
var DAY_MUSIC_URL  = "https://soundimage.org/wp-content/uploads/2014/11/Winter-Morning.mp3";
var MENU_MUSIC_URL = "https://soundimage.org/wp-content/uploads/2025/10/Candy-Catcher.ogg";
var _sfxTimer      = 0;       // frames remaining before music resumes after SFX
var _dayMusicOn    = false;   // true while day-mode music is looping
var _menuMusicOn   = false;   // true while title screen music is looping

function playSFX(url) {
  if (_soundMuted) return;
  if (_musicOn) { stopSound(MUSIC_URL); _musicOn = false; }
  stopSound(url);             // reset if it was already mid-play
  playSound(url, false);
  // brief gap (~0.8 s) added on top of estimated SFX length before music resumes
  _sfxTimer = (url === SFX_UFO_URL) ? 325 : 85;
}

function pickMusic() {
  var idx;
  do {
    idx = randomNumber(0, MUSIC_TRACKS.length - 1);
  } while (idx === _lastTrackIdx);
  _lastTrackIdx = idx;
  MUSIC_URL = MUSIC_TRACKS[idx];
}

function initAudio() {
  if (_musicOn || _soundMuted) return;
  pickMusic();
  _musicOn = true;
  playSound(MUSIC_URL, true);
}

function startMenuMusic() {
  if (_menuMusicOn || _soundMuted) return;
  _menuMusicOn = true;
  playSound(MENU_MUSIC_URL, true);
}

function stopMenuMusic() {
  if (!_menuMusicOn) return;
  _menuMusicOn = false;
  stopSound(MENU_MUSIC_URL);
}

function startDayMusic() {
  if (_soundMuted) return;
  // Pause whatever is playing
  stopSound(MUSIC_URL);
  stopSound(SFX_UFO_URL);
  _musicOn     = false;
  _sfxTimer    = 0;
  _dayMusicOn  = true;
  playSound(DAY_MUSIC_URL, true);
}

function stopDayMusic() {
  if (!_dayMusicOn) return;
  _dayMusicOn = false;
  stopSound(DAY_MUSIC_URL);
  // Resume the regular track that was playing before day mode
  if (!_soundMuted) {
    _musicOn = true;
    playSound(MUSIC_URL, true);
  }
}

function toggleMute() {
  _soundMuted = !_soundMuted;
  if (_soundMuted) {
    stopSound(MUSIC_URL);
    stopSound(DAY_MUSIC_URL);
    stopSound(MENU_MUSIC_URL);
    stopSound(SFX_UFO_URL);
    stopSound(SFX_POINT_URL);
    _musicOn     = false;
    _dayMusicOn  = false;
    _menuMusicOn = false;
    _sfxTimer    = 0;
  } else if (gState === "menu") {
    startMenuMusic();
  } else if (gState === "playing") {
    if (bgMode === "day") {
      _dayMusicOn = true;
      playSound(DAY_MUSIC_URL, true);
    } else {
      pickMusic();
      _musicOn = true;
      playSound(MUSIC_URL, true);
    }
  }
}

function fadeOutMusic(seconds) {
  _musicOn = false;
  stopSound(MUSIC_URL);
}

function stopMusic() {
  _musicOn     = false;
  _dayMusicOn  = false;
  _menuMusicOn = false;
  _sfxTimer    = 0;
  stopSound(MUSIC_URL);
  stopSound(DAY_MUSIC_URL);
  stopSound(MENU_MUSIC_URL);
  stopSound(SFX_UFO_URL);
  stopSound(SFX_POINT_URL);
}

function playWinFanfare() {
  playSound(FANFARE_URL, false);
}

// =============================================
function resetBall() {
  balls        = [];
  particles    = [];
  rally        = 0;
  aiWillMiss   = false;
  aiMissTarget = 50;

  var dir   = (randomNumber(0, 1) === 0) ? 1 : -1;
  var angle = randomNumber(-25, 25) * Math.PI / 180;
  balls.push({
    x:  200,
    y:  randomNumber(80, 320),
    vx: dir * BALL_SPD * Math.cos(angle),
    vy: BALL_SPD * Math.sin(angle),
    r:  BR_BASE,
    sideHits: 0,
    onFire: false,
    trail:  []
  });
}

function initGame() {
  p1 = { x: 20,  y: 200, score: 0, fireAngle: 0, scorched: false, scorchedTimer: 0 };
  p2 = { x: 380, y: 200, score: 0, fireAngle: 0, scorched: false, scorchedTimer: 0 };
  stopMenuMusic();   // stop title screen music
  resetBall();
  initAudio();       // start game music
  gState = "playing";
}

// =============================================
//  AI OPPONENT
// =============================================
function moveAI() {
  if (balls.length === 0) return;
  var spd = getPS(p2);

  // Find ball heading toward AI (rightward)
  var target = balls[0];
  for (var i = 1; i < balls.length; i++) {
    if (balls[i].vx > target.vx) target = balls[i];
  }

  if (!aiWillMiss) {
    var diff = target.y - p2.y;
    if (Math.abs(diff) > 3) {
      p2.y += (diff > 0 ? 1 : -1) * spd * 0.87;
    }
  } else {
    // Sprint hard to the opposite corner — guaranteed miss
    var md = aiMissTarget - p2.y;
    p2.y += (md > 0 ? 1 : -1) * Math.min(Math.abs(md), spd * 1.5);
  }
}

// =============================================
//  UPDATE PADDLES
// =============================================
function updatePaddles() {
  var s1 = getPS(p1);
  if (keyDown("w")) p1.y -= s1;
  if (keyDown("s")) p1.y += s1;

  if (pMode === 2) {
    var s2 = getPS(p2);
    if (keyDown("up"))   p2.y -= s2;
    if (keyDown("down")) p2.y += s2;
  } else {
    moveAI();
  }

  // Clamp
  var h1 = getPH(p1) / 2;
  if (p1.y < h1)      p1.y = h1;
  if (p1.y > CH - h1) p1.y = CH - h1;

  var h2 = getPH(p2) / 2;
  if (p2.y < h2)      p2.y = h2;
  if (p2.y > CH - h2) p2.y = CH - h2;
}

// =============================================
//  UPDATE BALLS
// =============================================
function updateBalls() {
  for (var i = balls.length - 1; i >= 0; i--) {
    var b = balls[i];
    b.x += b.vx;
    b.y += b.vy;

    // --- Trail particles ---
    if (rally >= 30 && randomNumber(0, 1) === 0) {
      spawnParticle(b.x, b.y, "fire");
      if (randomNumber(0, 2) === 0) spawnParticle(b.x, b.y, "star");
    } else if (rally >= 20 && randomNumber(0, 2) === 0) {
      spawnParticle(b.x, b.y, "star");
    }

    // --- Top / bottom walls ---
    if (b.y - b.r <= 0)  { b.y = b.r;       b.vy =  Math.abs(b.vy); }
    if (b.y + b.r >= CH) { b.y = CH - b.r;  b.vy = -Math.abs(b.vy); }

    // --- Mega-ball side-wall bounce (first hit only; subsequent hits score) ---
    var hitSide = false;
    if (b.r > BR_BASE) {
      if (b.x - b.r <= 0 && b.vx < 0 && b.sideHits === 0) {
        b.x  = b.r;
        b.vx = Math.abs(b.vx);
        b.sideHits++;
        hitSide = true;
      } else if (b.x + b.r >= CW && b.vx > 0 && b.sideHits === 0) {
        b.x  = CW - b.r;
        b.vx = -Math.abs(b.vx);
        b.sideHits++;
        hitSide = true;
      }
    }

    if (hitSide) continue;  // skip scoring this frame

    // --- Left paddle (p1) ---
    var ph1 = getPH(p1);
    if (b.vx < 0 &&
        b.x - b.r <= p1.x + PW / 2 &&
        b.x + b.r >= p1.x - PW / 2 &&
        b.y + b.r >= p1.y - ph1 / 2 &&
        b.y - b.r <= p1.y + ph1 / 2) {

      b.x = p1.x + PW / 2 + b.r;
      var boost1 = Math.min(1.03 + rally * 0.002, 1.10);
      b.vx = Math.min(Math.abs(b.vx) * boost1, MAX_SPD);
      b.vy = ((b.y - p1.y) / (ph1 / 2)) * b.vx * 0.7;
      // If ball was on fire when p1 blocked it, scorch p1's paddle
      if (b.onFire) { p1.scorched = true; p1.scorchedTimer = 0; }
      // Flaming paddle — ignite the ball
      b.onFire = (p1.score >= 30);
      b.trail  = [];
      rally++;
      onBounce("left");
    }

    // --- Ghost paddle (dubb cheat — stacked below p1) ---
    if (cheatDubb) {
      var p1bY  = p1.y + getPH(p1);
      if (b.vx < 0 &&
          b.x - b.r <= p1.x + PW / 2 &&
          b.x + b.r >= p1.x - PW / 2 &&
          b.y + b.r >= p1bY - ph1 / 2 &&
          b.y - b.r <= p1bY + ph1 / 2) {
        b.x = p1.x + PW / 2 + b.r;
        var boostG = Math.min(1.03 + rally * 0.002, 1.10);
        b.vx = Math.min(Math.abs(b.vx) * boostG, MAX_SPD);
        b.vy = ((b.y - p1bY) / (ph1 / 2)) * b.vx * 0.7;
        if (b.onFire) { p1.scorched = true; p1.scorchedTimer = 0; }
        b.onFire = (p1.score >= 30);
        b.trail  = [];
        rally++;
        onBounce("left");
      }
    }

    // --- Right paddle (p2) ---
    var ph2 = getPH(p2);
    if (b.vx > 0 &&
        b.x + b.r >= p2.x - PW / 2 &&
        b.x - b.r <= p2.x + PW / 2 &&
        b.y + b.r >= p2.y - ph2 / 2 &&
        b.y - b.r <= p2.y + ph2 / 2) {

      b.x = p2.x - PW / 2 - b.r;
      var boost2 = Math.min(1.03 + rally * 0.002, 1.10);
      b.vx = -(Math.min(Math.abs(b.vx) * boost2, MAX_SPD));
      b.vy = ((b.y - p2.y) / (ph2 / 2)) * Math.abs(b.vx) * 0.7;
      // If ball was on fire when p2 blocked it, scorch p2's paddle
      if (b.onFire) { p2.scorched = true; p2.scorchedTimer = 0; }
      // Flaming paddle — ignite the ball
      b.onFire = (p2.score >= 30);
      b.trail  = [];
      rally++;
      onBounce("right");
    }

    // --- Scoring ---
    if (b.x < -b.r) {
      // Cheat 2: bounce back P1's misses at 3x speed
      if (cheatBounce) {
        b.x  = b.r;
        b.vx = Math.min(Math.abs(b.vx) * 3, MAX_SPD * 1.5);
        b.vy = b.vy * 1.5;
        cheatBounce = false;  // one save per activation
        cheatMsg = "SAVED!";
        cheatMsgTimer = 60;
      } else {
        p2.score++;
        p2.scorched = false;
        onPointScored();
        checkWin(2);
        if (gState === "playing") resetBall();
        return;
      }
    }
    if (b.x > CW + b.r) {
      p1.score++;
      p1.scorched = false;
      cheatBounce = false;
      onPointScored();
      checkWin(1);
      if (gState === "playing") resetBall();
      return;
    }
  }
}

// =============================================
//  ON BOUNCE
// =============================================
function onPointScored() {
  if (!_soundMuted) playSound(SFX_POINT_URL, false);   // plays over the music
  if (bgMode !== "black") {
    bgPointsLeft--;
    if (bgMode === "night") {
      // UFO: enters on point 2 (3 left), drifts on point 3 (2 left), zooms away on point 4 (1 left)
      if (bgPointsLeft === 3 && !ufo) {
        ufo = {
          x: randomNumber(90, 310), y: -55,
          vx: 0, vy: 1.4,
          driftVx: 1.2,
          state: "entering",
          hoverY: 65,
          angle: 0, pulse: 0
        };
        playSFX(SFX_UFO_URL);   // UFO arrival — overrides the point SFX
      } else if (bgPointsLeft === 2 && ufo) {
        ufo.state = "drifting";
      } else if (bgPointsLeft === 1 && ufo) {
        ufo.state = "exiting";
        ufo.vx = ufo.x > 200 ? 10 : -10;
        ufo.vy = -8;
      }
    }
    if (bgPointsLeft <= 0) {
      if (bgMode === "day") stopDayMusic();
      bgMode = "black";
      ufo    = null;
    }
  }
  if (cheatDubb) {
    cheatDubbPoints--;
    if (cheatDubbPoints <= 0) cheatDubb = false;
  }
}

function onBounce(side) {
  // Rally 30 → split into 3 mega balls
  if (rally === 30 && balls.length === 1) {
    var orig = balls[0];
    var spd  = Math.sqrt(orig.vx * orig.vx + orig.vy * orig.vy);
    var dir  = orig.vx > 0 ? 1 : -1;
    balls    = [];
    for (var k = 0; k < 3; k++) {
      var spread = (k - 1) * 22 * Math.PI / 180;
      balls.push({
        x:  orig.x,
        y:  orig.y + (k - 1) * 22,
        vx: dir * spd * Math.cos(spread),
        vy: spd * Math.sin(spread) + orig.vy * 0.25,
        r:  BR_BASE * 2,
        sideHits: 0,
        onFire: orig.onFire,
        trail:  []
      });
    }
  }

  // AI miss: decided when ball leaves the left paddle toward AI.
  // Only rolls when not already committed to a miss, so the flag
  // can't be overwritten by a subsequent left-bounce before AI acts.
  if (pMode === 1) {
    if (side === "left" && !aiWillMiss) {
      if (randomNumber(1, 25) === 1) {
        aiWillMiss = true;
        // Pick the opposite corner from the ball so the miss is certain
        aiMissTarget = balls[0].y < CH / 2 ? CH - 30 : 30;
      }
    }
    if (side === "right") {
      aiWillMiss = false;   // AI made contact — clear miss flag
    }
  }
}

// =============================================
//  WIN CHECK  →  start TV-off transition
// =============================================
function checkWin(scorerNum) {
  var sc = scorerNum === 1 ? p1.score : p2.score;
  if (sc >= 50) {
    winner     = scorerNum;
    hsWinScore = sc;
    // CPU auto-enter initials
    if (pMode === 1 && scorerNum === 2) {
      hsInitials = "CPU";
    } else {
      hsInitials = "";
    }
    fadeOutMusic(0.6);   // music fades as TV turns off
    playWinFanfare();    // victory jingle plays over the fade
    tvFrame     = 0;
    cursorBlink = 0;
    gState      = "tvoff";
  }
}

// =============================================
//  TV-OFF EFFECT
// =============================================
function drawTVOff() {
  background("black");
  var f = tvFrame;

  if (f < 40) {
    // Phase 1 — vertical compression to a horizontal band
    var progress = f / 40;          // 0 → 1
    var bandH    = Math.max(2, CH * (1 - progress));
    var bandY    = (CH - bandH) / 2;

    fill(215, 215, 215);
    rect(0, bandY, CW, bandH);

    // Scanlines for CRT look
    fill(0, 0, 0);
    var y = bandY;
    while (y < bandY + bandH) {
      rect(0, y, CW, 1);
      y += 3;
    }

  } else if (f < 60) {
    // Phase 2 — bright line shrinking to nothing
    var t    = (f - 40) / 20;
    var lnH  = Math.max(1, 7 * (1 - t));
    fill(255, 255, 255);
    rect(0, CH / 2 - lnH / 2, CW, lnH);

  } else if (f < 80) {
    // Phase 3 — shrink to a dot
    var t2   = (f - 60) / 20;
    var dotW = Math.max(1, CW * (1 - t2));
    fill(255, 255, 220);
    ellipse(CW / 2, CH / 2, dotW, 3);

  } else {
    // Phase 4 — black screen + blinking green cursor
    cursorBlink++;
    if (cursorBlink % 50 < 25) {
      fill(0, 255, 0);
      textSize(20);
      textAlign("left");
      text("_", CW / 2 - 6, CH / 2 + 8);
    }
  }

  tvFrame++;

  // ENTER / SPACE skips after animation is done
  if (f >= 80 && (keyWentDown("enter") || keyWentDown("space"))) {
    gState = "highscore";
  }
  // Auto-advance after ~8 seconds of blinking
  if (f >= 320) {
    gState = "highscore";
  }
}

// =============================================
//  DRAW — BACKGROUND
// =============================================
// =============================================
//  BACKGROUND — router
// =============================================
function drawBG() {
  animTick++;
  if      (bgMode === "night") drawNightBG();
  else if (bgMode === "day")   drawDayBG();
  else                         drawBlackBG();
}

function drawBlackBG() {
  background("black");
  stroke(55, 55, 55);
  strokeWeight(2);
  var y = 8;
  while (y < CH) { line(200, y, 200, y + 12); y += 22; }
  noStroke();
}

// ---- NIGHT ----
function genStars() {
  stars = [];
  for (var i = 0; i < 90; i++) {
    stars.push({
      x: randomNumber(0, 400),
      y: randomNumber(0, 360),
      sz: randomNumber(1, 3),
      twinkle: randomNumber(0, 200)
    });
  }
  shooters  = [];
  shootTimer = 60;
  ufo = null;
}

// ---- UFO ----
function updateAndDrawUFO() {
  if (!ufo) return;
  ufo.angle = (ufo.angle + 3) % 360;
  ufo.pulse += 0.1;

  if (ufo.state === "entering") {
    ufo.y += ufo.vy;
    if (ufo.y >= ufo.hoverY) { ufo.y = ufo.hoverY; ufo.state = "hovering"; }
  } else if (ufo.state === "hovering") {
    // Gentle vertical bob
    ufo.y = ufo.hoverY + Math.sin(ufo.pulse) * 4;
  } else if (ufo.state === "drifting") {
    // Drift sideways while bobbing
    ufo.x += ufo.driftVx;
    ufo.y = ufo.hoverY + Math.sin(ufo.pulse) * 6;
    if (ufo.x > 320) { ufo.x = 320; ufo.driftVx = -Math.abs(ufo.driftVx); }
    if (ufo.x < 80)  { ufo.x = 80;  ufo.driftVx =  Math.abs(ufo.driftVx); }
  } else if (ufo.state === "exiting") {
    ufo.x += ufo.vx;
    ufo.y += ufo.vy;
    // Accelerate zoom
    ufo.vx *= 1.06;
    ufo.vy *= 1.06;
    if (ufo.y < -80 || ufo.x < -80 || ufo.x > 480) { ufo = null; return; }
  }

  var ux = ufo.x;
  var uy = ufo.y;

  // Tractor beam (hovering/drifting)
  if (ufo.state === "hovering" || ufo.state === "drifting") {
    var ba = Math.round(30 + 25 * Math.abs(Math.sin(ufo.pulse)));
    noStroke();
    for (var b = 0; b < 7; b++) {
      var bw = 10 + b * 7;
      fill(80, 255, 80, ba - b * 3);
      rect(ux - bw / 2, uy + 12 + b * 8, bw, 8);
    }
  }

  // Outer glow
  noStroke();
  fill(120, 220, 120, 50);
  ellipse(ux, uy, 64, 22);

  // Main saucer body
  fill(150, 155, 175);
  ellipse(ux, uy, 52, 15);

  // Dome
  fill(170, 230, 210);
  ellipse(ux, uy - 9, 28, 20);
  // Dome highlight
  fill(220, 255, 240, 180);
  ellipse(ux - 4, uy - 13, 8, 6);

  // Rotating lights around rim
  for (var k = 0; k < 6; k++) {
    var la = (ufo.angle + k * 60) * Math.PI / 180;
    var lx = ux + 23 * Math.cos(la);
    var ly = uy + 5 * Math.sin(la);
    var lc = hslToRgb((k * 60 + animTick * 6) % 360, 1, 0.7);
    fill(lc.r, lc.g, lc.b);
    ellipse(lx, ly, 5, 5);
  }
}

function drawNightBG() {
  background(8, 8, 28);
  noStroke();

  // Stars with twinkle
  for (var i = 0; i < stars.length; i++) {
    var s = stars[i];
    var tw = 0.6 + 0.4 * Math.abs(Math.sin((animTick + s.twinkle) * 0.03));
    var br = Math.round(200 * tw);
    fill(br, br, Math.min(255, br + 40));
    ellipse(s.x, s.y, s.sz, s.sz);
  }

  // Shooting stars
  shootTimer--;
  if (shootTimer <= 0) {
    shooters.push({
      x: randomNumber(10, 300), y: randomNumber(5, 120),
      vx: randomNumber(5, 9), vy: randomNumber(2, 5),
      life: randomNumber(30, 55), maxLife: 50,
      trail: []
    });
    shootTimer = randomNumber(80, 220);
  }
  for (var j = shooters.length - 1; j >= 0; j--) {
    var sh = shooters[j];
    sh.trail.unshift({x: sh.x, y: sh.y});
    if (sh.trail.length > 14) sh.trail.pop();
    sh.x += sh.vx;  sh.y += sh.vy;  sh.life--;
    if (sh.life <= 0 || sh.x > 430 || sh.y > 430) { shooters.splice(j, 1); continue; }
    // Draw trail
    for (var t = 0; t < sh.trail.length - 1; t++) {
      var pct = 1 - t / sh.trail.length;
      var wb  = Math.round(255 * pct * (sh.life / sh.maxLife));
      stroke(wb, wb, wb);
      strokeWeight(Math.max(0.5, pct * 2.5));
      line(sh.trail[t].x, sh.trail[t].y, sh.trail[t+1].x, sh.trail[t+1].y);
    }
    noStroke();
    fill(255, 255, 255);
    ellipse(sh.x, sh.y, 3, 3);
  }

  // UFO (appears on point 3, zooms away on point 4)
  updateAndDrawUFO();

  // Subtle center line
  stroke(30, 30, 70);
  strokeWeight(2);
  var y = 8;
  while (y < CH) { line(200, y, 200, y + 12); y += 22; }
  noStroke();
}

// ---- DAY ----
function drawDayBG() {
  var progress    = (5 - bgPointsLeft) / 5;          // 0=dawn → 0.5=noon → 1=dusk
  var heightFactor = 1 - 4 * (progress - 0.5) * (progress - 0.5); // 0→1→0

  // Sky colour: orange at dawn/dusk, blue at noon
  var skyR = Math.round(255 + heightFactor * (80  - 255));
  var skyG = Math.round(140 + heightFactor * (170 - 140));
  var skyB = Math.round(50  + heightFactor * (255 - 50));
  fill(skyR, skyG, skyB);
  noStroke();
  rect(0, 0, CW, CH - 68);

  // Grass
  fill(45, 140, 45);
  rect(0, CH - 68, CW, 68);
  fill(65, 175, 55);
  rect(0, CH - 68, CW, 9);

  // Sun arc
  var sunX = 30 + progress * 340;
  var sunY = 320 - 275 * heightFactor;
  var sunR = 255;
  var sunG = Math.round(130 + heightFactor * 125);
  var sunB = Math.round(heightFactor * 50);

  // Glow rings
  fill(sunR, sunG, sunB, 45);  ellipse(sunX, sunY, 58, 58);
  fill(sunR, sunG, sunB, 80);  ellipse(sunX, sunY, 42, 42);
  fill(sunR, sunG, sunB);      ellipse(sunX, sunY, 28, 28);

  // Clouds (drift slowly using animTick)
  fill(255, 255, 255);
  var cx1 = ((70 + animTick * 0.12) % 460) - 60;
  ellipse(cx1,      75, 52, 24); ellipse(cx1 + 22, 67, 40, 28); ellipse(cx1 - 18, 68, 36, 22);

  var cx2 = ((240 + animTick * 0.07) % 500) - 60;
  ellipse(cx2,      105, 62, 26); ellipse(cx2 + 26, 97, 46, 30); ellipse(cx2 - 22, 98, 40, 24);

  // Centre line (dark on grass, lighter in sky)
  stroke(0, 90, 0);
  strokeWeight(2);
  var y = 8;
  while (y < CH) { line(200, y, 200, y + 12); y += 22; }
  noStroke();
}

// =============================================
//  DRAW — PADDLES
// =============================================
function drawPaddle(pad) {
  var ph = getPH(pad);

  // Ring of fire for 30+ score
  if (pad.score >= 30) {
    pad.fireAngle = (pad.fireAngle + 7) % 360;
    noStroke();
    for (var k = 0; k < 10; k++) {
      var ang = (pad.fireAngle + k * 36) * Math.PI / 180;
      var fx  = pad.x + 15 * Math.cos(ang);
      var fy  = pad.y + (ph / 2 + 5) * Math.sin(ang);
      var fc  = hslToRgb(randomNumber(0, 45), 1, 0.55);
      fill(fc.r, fc.g, fc.b);
      ellipse(fx, fy, 9, 9);
    }
  }

  // Scorched paddle — slow red blink until they score
  if (pad.scorched) {
    pad.scorchedTimer++;
    // Full cycle every 50 frames; bright red → dark red
    var pulse = Math.abs(Math.sin(pad.scorchedTimer * 0.063));
    var rr = Math.round(120 + pulse * 135);
    fill(rr, 0, 0);
  } else {
    fill(255, 255, 255);
  }
  noStroke();
  drawRoundedPaddle(pad.x, pad.y, PW, ph);
}

// =============================================
//  DRAW — BALLS
// =============================================
function drawBalls() {
  rainbowHue = (rainbowHue + 5) % 360;

  for (var i = 0; i < balls.length; i++) {
    var b = balls[i];

    // --- Record flame trail ---
    if (b.onFire) {
      b.trail.unshift({x: b.x, y: b.y});
      if (b.trail.length > 16) b.trail.pop();
    }

    // --- Draw flame trail (flickering, pulsing fire) ---
    if (b.onFire && b.trail.length > 1) {
      fireTime++;
      for (var t = 0; t < b.trail.length - 1; t++) {
        var pct = t / (b.trail.length - 1); // 0 = near ball, 1 = oldest tail

        // Hue: white-yellow at head → orange → deep red at tail, with flicker
        var hue = randomNumber(0, Math.round(50 * (1 - pct)));
        // Brightness pulses and flickers — older segments dimmer and more random
        var baseLum = 0.7 - pct * 0.45;
        var flicker = (randomNumber(0, 30) - 15) / 100;  // ±0.15 random jump
        var pulse   = 0.12 * Math.sin(fireTime * 0.25 + t * 1.1); // slow wave
        var lum     = Math.max(0.15, Math.min(0.85, baseLum + flicker + pulse));

        var fc = hslToRgb(hue, 1, lum);

        // Stroke weight pulses and randomly jitters — thicker near ball
        var baseW = (1 - pct) * b.r * 1.6;
        var wPulse = 0.3 * Math.sin(fireTime * 0.4 + t * 0.7);
        var sw = Math.max(1, baseW + wPulse + randomNumber(-1, 1));

        stroke(fc.r, fc.g, fc.b);
        strokeWeight(sw);

        // Turbulence: older segments wander off-axis more
        var jx = randomNumber(-3, 3) * pct;
        var jy = randomNumber(-4, 4) * pct;
        line(b.trail[t].x + jx,     b.trail[t].y + jy,
             b.trail[t+1].x + jx,   b.trail[t+1].y + jy);

        // Occasional ember spark shooting off the trail
        if (pct > 0.2 && randomNumber(0, 18) === 0) {
          spawnParticle(b.trail[t].x + jx, b.trail[t].y + jy, "fire");
        }
      }
      noStroke();
    }

    // --- Draw ball ---
    noStroke();
    if (rally >= 10) {
      rainbowFill((i * 120) % 360);
    } else {
      fill(255, 255, 255);
    }
    ellipse(b.x, b.y, b.r * 2, b.r * 2);
  }
}

// =============================================
//  DRAW — HUD
// =============================================
// =============================================
//  CHEAT CODES  (type during gameplay)
//  "CHEAT" → P1 +30 points
//  "TURBO" → next P1 miss bounces back at 3× speed
// =============================================
function checkCheatCodes() {
  if (keyWentDown("m")) toggleMute();
  var keys = "abcdefghijklmnopqrstuvwxyz";
  for (var k = 0; k < keys.length; k++) {
    if (keyWentDown(keys[k])) {
      cheatKeyBuf += keys[k];
      if (cheatKeyBuf.length > 8) {
        cheatKeyBuf = cheatKeyBuf.slice(cheatKeyBuf.length - 8);
      }
    }
  }

  // "cheat" → P1 +30 points
  if (cheatKeyBuf.slice(-5) === "cheat") {
    p1.score += 10;
    cheatKeyBuf = "";
    cheatMsg = "+10 POINTS!";
    cheatMsgTimer = 90;
  }

  // "turbo" → bounce-back shield
  if (cheatKeyBuf.slice(-5) === "turbo") {
    cheatBounce = true;
    cheatKeyBuf = "";
    cheatMsg = "TURBO SHIELD ON!";
    cheatMsgTimer = 90;
  }

  // "dubb" → P1 paddle splits into two stacked paddles
  if (cheatKeyBuf.slice(-4) === "dubb") {
    cheatDubb       = true;
    cheatDubbPoints = 3;
    cheatKeyBuf = "";
    cheatMsg = "DOUBLE PADDLE!";
    cheatMsgTimer = 90;
  }

  // "night" → starry night background for 5 points
  if (cheatKeyBuf.slice(-5) === "night") {
    bgMode       = "night";
    bgPointsLeft = 5;
    genStars();
    cheatKeyBuf = "";
    cheatMsg = "NIGHT MODE!";
    cheatMsgTimer = 90;
  }

  // "help" → show command list overlay
  if (cheatKeyBuf.slice(-4) === "help") {
    _helpTimer  = 300;   // show for ~10 seconds
    cheatKeyBuf = "";
  }

  // "day" → daytime background for 5 points
  if (cheatKeyBuf.slice(-3) === "day") {
    bgMode       = "day";
    bgPointsLeft = 5;
    cheatKeyBuf  = "";
    cheatMsg     = "DAY MODE!";
    cheatMsgTimer = 90;
    startDayMusic();
  }
}

// Ghost paddle for "dubb" cheat — ice-blue, stacked below p1
function drawGhostPaddle() {
  var ph   = getPH(p1);
  var p1bY = p1.y + ph;

  // Mirror p1's fire ring if applicable
  if (p1.score >= 30) {
    var fa = (p1.fireAngle + 180) % 360;
    noStroke();
    for (var k = 0; k < 10; k++) {
      var ang = (fa + k * 36) * Math.PI / 180;
      var fx  = p1.x + 15 * Math.cos(ang);
      var fy  = p1bY + (ph / 2 + 5) * Math.sin(ang);
      var fc  = hslToRgb(randomNumber(0, 45), 1, 0.55);
      fill(fc.r, fc.g, fc.b);
      ellipse(fx, fy, 9, 9);
    }
  }

  // Mario star pulse — rapid rainbow cycle like invincibility
  var starHue = (animTick * 18) % 360;
  var sc = hslToRgb(starHue, 1, 0.65);
  fill(sc.r, sc.g, sc.b);
  noStroke();
  drawRoundedPaddle(p1.x, p1bY, PW, ph);
}

function drawHUD() {
  fill(255, 255, 255);
  textSize(28);
  textAlign("center");
  text(p1.score, 100, 35);
  text(p2.score, 300, 35);

  fill(160, 160, 160);
  textSize(11);
  text("P1", 100, 52);
  text(pMode === 1 ? "CPU" : "P2", 300, 52);

  if (rally >= 10) {
    var lc = hslToRgb(rainbowHue, 1, 0.65);
    fill(lc.r, lc.g, lc.b);
    textSize(12);
    if (rally >= 30) {
      text("MEGA RALLY!  x" + rally, 200, 387);
    } else if (rally >= 20) {
      text("HOT STREAK!  x" + rally, 200, 387);
    } else {
      text("RALLY  x" + rally, 200, 387);
    }
  }

  // Mute indicator
  if (_soundMuted) {
    fill(180, 80, 80);
    textSize(10);
    text("MUTED (M)", 200, 15);
  }

  // Turbo shield indicator
  if (cheatBounce) {
    var sc = hslToRgb((rainbowHue * 2) % 360, 1, 0.65);
    fill(sc.r, sc.g, sc.b);
    textSize(10);
    text("TURBO SHIELD", 60, 390);
  }

  // Cheat flash message
  if (cheatMsgTimer > 0) {
    cheatMsgTimer--;
    var alpha = cheatMsgTimer / 90;
    var mc = hslToRgb(55, 1, 0.6);
    fill(mc.r, mc.g, mc.b);
    textSize(20);
    text(cheatMsg, 200, 210);
  }

  // Help overlay (type "help" in-game)
  if (_helpTimer > 0) {
    _helpTimer--;
    fill(0, 0, 0, 200);
    rect(60, 60, 280, 280);
    fill(255, 220, 0);
    textSize(14);
    text("COMMANDS", 200, 85);
    fill(200, 200, 200);
    textSize(11);
    var hy = 110;
    var lines = [
      "P         pause / unpause",
      "M         mute / unmute",
      "",
      "Type during play:",
      "cheat     +10 pts for P1",
      "turbo     bounce-back shield",
      "dubb      double paddle (3 pts)",
      "night     starry night mode",
      "day       daytime mode",
      "help      show this screen"
    ];
    for (var li = 0; li < lines.length; li++) {
      if (lines[li] === "") { hy += 8; continue; }
      text(lines[li], 200, hy);
      hy += 16;
    }
  }
}

// =============================================
//  SCREEN — MENU
// =============================================
function drawMenu() {
  background("black");
  rainbowHue = (rainbowHue + 2) % 360;

  var tc = hslToRgb(rainbowHue, 1, 0.65);
  fill(tc.r, tc.g, tc.b);
  textSize(42);
  textAlign("center");
  text("SUPER PONG", 200, 100);

  textSize(20);
  fill(menuSel === 1 ? color(255, 220, 0) : color(200, 200, 200));
  text("1 Player  (vs CPU)", 200, 185);

  fill(menuSel === 2 ? color(255, 220, 0) : color(200, 200, 200));
  text("2 Players", 200, 222);

  fill(120, 120, 120);
  textSize(13);
  text("W / S  moves left paddle", 200, 280);
  text("UP / DOWN  moves right paddle", 200, 298);

  fill(255, 255, 100);
  textSize(15);
  text("Press ENTER to start", 200, 343);

  if (highScores.length > 0) {
    fill(140, 140, 140);
    textSize(12);
    text("-- BEST SCORES --", 200, 370);
    for (var i = 0; i < Math.min(3, highScores.length); i++) {
      text(highScores[i].name + "   " + highScores[i].score, 200, 385 + i * 15);
    }
  }

  // Start title music on first interaction (browser needs a user gesture for audio)
  if (keyWentDown("w") || keyWentDown("up") || keyWentDown("s") || keyWentDown("down") || keyWentDown("enter")) {
    startMenuMusic();
  }
  if (keyWentDown("w") || keyWentDown("up"))   menuSel = 1;
  if (keyWentDown("s") || keyWentDown("down")) menuSel = 2;
  if (keyWentDown("enter")) {
    pMode = menuSel;
    initGame();
  }
}

// =============================================
//  SCREEN — HIGH SCORE ENTRY
// =============================================
function drawHighScore() {
  background("black");
  rainbowHue = (rainbowHue + 3) % 360;

  var tc = hslToRgb(rainbowHue, 1, 0.65);
  fill(tc.r, tc.g, tc.b);
  textSize(34);
  textAlign("center");
  text("WINNER!", 200, 70);

  fill(255, 255, 255);
  textSize(17);
  var wName = winner === 1 ? "Player 1" : (pMode === 1 ? "CPU" : "Player 2");
  text(wName + " wins with " + hsWinScore + " pts!", 200, 108);

  // Auto-save CPU score silently
  if (pMode === 1 && winner === 2 && hsInitials === "CPU") {
    saveScore();
    return;
  }

  fill(200, 200, 200);
  textSize(15);
  text("Enter your initials (3 letters):", 200, 150);

  fill(255, 220, 0);
  textSize(44);
  var display = hsInitials;
  while (display.length < 3) display += "_";  // always show 3 slots
  text(display, 200, 210);

  fill(140, 140, 140);
  textSize(12);
  text("Type A-Z    BACKSPACE to delete", 200, 248);

  if (hsInitials.length >= 2) {
    fill(100, 255, 100);
    textSize(14);
    text("Press ENTER to save", 200, 270);
  }

  // Existing scores
  if (highScores.length > 0) {
    fill(160, 160, 160);
    textSize(13);
    text("-- TOP SCORES --", 200, 298);
    for (var j = 0; j < Math.min(5, highScores.length); j++) {
      if (j === 0) fill(255, 215, 0); else fill(190, 190, 190);
      textSize(12);
      text((j + 1) + ".  " + highScores[j].name + "   " + highScores[j].score, 200, 316 + j * 16);
    }
  }

  // Keyboard input
  var keys = "abcdefghijklmnopqrstuvwxyz";
  for (var k = 0; k < keys.length; k++) {
    if (keyWentDown(keys[k]) && hsInitials.length < 3) {
      hsInitials += keys[k].toUpperCase();
    }
  }
  if (keyWentDown("backspace") && hsInitials.length > 0) {
    hsInitials = hsInitials.slice(0, -1);
  }
  if (keyWentDown("enter") && hsInitials.length >= 2) {
    saveScore();
  }
}

function saveScore() {
  var blocked = false;
  for (var m = 0; m < profanity.length; m++) {
    if (hsInitials === profanity[m]) { blocked = true; break; }
  }
  if (!blocked) {
    highScores.push({ name: hsInitials, score: hsWinScore });
    highScores.sort(function(a, b) { return b.score - a.score; });
    if (highScores.length > 10) highScores.length = 10;
  }
  hsInitials = "";
  gState = "menu";
}

// =============================================
//  MAIN DRAW LOOP
// =============================================
function draw() {
  if (gState === "menu") {
    drawMenu();
    return;
  }

  if (gState === "tvoff") {
    drawTVOff();
    return;
  }

  if (gState === "highscore") {
    drawHighScore();
    return;
  }

  // ---- PLAYING ----
  // Pause toggle — P key  (Mute M is handled in checkCheatCodes to avoid double-fire)
  if (keyWentDown("p")) paused = !paused;

  if (paused) {
    checkCheatCodes();   // cheats still work while paused
    // Redraw frozen scene without any updates
    drawBG();
    drawParticles();
    drawBalls();
    drawPaddle(p1);
    if (cheatDubb) drawGhostPaddle();
    drawPaddle(p2);
    drawHUD();
    // Dark overlay
    fill(0, 0, 0, 160);
    rect(0, 0, CW, CH);
    // PAUSED text
    fill(255, 255, 255);
    textSize(48);
    textAlign("center");
    text("PAUSED", 200, 185);
    fill(160, 160, 160);
    textSize(15);
    text("Press P to resume", 200, 225);
    return;
  }

  // SFX timer — counts down after a sound effect; restarts music when done
  if (_sfxTimer > 0) {
    _sfxTimer--;
    if (_sfxTimer === 0 && !_soundMuted) {
      _musicOn = true;
      playSound(MUSIC_URL, true);
    }
  }
  checkCheatCodes();
  drawBG();               // also calls updateAndDrawUFO() internally
  updateParticles();
  drawParticles();
  updatePaddles();
  updateBalls();
  drawBalls();
  drawPaddle(p1);
  if (cheatDubb) drawGhostPaddle();
  drawPaddle(p2);
  drawHUD();
}
