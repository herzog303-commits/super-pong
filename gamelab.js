// =============================================
// gamelab.js: lets a Code.org Game Lab game run on a plain web page.
//
// This file supplies the drawing, key,
// mouse and sound commands that Game Lab normally supplies
// (rect, fill, text, keyDown, playSound and so on), then calls the
// game's draw() 30 times a second on a 400 x 400 canvas.
//
// Only the commands these games use are here. If a game needs a new
// one, add it to this file.
// =============================================
(function () {
  'use strict';

  var SIZE = 400;        // Game Lab's canvas is 400 x 400
  var FPS = 30;          // Game Lab draws 30 frames a second

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var scale = Math.max(2, Math.ceil(window.devicePixelRatio || 1));
  canvas.width = SIZE * scale;
  canvas.height = SIZE * scale;
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';

  // ---------- words Game Lab defines ----------
  window.LEFT = 'left';
  window.RIGHT = 'right';
  window.CENTER = 'center';
  window.TOP = 'top';
  window.BOTTOM = 'bottom';
  window.BASELINE = 'alphabetic';
  window.mouseX = 0;
  window.mouseY = 0;

  // ---------- colour ----------
  var doFill = true, doStroke = true, strokeWasSet = false;
  var fillColor = '#ffffff', strokeColor = '#000000';
  var size = 12, alignH = 'left', alignV = 'alphabetic';

  function byte(n) { return Math.max(0, Math.min(255, Math.round(n))); }

  // color(255, 0, 0), color(255, 0, 0, 128), color(80), color('#f00'), color('red')
  window.color = function (r, g, b, a) {
    if (typeof r === 'string') return r;
    if (g === undefined) { g = r; b = r; }
    else if (b === undefined) { a = g; g = r; b = r; }
    if (a === undefined) return 'rgb(' + byte(r) + ',' + byte(g) + ',' + byte(b) + ')';
    return 'rgba(' + byte(r) + ',' + byte(g) + ',' + byte(b) + ',' + byte(a) / 255 + ')';
  };

  window.fill = function (r, g, b, a) { doFill = true; fillColor = window.color(r, g, b, a); };
  window.noFill = function () { doFill = false; };
  window.stroke = function (r, g, b, a) {
    doStroke = true; strokeWasSet = true; strokeColor = window.color(r, g, b, a);
  };
  window.noStroke = function () { doStroke = false; };
  window.strokeWeight = function (w) { ctx.lineWidth = w; };

  window.background = function (r, g, b) {
    ctx.fillStyle = window.color(r, g, b);
    ctx.fillRect(0, 0, SIZE, SIZE);
  };

  // ---------- shapes ----------
  function paint() {
    if (doFill) { ctx.fillStyle = fillColor; ctx.fill(); }
    if (doStroke) { ctx.strokeStyle = strokeColor; ctx.stroke(); }
  }

  // rect(x, y, w, h) with an optional 5th number for rounded corners
  window.rect = function (x, y, w, h, radius) {
    if (h === undefined) h = w;
    if (w < 0) { x += w; w = -w; }
    if (h < 0) { y += h; h = -h; }
    ctx.beginPath();
    if (radius) {
      var r = Math.min(radius, w / 2, h / 2);
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    } else {
      ctx.rect(x, y, w, h);
    }
    paint();
  };

  // ellipse(x, y, w, h): x, y is the middle
  window.ellipse = function (x, y, w, h) {
    if (h === undefined) h = w;
    ctx.beginPath();
    ctx.ellipse(x, y, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2);
    paint();
  };

  window.line = function (x1, y1, x2, y2) {
    if (!doStroke) return;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.strokeStyle = strokeColor;
    ctx.stroke();
  };

  // ---------- words on screen ----------
  // textFont('Orbitron') picks the lettering; the page must load the font
  var fontName = 'sans-serif';
  var BOLD = { Orbitron: '700 ' };    // fonts that should be drawn bold
  window.textFont = function (name) { fontName = name || 'sans-serif'; };
  window.textSize = function (s) { size = s; };
  window.textAlign = function (h, v) { alignH = h; if (v !== undefined) alignV = v; };
  window.text = function (words, x, y) {
    ctx.font = (BOLD[fontName] || '') + size + 'px "' + fontName + '", sans-serif';
    ctx.textAlign = alignH;
    ctx.textBaseline = alignV === 'center' ? 'middle' : alignV;
    var lines = String(words).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var ly = y + i * size * 1.25;
      if (doStroke && strokeWasSet) { ctx.strokeStyle = strokeColor; ctx.strokeText(lines[i], x, ly); }
      if (doFill) { ctx.fillStyle = fillColor; ctx.fillText(lines[i], x, ly); }
    }
  };

  // ---------- numbers ----------
  // randomNumber(1, 6) gives a whole number from 1 to 6, both included
  window.randomNumber = function (lo, hi) {
    return Math.floor(Math.random() * (hi - lo + 1)) + lo;
  };

  // ---------- keys ----------
  var NAMES = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    ' ': 'space', Enter: 'enter', Backspace: 'backspace', Escape: 'esc',
    Shift: 'shift', Control: 'ctrl', Alt: 'alt', Tab: 'tab'
  };
  var held = {}, wentDown = {}, mouseHeld = false, mouseWent = false;

  function keyName(e) {
    return NAMES[e.key] || (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  }

  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey) return;      // leave browser shortcuts alone
    var k = keyName(e);
    if (!held[k]) wentDown[k] = true;
    held[k] = true;
    if (NAMES[e.key] && e.key !== 'Escape') e.preventDefault();   // no page scrolling
  });
  window.addEventListener('keyup', function (e) { held[keyName(e)] = false; });
  window.addEventListener('blur', function () { held = {}; });

  window.keyDown = function (k) { return !!held[k]; };
  window.keyWentDown = function (k) { return !!wentDown[k]; };

  // ---------- mouse ----------
  function moveMouse(e) {
    var box = canvas.getBoundingClientRect();
    window.mouseX = (e.clientX - box.left) * SIZE / box.width;
    window.mouseY = (e.clientY - box.top) * SIZE / box.height;
  }
  // Every finger on the screen (or the held mouse button) is kept in the
  // touches list, each with an x and a y, so two people can play at once.
  var fingers = {};
  window.touches = [];
  function listFingers() {
    window.touches = Object.keys(fingers).map(function (id) { return fingers[id]; });
  }
  function spot(e) {
    var box = canvas.getBoundingClientRect();
    return { x: (e.clientX - box.left) * SIZE / box.width, y: (e.clientY - box.top) * SIZE / box.height };
  }
  function liftFinger(e) {
    delete fingers[e.pointerId];
    listFingers();
    if (window.touches.length === 0) mouseHeld = false;
  }

  canvas.addEventListener('pointermove', function (e) {
    moveMouse(e);
    if (fingers[e.pointerId]) { fingers[e.pointerId] = spot(e); listFingers(); }
  });
  canvas.addEventListener('pointerdown', function (e) {
    moveMouse(e);
    mouseHeld = true;
    mouseWent = true;
    fingers[e.pointerId] = spot(e);
    listFingers();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* keeps the drag if the finger leaves the game */ }
    e.preventDefault();
  });
  window.addEventListener('pointerup', liftFinger);
  window.addEventListener('pointercancel', liftFinger);

  window.mouseDown = function () { return mouseHeld; };
  window.mouseWentDown = function () { return mouseWent; };

  // ---------- sound ----------
  // Browsers only allow sound after the first key press or click.
  // If a sound file cannot be loaded the game carries on silently.
  var sounds = {};
  window.playSound = function (url, loop) {
    try {
      var s = sounds[url] || (sounds[url] = new Audio(url));
      s.loop = !!loop;
      s.currentTime = 0;
      var p = s.play();
      if (p && p.catch) p.catch(function () {});
    } catch (err) { /* no sound */ }
  };
  window.stopSound = function (url) {
    var list = url ? [sounds[url]] : Object.keys(sounds).map(function (k) { return sounds[k]; });
    list.forEach(function (s) {
      if (!s) return;
      try { s.pause(); s.currentTime = 0; } catch (err) { /* nothing playing */ }
    });
  };

  // ---------- the loop: call the game's draw() 30 times a second ----------
  function showError(err) {
    var box = document.getElementById('errors');
    if (box) box.textContent = 'The game stopped: ' + (err && err.message ? err.message : err);
  }

  function frame() {
    try {
      if (typeof window.draw === 'function') window.draw();
    } catch (err) {
      showError(err);
      clearInterval(timer);
    }
    wentDown = {};
    mouseWent = false;
  }

  var timer = null;
  window.addEventListener('load', function () {
    timer = setInterval(frame, 1000 / FPS);
  });
  window.addEventListener('error', function (e) { showError(e.error || e.message); });
})();
