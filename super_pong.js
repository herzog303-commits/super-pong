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
// How good the computer player is. Change these to make it easier or harder.
var AI_SEE_X     = 200;  // it only starts chasing once the ball crosses this line coming toward it
var AI_SPEED     = 0.60; // how much of its full paddle speed it uses (1 = all of it)
var AI_WOBBLE    = 0.85; // how far off the middle of its paddle it aims (0 = perfect, 1 = the very edge)
var AI_MISS_ODDS = 10;   // it gives up on 1 shot in this many
var aiAim        = 0;    // this shot's aiming mistake, in pixels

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

// ---------- GRAPHICS ERAS ----------
// The game starts out looking old and gets better looking as you play.
// Every ERA_SCORE points the leader scores, the graphics move up one era.
var ERA_NAMES  = ["8-BIT", "16-BIT", "32-BIT", "HD", "4K"];
var ERA_SCORE  = 10;
var era        = 0;     // 0 = how the game always looked ... 4 = 4K
var eraFlash   = 0;     // frames left of the "GRAPHICS UPGRADE" banner
var FONT_PLAIN = "sans-serif";
var FONT_PIXEL = "Press Start 2P";   // chunky arcade letters
var FONT_SLEEK = "Orbitron";         // smooth modern letters
var P1_COL     = { r: 60,  g: 220, b: 255 };  // player 1 is cyan from 16-BIT on
var P2_COL     = { r: 255, g: 90,  b: 170 };  // player 2 is pink
var rings      = [];    // shockwave rings when the ball hits a paddle (HD and 4K)
var dust       = [];    // floating specks of light in the 4K background
var menuTick   = 0;
var menuBall   = { x: 60, y: 120, vx: 3.1, vy: 2.2, trail: [] };

// ---------- TOUCH SCREEN ----------
// Drag a finger on your side of the screen to move your paddle.
// (With one player, anywhere on the screen works.) Taps press the buttons.
var touchMode = false;   // turns on after the first tap or click
var KEY_ROWS  = ["ABCDEFGHI", "JKLMNOPQR", "STUVWXYZ<"];   // on-screen letters; < deletes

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
//  TOUCH HELPERS
// =============================================
// Every finger (or the held mouse button) on the screen right now
function pointers() {
  if (typeof touches !== "undefined" && touches.length > 0) return touches;
  if (mouseDown("leftButton")) return [{ x: mouseX, y: mouseY }];
  return [];
}

// Was this box tapped or clicked on this frame?
function tapped(x, y, w, h) {
  return mouseWentDown("leftButton") &&
         mouseX >= x && mouseX <= x + w && mouseY >= y && mouseY <= y + h;
}

function tappedAnywhere() {
  return mouseWentDown("leftButton");
}

// Slide a paddle toward a finger, no faster than the paddle is allowed to go
function slideToward(pad, targetY, spd) {
  var d = targetY - pad.y;
  if (Math.abs(d) <= spd) pad.y = targetY;
  else pad.y += (d > 0 ? 1 : -1) * spd;
}

// The small pause button at the top of the screen (touch only)
function overPauseButton(x, y) {
  return x >= 170 && x <= 230 && y <= 34;
}

function drawPauseButton() {
  if (!touchMode) return;
  noStroke();
  fill(255, 255, 255, 40);
  rect(186, 5, 28, 22, 6);
  fill(255, 255, 255, 190);
  rect(194, 10, 4, 12); rect(202, 10, 4, 12);
}

// =============================================
//  GRAPHICS ERA HELPERS
// =============================================
function setFont(name) {
  if (typeof textFont === "function") textFont(name);
}

// Which era should the graphics be in right now?
function getEra() {
  var best = Math.max(p1.score, p2.score);
  return Math.min(ERA_NAMES.length - 1, Math.floor(best / ERA_SCORE));
}

// The letters get better too: plain, then arcade, then sleek
function eraFont() {
  if (era === 0) return FONT_PLAIN;
  if (era <= 2)  return FONT_PIXEL;
  return FONT_SLEEK;
}

