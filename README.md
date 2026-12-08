# Kyra Reborn

A notebook-doodle platformer for kids aged 8–10. Kyra the chicken («кура») walks, jumps, collects red crystals and stomps carrots, zombies, propeller carrots and bees across five meadow levels, crosses a cloud track in the evening sky, past two-life stars, bats and rain clouds, to the sleeping Moon, and then walks through four rooms of each castle level — halls, kitchens, libraries, dungeons and a throne room — past rats, bone-throwing skeletons, shy ghosts and a fire-spitting spider, to the princess, then dives into three underwater levels full of dolphins, fish, bubbles and sharks, then walks through three forest levels of trees and bushes, past rabbits, deer, snakes and a monkey, to a grandmother's house, and finally lands on three space levels on a lilac page, past worms, microbes, red balls and aliens, to a rocket. There are twenty levels. The game design and the characters come from a young designer's voice note and notebook drawing.

## Play

Play in the browser at <https://webdevandym.github.io/kyra-reborn/> with a keyboard, or by touch on a phone or tablet held sideways.

To run it locally:

```sh
npm run dev
```

Open <http://localhost:8123> in Chrome. ES modules need a local server, so opening `index.html` directly from disk will not work.

| Key | Action |
|---|---|
| ← → | choose a level in the carousel (main screen) |
| ← → or A D | walk |
| Space, ↑ or W | jump (hold for a higher jump) |
| Esc or P | pause |
| M | sound on/off |
| L | Polski / Українська / English |
| Enter | confirm / next |

### Touch controls

Touch devices get on-screen controls automatically; pressing a keyboard key switches them off again. Hold the device in landscape (in portrait the game pauses and asks you to turn it).

- **Slide** (default): tap anywhere on the left half to jump (hold for a higher jump); touch anywhere on the right half and slide left or right to walk.
- **Stick**: a round stick in the bottom-right corner to walk and a JUMP button in the bottom-left corner.

Switch between them with the Controls button on the main and pause screens; the choice is remembered. The pause button is in the top-right corner. Swipe the level carousel to choose a level.

On wide phones the game fills the whole landscape screen, edge to edge (the HUD and buttons stay out of the notch): the view widens (up to 8:3), so you see a little more of the world to the sides. Where bars would still be left, for example on an iPad, a mirrored, fading reflection of the game's edge fills them. For a full-screen game without the browser's bars, open the page in Safari and use Share → Add to Home Screen (Chrome on iPhone cannot do this).

## Rules

