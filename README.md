# Ant Colony

**[Play the game](https://claude.ai/artifact/NbTSJ8JKpKCbXMvEz4q22z)**

A real-time strategy game for the browser. Feed your nest, dig chambers, raise an army and destroy the rival red colony.

This is the first prototype: one map, one computer-controlled rival. It exists to answer one question: is a single battle fun?

## Run it

No dependencies to install. You need Node 20 or newer.

```
npm start          # play at http://localhost:5173
npm test           # simulation tests
npm run balance    # computer-against-computer matches, to check tuning
npm run build      # pack everything into dist/ant-colony.html
```

## How it plays

- Workers forage on their own. Loaded workers leave a scent trail that speeds up ants of their colony.
- Food pays for eggs and for digging. A soldier den unlocks soldiers, and an acid pit unlocks spitters.
- A colony grows through three ages: burrow, mound and great hill. Each toughens every ant and unlocks more.
- The queen has four powers on timers: rally scent, alarm call, quick hatch and acid rain.
- Pick your rival: red ants, or slower and tougher termites.
- Matches save as you play, in your browser.
- Beetles guard large berries. Bites barely hurt them, but acid does.
- Wasps raid both colonies at once, in equal numbers, and hunt workers.
- You only see what your ants see.
- A spider guards the biggest meal, in the middle of the map.
- The rival follows the same rules as you. On Easy it gathers 30% less food, and on Hard 25% more.

## Where things are

| File | What it does |
|---|---|
| `js/config.js` | Every balance number |
| `js/sim.js` | The whole game world. No drawing or browser code, so it runs in tests |
| `js/ai.js` | The rival, using the same orders as the player |
| `js/render.js` | Drawing: ants, scenery, fog, minimap |
| `js/main.js` | Menus, nest panel, mouse, touch and keyboard |
| `js/audio.js` | Synthesised sounds |

`sim.js` knows nothing about who gives the orders. A later single-ant game could reuse the same world by driving one ant directly.
