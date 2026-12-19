# Super Pong

Pong with extras: one player against the computer or two players on one keyboard.

## How to play

Open `index.html` in a web browser.

- Player 1 (left paddle): `W` up, `S` down
- Player 2 (right paddle): `Up` and `Down` arrows
- `Enter` starts, `P` pauses, `M` mutes
- Touch screen: tap a mode to start, then drag a finger on your side of the screen to move your paddle. With one player you can drag anywhere. Tap the small pause button at the top to pause. The typed cheat words need a keyboard.

## The graphics grow up as you play

The game starts out looking the way it always did. Every 10 points the leader scores, the graphics move up one era: 8-BIT, 16-BIT, 32-BIT, HD, then 4K at 40 points. Colour arrives first, then shading, then glow and smooth trails, and the lettering changes with it. To change how fast this happens, change `ERA_SCORE` near the top of `super_pong.js`.

The music and sound effects are loaded from the internet, so they need a connection. The game plays fine without them.

## The files

- `super_pong.js` is the game. It was written for Code.org Game Lab and uses only Game Lab commands. The new graphics have not been tried on Code.org yet; the special lettering only shows on the web page.
- `gamelab.js` supplies the Game Lab commands (`rect`, `fill`, `text`, `keyDown`, `playSound` and so on) so the same game file runs on a plain web page.
- `index.html` is the page that loads both.