- Each red crystal is 1 point; every 5 points give an extra life.
- Jump on a carrot to remove it. A big zombie shrinks and speeds up on the first jump and disappears on the second.
- Propeller carrots and bees fly back and forth; one jump from above removes them. You can run under a bee when it is at the top of its wave.
- Touching an enemy any other way costs a life and restarts the level (in the castle, from the checkpoint once you have reached it). Crystals you already collected stay collected.
- Any level can be picked on the main screen. With no lives left, "Try again" restarts the level you picked, and "Main menu" goes back to the level picker.
- On the sky levels the track has gaps: jump across, or fall and lose a life. Some clouds drift left and right; stand on one to ride it.
- A star has two lives: jump on it twice. A bat swoops like a swing: high at both ends, where you can run under it, and low in the middle, where you jump over it or on it.
- Rain clouds rain on and off. Run under one while it is dry: a single drop costs a life.
- Touch the sleeping Moon to finish a sky level.
- In the castle, a rat has one life and a skeleton has two. Skeletons throw bones in an arc: step aside. Only the rats in red helmets, near the spider, give you a shield: a blue bubble that stops one fireball, but not a bone.
- A ghost creeps closer while you look away and freezes when you face it. It floats through walls but never leaves its room.
- Each castle level has one spider with three lives. It spits volleys of one, two or three fireballs, low and high in turn: jump over a low volley, and stay on the ground under a high one. Each time you jump on it, it gets dizzy and throws you back.
- Defeat the spider to open a portal. Going through it is a checkpoint: losing a life after that restarts from there. The other rooms are joined by doors: walk into one to go to the next room.
- Touch the princess to finish a castle level.
- Underwater, dolphins (two lives) and fast fish (one life) walk the sea floor or swim over the pits, and none of them throw anything. Jump on them from above.
- Some sand sticks slide left and right and some go up and down; hop from one to the next across a pit.
- A bubble drifts through the water and carries off any crystal it passes. Touch it to get the crystal back and a bubble of your own: fall slowly, like on a parachute, until you land.
- The turquoise crystal near the start of each sea level is a shield: it takes one touch from a dolphin, fish or shell.
- A shark waits at the end of every sea level. It has three lives and fires fast volleys of two, three and four shells, low and high in turn, and straight up when you are above it, after a short pause. The finish crystal stays in its bubble until every shark is beaten.
- The last sea level has two sharks and a pearl: touch it and a crab comes out and pinches the nearest shark twice.
- In the forest, rabbits (one life, fast) and deer (two lives, slower) walk between the trees and bushes, and none of them throw anything. Jump on them from above.
- Each forest level has three parts. A snake waits in a dead end at the end of the first part and another at the end of the second. A snake has one life and throws pine cones in eight directions, up, down, sideways and diagonally, with a pause between its volleys. Some snakes stand on the ground and some hover in the air. Beat it and a round green-red-yellow portal opens and takes you to the next part. The third snake guards the end.
- A savepoint flag stands where the first portal drops you. You do not need to touch it: from then on, if you lose a life, you restart there instead of at the start of the level.
- A monkey sleeps in an orange bubble in the second part. When you come near, it wakes, jumps out and chases you for the rest of the level. It is slower than Kyra, but it jumps. Jump on it five times to beat it. If you lose a life it goes back to sleep in its bubble but keeps the hits you gave it, and once beaten it stays beaten.
- The finish crystal is locked in a cage until the monkey and every snake are beaten, and on level 17 the grandmother too.
- Level 17 has a house beside the crystal. When the last snake falls, a grandmother with a stick comes out. She has four lives and jumps. She throws her stick three times, running to fetch it after the first two, and then throws balls without end, in all directions. Jump on her four times: the house disappears and the crystal opens.
- In space, purple worms (one life, slow) crawl and microbes (two lives) walk and hop now and then. Jump on them from above: a microbe shrinks and speeds up on the first jump and disappears on the second.
- Each space level has three parts, like the forest. A red ball with big teeth waits in a dead end at the end of the first part and another at the end of the second. It has one life and throws spiky meteors in eight directions, with a pause between its volleys. Beat it and the portal opens. A savepoint flag stands where each portal drops you.
- The turquoise crystal near the start of each space level is a shield: it stops one touch or one shot. A pit still costs a life.
- A bubble drifts in the first part. Touch it and you stay inside for about 20 seconds: walk and jump as usual, and every fall is slow. It shrinks and flickers before it pops, and it pops when you go through a portal.
- On levels 18 and 19 three steps rise over a pit. The first two wobble and fall as soon as you land on them, so hop on quickly; the third one holds. A fallen step comes back only after you lose a life.
- On level 20 ringed planets lower themselves on strings and swing: jump over the low ones and run under the high ones. Touching a planet costs a life (or the shield), and they cannot be stomped.
- An alien sleeps in a small saucer in the second part. When you come near, it wakes and chases you for the rest of the level, even through the portal into the third part. It is slower than Kyra, jumps, and shoots green plasma balls in eight directions. Jump on it five times to beat it. If you lose a life, it goes back to sleep in its saucer and keeps the hits you gave it; if you lose the life in the third part, it sleeps just before the big saucer instead.
- Two squad aliens wait in a big saucer at the end of the third part. Once the alien is beaten, they come out one at a time when you come near. Each has five lives and fires laser bolts in eight directions. Beaten ones stay beaten if you lose a life.
- The rocket opens when the alien and both squad aliens are beaten. Touch it to climb in and fly off.
- The level-complete and victory cards show how long the level took (only time spent playing counts).

## Develop

```sh
npm test
```

Runs the unit tests for the game logic, rendering and translations (`src/core`, `src/levels`, `src/render`, `src/i18n`) with Node's built-in test runner — no dependencies. Add `#debug` to the URL to see hitboxes and FPS and to get `window.kyra` in the console (`kyra.teleport(col)` jumps the chicken to a level column).

Levels are ASCII maps in `src/levels/`. The map characters are defined in `src/core/level.js`, and the geometry rules are enforced by `tests/levels.test.js`. All text, including level names and signs, lives in `src/i18n/pl.json`, `uk.json` and `en.json`. Each language is fetched only when it is first shown.