// Words with a soft glow behind them (used in HD and 4K)
function glowText(words, x, y, c, strength) {
  fill(c.r, c.g, c.b, strength);
  text(words, x - 2, y); text(words, x + 2, y);
  text(words, x, y - 2); text(words, x, y + 2);
  fill(c.r, c.g, c.b);
  text(words, x, y);
}

function updateEra() {
  var now = getEra();
  if (now > era) eraFlash = 75;
  era = now;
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
  aiAim        = 0;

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
  era = 0; eraFlash = 0; rings = [];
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
    if (target.vx > 0 && target.x > AI_SEE_X) {
      // The ball is coming and close enough to see: chase it, with this shot's aiming mistake
      var diff = target.y + aiAim - p2.y;
      if (Math.abs(diff) > 3) {
        p2.y += (diff > 0 ? 1 : -1) * Math.min(Math.abs(diff), spd * AI_SPEED);
      }
    } else {
      // The ball is going away or still far off: wander back toward the middle
      var home = CH / 2 - p2.y;
      if (Math.abs(home) > 3) p2.y += (home > 0 ? 1 : -1) * spd * 0.3;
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

  // Touch: each finger moves the paddle on its side of the screen
  var ps = pointers();
  for (var f = 0; f < ps.length; f++) {
    if (overPauseButton(ps[f].x, ps[f].y)) continue;
    if (pMode === 1 || ps[f].x < CW / 2) slideToward(p1, ps[f].y, s1);
    else slideToward(p2, ps[f].y, getPS(p2));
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
  // HD and 4K: a ring of light where the ball hit the paddle
  if (era >= 3 && balls.length > 0) {
    var hit = balls[0];
    for (var h = 1; h < balls.length; h++) {
      if (side === "left"  && balls[h].x < hit.x) hit = balls[h];
      if (side === "right" && balls[h].x > hit.x) hit = balls[h];
    }
    rings.push({ x: hit.x, y: hit.y, life: 14 });
  }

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
    if (side === "left") {
      // A new aiming mistake for each shot coming at the computer
      aiAim = (randomNumber(-100, 100) / 100) * AI_WOBBLE * getPH(p2) / 2;
    }
    if (side === "left" && !aiWillMiss) {
      if (randomNumber(1, AI_MISS_ODDS) === 1) {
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

  // ENTER / SPACE / a tap skips after animation is done
  if (f >= 80 && (keyWentDown("enter") || keyWentDown("space") || tappedAnywhere())) {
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
  if (era >= 1) { drawEraBG(); return; }
  background("black");
  stroke(55, 55, 55);
  strokeWeight(2);
  var y = 8;
  while (y < CH) { line(200, y, 200, y + 12); y += 22; }
  noStroke();
}

// A sky that fades from one colour at the top to another at the bottom.
// Big steps look blocky (32-BIT); small steps look smooth (HD, 4K).
function fadeBG(step, r1, g1, b1, r2, g2, b2) {
  noStroke();
  for (var y = 0; y < CH; y += step) {
    var t = y / CH;
    fill(Math.round(r1 + (r2 - r1) * t), Math.round(g1 + (g2 - g1) * t), Math.round(b1 + (b2 - b1) * t));
    rect(0, y, CW, step);
  }
}

// The court for 16-BIT, 32-BIT, HD and 4K
function drawEraBG() {
  var y;
  noStroke();

  if (era === 1) {
    // 16-BIT: flat colour and chunky blocks
    background(10, 12, 46);
    fill(40, 56, 150);
    rect(0, 0, CW, 4); rect(0, CH - 4, CW, 4);
    fill(70, 92, 210);
    y = 8;
    while (y < CH) { rect(197, y, 6, 12); y += 22; }
    return;
  }

  if (era === 2) {
    // 32-BIT: a blocky colour fade and shaded blocks
    fadeBG(16, 34, 14, 84, 6, 26, 62);
    fill(90, 110, 230);
    rect(0, 0, CW, 4); rect(0, CH - 4, CW, 4);
    fill(20, 24, 70);
    rect(0, 4, CW, 2); rect(0, CH - 6, CW, 2);
    y = 8;
    while (y < CH) {
      fill(20, 24, 70);    rect(199, y + 2, 6, 12);
      fill(120, 140, 255); rect(197, y, 6, 12);
      fill(190, 200, 255); rect(197, y, 2, 12);
      y += 22;
    }
    return;
  }

  if (era === 3) {
    // HD: a smooth fade, a faint grid and a glowing centre line
    fadeBG(2, 22, 10, 62, 4, 20, 48);
    stroke(120, 150, 255, 16);
    strokeWeight(1);
    for (y = 40; y < CH; y += 40) { line(0, y, CW, y); line(y, 0, y, CH); }
    noStroke();
    fill(110, 150, 255, 22); rect(194, 0, 12, CH);
    fill(140, 180, 255, 45); rect(198, 0, 4, CH);
    fill(200, 220, 255);
    y = 8;
    while (y < CH) { rect(199, y, 2, 12, 1); y += 22; }
    return;
  }

  // 4K: slow moving lights, floating specks, a fine grid and a thin bright line
  fadeBG(2, 16, 8, 52, 2, 14, 36);
  var k;
  for (k = 0; k < 3; k++) {
    var lx = 200 + Math.sin(animTick * 0.006 + k * 2.1) * 170;
    var ly = 200 + Math.cos(animTick * 0.008 + k * 1.7) * 140;
    var lc = hslToRgb((200 + k * 55 + animTick * 0.2) % 360, 1, 0.6);
    fill(lc.r, lc.g, lc.b, 9);  ellipse(lx, ly, 300, 220);
    fill(lc.r, lc.g, lc.b, 10); ellipse(lx, ly, 200, 140);
    fill(lc.r, lc.g, lc.b, 12); ellipse(lx, ly, 110, 80);
  }
  stroke(150, 190, 255, 11);
  strokeWeight(1);
  for (y = 20; y < CH; y += 20) { line(0, y, CW, y); line(y, 0, y, CH); }
  noStroke();
  if (dust.length === 0) {
    for (k = 0; k < 26; k++) {
      dust.push({ x: randomNumber(0, 400), y: randomNumber(0, 400), sz: randomNumber(1, 3), sp: randomNumber(2, 8) / 20 });
    }
  }
  for (k = 0; k < dust.length; k++) {
    var d = dust[k];
    d.y -= d.sp;
    if (d.y < -4) { d.y = 404; d.x = randomNumber(0, 400); }
    var tw = 0.5 + 0.5 * Math.sin(animTick * 0.05 + k);
    fill(200, 225, 255, 20 + 40 * tw); ellipse(d.x, d.y, d.sz * 3, d.sz * 3);
    fill(255, 255, 255, 90 + 90 * tw); ellipse(d.x, d.y, d.sz, d.sz);
  }
  fill(120, 190, 255, 14); rect(190, 0, 20, CH);
  fill(140, 200, 255, 30); rect(196, 0, 8, CH);
  fill(230, 245, 255);     rect(199.5, 0, 1, CH);
}

// Rings of light that grow and fade where the ball hit a paddle
function drawRings() {
  noFill();
  for (var i = rings.length - 1; i >= 0; i--) {
    var rg = rings[i];
    var age = 14 - rg.life;
    stroke(255, 255, 255, rg.life * 14);
    strokeWeight(era >= 4 ? 1.5 : 2.5);
    ellipse(rg.x, rg.y, 10 + age * 5, 10 + age * 5);
    if (era >= 4) {
      stroke(140, 210, 255, rg.life * 8);
      ellipse(rg.x, rg.y, 4 + age * 8, 4 + age * 8);
    }
    if (!paused) rg.life--;
    if (rg.life <= 0) rings.splice(i, 1);
  }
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
  var pc = { r: 255, g: 255, b: 255 };
  if (pad.scorched) {
    pad.scorchedTimer++;
    // Full cycle every 50 frames; bright red → dark red
    var pulse = Math.abs(Math.sin(pad.scorchedTimer * 0.063));
    var rr = Math.round(120 + pulse * 135);
    pc = { r: rr, g: 0, b: 0 };
  } else if (era >= 1) {
    pc = (pad === p1) ? P1_COL : P2_COL;
  }
  drawEraPaddle(pad.x, pad.y, ph, pc);
}

// One paddle, drawn the way the current era draws things
function drawEraPaddle(cx, cy, ph, pc) {
  noStroke();
  if (era === 2) {
    // 32-BIT: a hard shadow
    fill(0, 0, 0, 130);
    drawRoundedPaddle(cx + 3, cy + 3, PW, ph);
  }
  if (era >= 3) {
    // HD and 4K: soft light around the paddle
    var layers = era >= 4 ? 5 : 3;
    for (var g = layers; g >= 1; g--) {
      fill(pc.r, pc.g, pc.b, era >= 4 ? 16 : 22);
      drawRoundedPaddle(cx, cy, PW + g * 6, ph + g * 6);
    }
  }
  fill(pc.r, pc.g, pc.b);
  drawRoundedPaddle(cx, cy, PW, ph);
  if (era >= 2) {
    // a lighter strip so the paddle looks round
    fill(255, 255, 255, 110);
    drawRoundedPaddle(cx - 2, cy, 4, ph - 8);
  }
  if (era >= 4) {
    // 4K: a dark edge and a thin bright shine, like polished metal
    fill(0, 0, 0, 70);
    drawRoundedPaddle(cx + 3.5, cy, 3, ph - 6);
    fill(255, 255, 255, 230);
    drawRoundedPaddle(cx - 2.5, cy, 1.5, ph - 14);
  }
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
    var bc = { r: 255, g: 255, b: 255 };
    if (rally >= 10) bc = hslToRgb((rainbowHue + (i * 120) % 360) % 360, 1, 0.6);
    drawEraBall(b, bc);
  }
}

// One ball, drawn the way the current era draws things
function drawEraBall(b, bc) {
  var d = b.r * 2;
  var k;
  if (era <= 0) {
    fill(bc.r, bc.g, bc.b);
    ellipse(b.x, b.y, d, d);
    return;
  }

  if (era >= 3) {
    // HD and 4K: a smooth fading tail behind the ball
    if (!b.et) b.et = [];
    if (!paused) {
      b.et.unshift({ x: b.x, y: b.y });
      if (b.et.length > (era >= 4 ? 16 : 9)) b.et.pop();
    }
    for (k = b.et.length - 1; k >= 1; k--) {
      var left = 1 - k / b.et.length;
      fill(bc.r, bc.g, bc.b, 70 * left);
      ellipse(b.et[k].x, b.et[k].y, d * (0.4 + 0.6 * left), d * (0.4 + 0.6 * left));
    }
    // soft light around the ball
    var layers = era >= 4 ? 5 : 3;
    for (k = layers; k >= 1; k--) {
      fill(bc.r, bc.g, bc.b, era >= 4 ? 18 : 24);
      ellipse(b.x, b.y, d + k * 7, d + k * 7);
    }
  } else {
    // 16-BIT and 32-BIT: a hard shadow
    fill(0, 0, 0, 130);
    ellipse(b.x + 3, b.y + 3, d, d);
  }

  fill(bc.r, bc.g, bc.b);
  ellipse(b.x, b.y, d, d);

  if (era >= 2) {
    // a shine spot so the ball looks round
    fill(255, 255, 255, 200);
    ellipse(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.6, b.r * 0.6);
  }
  if (era >= 4) {
    // 4K: a shaded edge and a twinkling star of light
    fill(0, 0, 0, 45);
    ellipse(b.x + b.r * 0.25, b.y + b.r * 0.25, b.r * 1.1, b.r * 1.1);
    fill(bc.r, bc.g, bc.b);
    ellipse(b.x - b.r * 0.05, b.y - b.r * 0.05, b.r * 1.1, b.r * 1.1);
    fill(255, 255, 255, 230);
    ellipse(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.45, b.r * 0.45);
    var tw = 0.6 + 0.4 * Math.sin(animTick * 0.3);
    stroke(255, 255, 255, 120 * tw);
    strokeWeight(1);
    line(b.x - b.r * 1.9 * tw, b.y, b.x + b.r * 1.9 * tw, b.y);
    line(b.x, b.y - b.r * 1.9 * tw, b.x, b.y + b.r * 1.9 * tw);
    noStroke();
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
  drawEraPaddle(p1.x, p1bY, ph, sc);
}

function drawHUD() {
  var pixel = (era === 1 || era === 2);   // arcade letters are wide, so draw them smaller
  noStroke();
  setFont(eraFont());
  textSize(pixel ? 20 : 28);
  textAlign("center");
  if (era === 0) {
    fill(255, 255, 255);
    text(p1.score, 100, 35);
    text(p2.score, 300, 35);
  } else if (era <= 2) {
    if (era === 2) {
      fill(0, 0, 0, 150);
      text(p1.score, 102, 37);
      text(p2.score, 302, 37);
    }
    fill(P1_COL.r, P1_COL.g, P1_COL.b); text(p1.score, 100, 35);
    fill(P2_COL.r, P2_COL.g, P2_COL.b); text(p2.score, 300, 35);
  } else {
    glowText(p1.score, 100, 35, P1_COL, era >= 4 ? 70 : 50);
    glowText(p2.score, 300, 35, P2_COL, era >= 4 ? 70 : 50);
  }

  fill(160, 160, 160);
  textSize(pixel ? 7 : (era >= 3 ? 9 : 11));
  text("P1", 100, 52);
  text(pMode === 1 ? "CPU" : "P2", 300, 52);

  // Which graphics era the game is in (not shown in the first one)
  if (era >= 1) {
    fill(150, 160, 200);
    textSize(pixel ? 6 : 8);
    text(ERA_NAMES[era], 372, 394);
  }

  if (rally >= 10) {
    var lc = hslToRgb(rainbowHue, 1, 0.65);
    fill(lc.r, lc.g, lc.b);
    textSize(pixel ? 8 : 12);
    if (rally >= 30) {
      text("MEGA RALLY!  x" + rally, 200, 387);
    } else if (rally >= 20) {
      text("HOT STREAK!  x" + rally, 200, 387);
    } else {
      text("RALLY  x" + rally, 200, 387);
    }
  }

  drawEraBanner();
  setFont(FONT_PLAIN);
  drawPauseButton();

  // Mute indicator
  if (_soundMuted) {
    fill(180, 80, 80);
    textSize(10);
    text("MUTED (M)", 200, touchMode ? 42 : 15);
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

// The banner that shows for a moment when the graphics move up an era
function drawEraBanner() {
  if (eraFlash <= 0) return;
  var f = eraFlash;
  if (!paused) eraFlash--;
  noStroke();
  // a quick white flash, like the screen switching over
  if (f > 63) { fill(255, 255, 255, (f - 63) * 18); rect(0, 0, CW, CH); }
  // a bar that opens and closes across the middle
  var open = Math.min(1, (75 - f) / 8, f / 8);
  var bh = 70 * open;
  fill(0, 0, 0, 190);
  rect(0, 200 - bh / 2, CW, bh);
  var bc = hslToRgb((animTick * 8) % 360, 1, 0.65);
  fill(bc.r, bc.g, bc.b);
  rect(0, 200 - bh / 2, CW, 2); rect(0, 200 + bh / 2 - 2, CW, 2);
  if (open < 1) return;
  textAlign("center");
  fill(200, 210, 240);
  textSize(era <= 2 ? 8 : 10);
  text("GRAPHICS UPGRADE", 200, 190);
  textSize(era <= 2 ? 22 : 30);
  if (era >= 3) glowText(ERA_NAMES[era], 200, 222, bc, 70);
  else { fill(bc.r, bc.g, bc.b); text(ERA_NAMES[era], 200, 222); }
}

// =============================================
//  SCREEN — MENU
// =============================================
// The start screen mixes old and new: arcade letters and scanlines
// on top of glowing light and a neon grid.
function drawMenuBG() {
  var y, k;
  noStroke();
  // night sky fading to purple at the horizon
  for (y = 0; y < 250; y += 2) {
    var t = y / 250;
    fill(Math.round(8 + 60 * t * t), Math.round(4 + 8 * t), Math.round(26 + 70 * t));
    rect(0, y, CW, 2);
  }
  // floor
  fill(8, 4, 22);
  rect(0, 250, CW, 150);
  // glow along the horizon
  for (k = 0; k < 6; k++) {
    fill(255, 70, 190, 26 - k * 4);
    rect(0, 250 - k * 5, CW, k * 10 + 2);
  }
  // neon grid rolling toward you
  stroke(255, 70, 200, 70);
  strokeWeight(1);
  for (k = -12; k <= 12; k++) line(200 + k * 12, 250, 200 + k * 95, 400);
  var off = (menuTick * 0.015) % 1;
  for (k = 0; k < 9; k++) {
    var dd = (k + off) / 9;
    y = 250 + 150 * dd * dd;
    stroke(90, 220, 255, 30 + 70 * dd);
    line(0, y, CW, y);
  }
  noStroke();
}

// A ball that is old and blocky on the left half of the screen
// and smooth and glowing on the right half.
function drawMenuBall() {
  var mb = menuBall;
  mb.x += mb.vx; mb.y += mb.vy;
  if (mb.x < 8)   { mb.x = 8;   mb.vx =  Math.abs(mb.vx); }
  if (mb.x > 392) { mb.x = 392; mb.vx = -Math.abs(mb.vx); }
  if (mb.y < 8)   { mb.y = 8;   mb.vy =  Math.abs(mb.vy); }
  if (mb.y > 240) { mb.y = 240; mb.vy = -Math.abs(mb.vy); }
  mb.trail.unshift({ x: mb.x, y: mb.y });
  if (mb.trail.length > 12) mb.trail.pop();
  noStroke();
  var k, q;
  for (k = mb.trail.length - 1; k >= 0; k--) {
    q = mb.trail[k];
    var left = 1 - k / mb.trail.length;
    if (q.x < 200) {
      // old half: square blocks that snap to a chunky grid
      if (k % 3 === 0) {
        fill(255, 255, 255, k === 0 ? 255 : 90 * left);
        rect(Math.floor(q.x / 6) * 6 - 3, Math.floor(q.y / 6) * 6 - 3, 12, 12);
      }
    } else {
      // new half: smooth glowing ball
      fill(90, 220, 255, 60 * left);
      ellipse(q.x, q.y, 6 + 10 * left, 6 + 10 * left);
      if (k === 0) {
        fill(90, 220, 255, 30); ellipse(q.x, q.y, 34, 34);
        fill(90, 220, 255, 50); ellipse(q.x, q.y, 24, 24);
        fill(255, 255, 255);    ellipse(q.x, q.y, 14, 14);
      }
    }
  }
}

function drawMenu() {
  menuTick++;
  rainbowHue = (rainbowHue + 2) % 360;
  drawMenuBG();
  drawMenuBall();

  // Title: arcade letters with a colour-split shadow and a glow
  var tc = hslToRgb(rainbowHue, 1, 0.65);
  textAlign("center");
  setFont(FONT_PIXEL);
  textSize(30);
  fill(tc.r, tc.g, tc.b, 40);
  text("SUPER PONG", 200, 96); text("SUPER PONG", 200, 104);
  text("SUPER PONG", 196, 100); text("SUPER PONG", 204, 100);
  fill(255, 0, 170);  text("SUPER PONG", 203, 103);
  fill(0, 230, 255);  text("SUPER PONG", 198, 98);
  fill(tc.r, tc.g, tc.b);
  text("SUPER PONG", 200, 100);

  setFont(FONT_SLEEK);

  // The two choices; the chosen one sits in a glowing box
  var selY = menuSel === 1 ? 185 : 222;
  noStroke();
  fill(255, 220, 0, 22); rect(62, selY - 23, 276, 34, 17);
  fill(255, 220, 0, 40); rect(68, selY - 20, 264, 28, 14);
  fill(20, 10, 40);      rect(70, selY - 18, 260, 24, 12);
  textSize(15);
  fill(menuSel === 1 ? color(255, 220, 0) : color(200, 200, 215));
  text("1 PLAYER  (VS CPU)", 200, 185);
  fill(menuSel === 2 ? color(255, 220, 0) : color(200, 200, 215));
  text("2 PLAYERS", 200, 222);
  // small arcade arrow next to the choice
  setFont(FONT_PIXEL);
  textSize(8);
  fill(255, 220, 0);
  if (menuTick % 30 < 20) text(">", 84, selY - 2);

  setFont(FONT_SLEEK);
  fill(165, 170, 200);
  textSize(10);
  if (touchMode) {
    text("Drag on your side of the screen", 200, 268);
    text("to move your paddle", 200, 284);
  } else {
    text("W / S  moves left paddle", 200, 268);
    text("UP / DOWN  moves right paddle", 200, 284);
  }

  setFont(FONT_PIXEL);
  textSize(10);
  var startWords = touchMode ? "TAP A MODE TO START" : "PRESS ENTER TO START";
  if (menuTick % 40 < 28) {
    fill(255, 255, 100, 50); text(startWords, 201, 319);
    fill(255, 255, 100);     text(startWords, 200, 318);
  }

  if (highScores.length > 0) {
    setFont(FONT_SLEEK);
    fill(170, 175, 205);
    textSize(9);
    text("-- BEST SCORES --", 200, 345);
    for (var i = 0; i < Math.min(3, highScores.length); i++) {
      if (i === 0) fill(255, 215, 0); else fill(190, 195, 215);
      text(highScores[i].name + "   " + highScores[i].score, 200, 361 + i * 15);
    }
  }

  // old TV scanlines over everything
  noStroke();
  fill(0, 0, 0, 46);
  for (var sy = 0; sy < CH; sy += 4) rect(0, sy, CW, 1);
  setFont(FONT_PLAIN);

  // Start title music on first interaction (browser needs a user gesture for audio)
  if (keyWentDown("w") || keyWentDown("up") || keyWentDown("s") || keyWentDown("down") || keyWentDown("enter") || tappedAnywhere()) {
    startMenuMusic();
  }
  // Touch: tap a mode to start it
  var tapStart = false;
  if (tapped(62, 162, 276, 34))      { menuSel = 1; tapStart = true; }
  else if (tapped(62, 199, 276, 34)) { menuSel = 2; tapStart = true; }
  else if (tapped(40, 300, 320, 30)) { tapStart = true; }
  if (tapStart) {
    pMode = menuSel;
    initGame();
    return;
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
  text(touchMode ? "Tap the letters    < deletes" : "Type A-Z    BACKSPACE to delete", 200, 248);

  if (hsInitials.length >= 2) {
    if (touchMode) {
      fill(40, 150, 60);   rect(140, 256, 120, 24, 8);
      fill(255, 255, 255);
      textSize(14);
      text("SAVE", 200, 273);
      if (tapped(140, 256, 120, 24)) { saveScore(); return; }
    } else {
      fill(100, 255, 100);
      textSize(14);
      text("Press ENTER to save", 200, 270);
    }
  }

  // Touch: letters to tap, in place of the score list
  if (touchMode) {
    for (var kr = 0; kr < KEY_ROWS.length; kr++) {
      for (var kc = 0; kc < KEY_ROWS[kr].length; kc++) {
        var kx = 29 + kc * 38;
        var ky = 292 + kr * 34;
        var ch = KEY_ROWS[kr].charAt(kc);
        fill(ch === "<" ? color(120, 50, 50) : color(45, 45, 60));
        rect(kx, ky, 36, 30, 6);
        fill(255, 255, 255);
        textSize(16);
        text(ch, kx + 18, ky + 21);
        if (tapped(kx, ky, 36, 30)) {
          if (ch === "<") hsInitials = hsInitials.slice(0, -1);
          else if (hsInitials.length < 3) hsInitials += ch;
        }
      }
    }
  }

  // Existing scores
  if (!touchMode && highScores.length > 0) {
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
  if (mouseWentDown("leftButton")) touchMode = true;   // first tap or click turns on touch controls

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
  else if (paused && tappedAnywhere()) paused = false;                  // tap anywhere to carry on
  else if (touchMode && tapped(170, 0, 60, 34)) paused = true;         // tap the pause button

  if (paused) {
    checkCheatCodes();   // cheats still work while paused
    // Redraw frozen scene without any updates
    drawBG();
    drawParticles();
    drawRings();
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
    text(touchMode ? "Tap to resume" : "Press P to resume", 200, 225);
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
  updateEra();            // the graphics level up as the score climbs
  drawBG();               // also calls updateAndDrawUFO() internally
  updateParticles();
  drawParticles();
  drawRings();
  updatePaddles();
  updateBalls();
  drawBalls();
  drawPaddle(p1);
  if (cheatDubb) drawGhostPaddle();
  drawPaddle(p2);
  drawHUD();
}
