<img src="img/logo.svg" width="88" alt="Ant Colony logo">

# Ant Colony

**[Play the game](https://ant-colony.vercel.app)**

A real-time strategy game for the browser. Feed your nest, dig chambers, raise an army and destroy the rival red colony.

Play a campaign across eight gardens, a single battle against a rival of your choice, or the daily challenge. The first garden teaches the controls as you go.

## Run it

No dependencies to install. You need Node 20 or newer.

```
npm start          # play at http://localhost:5173
npm test           # simulation tests
npm run balance    # computer-against-computer matches, to check tuning
npm run balance 6 garden 5   # one campaign garden, counted from 0
npm run balance 7 daily 1    # seven daily challenges, from number 1
npm run build      # pack everything into dist/ant-colony.html
```

## How it plays

- Workers forage on their own. Loaded workers leave a scent trail that speeds up ants of their colony.
- Food pays for eggs, bugs and digging. Leaves pay for walls, towers and new nests, and research and bigger chambers cost some of both. Workers cut leaves from plants that grow back, and one button asks them for more food or more leaves. The first garden has no leaves.
- A soldier den unlocks soldiers, and an acid pit unlocks spitters.
- A colony grows through three ages: burrow, mound and great hill. Each toughens every ant and unlocks more.
- Select ants to see what they can do. Workers build walls, towers and new nests, repair what is damaged, and can fight if you ask. Fighters patrol, hold ground and use a special move: soldiers fly, spitters fire a bursting shot and majors slam.
- Workers also set booby traps: thorn patches that slow and hurt, sticky sap that glues enemies down, twig snappers that fling them away, and puffballs that poison a crowd. They stay hidden from the other side until an ant is almost on top of them or a firefly comes near.
- Rocks, food, towers and chambers block everyone on foot. Only spiders climb over them, and they leap at their prey.
- A button beside the speed control shows health bars above everything, or only on what is hurt.
- Dens, nurseries, larders and acid pits are buildings beside the nest. Losing one costs a level of that chamber.
- With nothing selected, rally buttons choose where new fighters and workers go. A stone gate lets the nest spit acid.
- A new nest takes in food, hatches one more egg at a time and holds 15 more ants. A queen who loses her home can move into it.
- When a home nest falls, the queen breaks out with a few guards and stuns whoever is close. The match ends when she dies. If she gets away she can dig one new, weaker nest, but only once.
- Research runs beside digging: sharper bites, thicker shells, quicker legs, bigger loads, wings, and a scent cloak that hides ants until they bite.
- Ants and ground bugs can dig in to hide. Buried fighters burst out when an enemy comes close, and their first bite hits twice as hard. Fireflies spot them, and so does anyone who walks right over them.
- The queen has four powers on timers: rally scent, alarm call, quick hatch and acid rain.
- Pick your rival: red ants, slower and tougher termites, or fire ants that swarm.
- A single battle can have up to three rivals. It is everyone against everyone: the rivals attack each other too. The map is then a large square with a nest in each corner (with two rivals, one corner stays empty). When a colony falls its ants scatter and its food is free to take. You win when yours is the last one left, and lose when your own queen falls.
- Save part of your army with Shift and a number, then press the number to select it again. Fighters sent away from a fight leave it.
- Each campaign win lets you keep one trait, such as stronger jaws. Each garden has three stars to earn.
- Winning a campaign garden also earns something to keep: four new looks for your own ants, three harder rules for single battles, and the scorpion for the Bugs tab. Everything else is open to everyone from the start.
- All three stars in a garden tame its creature for the Bugs tab: a frog at the pond, a fire-breathing dragonfly on the volcano and a blinking alien bug on the moon. The stars need not come from one match.
- From the mound age, you can hatch other bugs: cheap, quick flies and strong bumblebees carry food by air, fireflies light the dark, butterflies drop sleeping powder, bombardier beetles drop acid from the air, exploding ants run into a crowd and blow up (research makes the blast wider), ladybugs heal, rhino beetles break walls and nests, web spiders slow enemies, and one mantis fights for a great hill. An earthworm digs a tunnel from your nest to a spot you choose.
- Aphid farms pay food to whoever holds the ground around them.
- Research poison bites or thorny shells, but not both.
- Night falls every few minutes and shortens everyone's sight. Fireflies light it up and reveal hidden ants.
- Matches and campaign progress save as you play, in your browser.
- Beetles guard large berries. Bites barely hurt them, but acid does.
- The battle screen shows a full preview of each map and what to watch for there. Maps come in two sizes: a large one has about twice the ground, with more food, rocks, creatures and hazards. The campaign uses small maps.
- In a single battle you choose your own kind of ant as well as your rival's: black, red or fire ants, or termites.
- Team colors, on the battle screen and in the pause menu, paint each side in one bold color so you can always tell who is who.
- On the meadow, vegetable patch and great lawn a bird circles now and then, and dives at crowds in the open. Digging in or standing beside a rock keeps ants safe.
- Now and then a treat lands midway between the nests: candy, cookies, strawberries, honey, popcorn and more, depending on the map. Each load is worth up to triple.
- Food and leaves float down the streams and catch on the stony crossings for a while.
- Flytraps in the gardens, and fish under holes in the ice, snatch a bug that comes too close, then rest while they eat. Workers go around them, and fighters can kill either one. Workers can also set a fish trap beside a pond or ice hole.
- Every few minutes trouble strikes the middle ground: a magnifying glass in the meadow, bug spray in the vegetable patch, a mower on the great lawn, footsteps at the pond, snowballs on the ice, lava bursts on the volcano, and meteors or a flying saucer on the moon. It never reaches either home nest, and ants that are dug in are safe.
- Wasps raid both colonies at once, in equal numbers, and hunt workers.
- Ants on a hill see further and hit 20% harder than anyone below. Streams slow ants down and carry them along, except at the crossings. Showers wash away scent trails, swell the streams and ground anything that flies.
- On the ice field, ants run faster but slide, and it snows instead of raining.
- At the pond, fish leap at ants near the water's edge just after it ripples, and frogs on the bank catch bugs with their tongues. Each pond has one fish, and killing or trapping it makes the water safe.
- On the ice field a snowman turns up now and then to throw snowballs. Fighters can destroy him, and then he stays gone.
- Garden gnomes in the vegetable patch and on the great lawn stand like statues until an ant comes close, then chase it and swing a shovel at a marked spot. Fairies in the meadow and at the pond shake dust over ants, which halves their speed for a few seconds.
- On the volcano, spiders spin burning webs, fairies shake out embers that slow and burn, and a gnome's shovel leaves hot coals. On the ice, fairies freeze ants to the spot for a moment, and a gnome's shovel chills whoever it hits.
- The volcano is the hardest map. Vents hiss and then fill with poison gas, two dragonflies breathe fire around the middle, and centipedes leap out of the lava at ants near the banks. Lava splits the ground. Ants walk round to the crossings by themselves, but every few minutes an eruption covers all of them except the middle one and burns whoever is still there.
- On the moon everyone walks faster in the low gravity. Pairs of poles spark across the paths, robots fire lasers along a line they show first, and aliens blink to the far side of their prey.
- On a phone the battlefield fills the screen. Four thumb buttons open the nest and the queen's powers, and pick all fighters or all workers. Smaller buttons pick one kind of ant or a saved group. Tap to send ants, drag to look around, pinch to zoom, and hold then drag to draw a box around a group. Hold any button to read what it does. Phones start on small maps.
- When something other than a rival's ants hurts yours, its name appears above it with the number of ants it is hurting, and a red ring marks it. The ants themselves flash in its color.
- You only see what your ants see.
- Creatures, traps, gas vents and aphid farms settle somewhere new each match. They come in fair pairs, one for each side, and never close to a home nest.
- A spider or a mantis guards the biggest meal, midway between the nests on most maps. Antlions hide under sand pits, and a centipede crosses the bigger maps every few minutes.
- The daily challenge gives everyone the same map, colonies and special rule each day, on the small map. It gets harder toward Saturday. The result comes with a picture and a link that dares a friend to beat your time. Results stay in the player's own browser.
- The rival follows the same rules as you. On Easy it gathers 30% less food, and on Hard 25% more.

## See where players stop

The live site counts matches with [Vercel Web Analytics](https://vercel.com/docs/analytics), without cookies or names. Vercel adds the country, browser and kind of device. Each count shows up in the project's Analytics tab as a page:

| Page | Counted when |
|---|---|
| `/` | The game is opened |
| `/garden-3/started` | A match in the third garden begins, including a restart |
| `/garden-3/1-min`, `3-min`, `5-min`, `10-min`, `20-min` | The match clock gets that far |
| `/garden-3/won`, `/garden-3/lost` | The match ends |

Single battles appear as `/battle-easy/...` and so on, and the daily challenge as `/daily/...`. Whoever started but neither won nor lost has stopped, or may still come back to a saved match. Local copies and previews are never counted. To leave your own matches out, open the live site once with `?count=off` in each browser you use, and `?count=on` to undo it.

## Where things are

| File | What it does |
|---|---|
| `js/config.js` | Every balance number |
| `js/maps.js` | The battlefields. Each lists half a map, and the other half is mirrored. With three or four colonies that half is turned around the center four times |
| `js/campaign.js` | The gardens, traits, stars and what each garden earns |
| `js/daily.js` | The daily challenge: what each day brings, days in a row, and the link to share |
| `js/postcard.js` | The picture of a daily result |
| `js/count.js` | Anonymous counts of matches started and finished |
| `js/title.js` | The staged battles behind the title screen |
| `js/logo.js` | The brass logo, and the ants that carry it in |
| `js/coach.js` | The lessons in the first garden |
| `js/sim.js` | The whole game world. No drawing or browser code, so it runs in tests |
| `js/ai.js` | The rival, using the same orders as the player |
| `js/render.js` | Drawing: ants, scenery, fog, minimap |
| `js/danger.js` | What is hurting your ants: the name labels, red rings and colors |
| `js/main.js` | Menus, nest panel, mouse, touch and keyboard |
| `js/audio.js` | Synthesised sounds |
| `js/music.js` | The music, played note by note, with a battle layer that fades in |
| `js/nature.js` | Animals, weather and hazards: one-off sounds and background loops |
| `js/recap.js` | The army graph and turning point at the end of a match |

`sim.js` knows nothing about who gives the orders. A later single-ant game could reuse the same world by driving one ant directly.
