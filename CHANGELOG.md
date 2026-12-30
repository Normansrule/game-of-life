# Changelog

## 10.7.0

- **Outbreak planner**, a new view (`#outbreak`, in the top bar and in Go to anything): a spatial epidemic on a map of towns, and a limited supply of vaccine.
  - Set R0, the infectious days and the share of contacts made far away; the planner shows the contacts a case really has on this map, the daily chance of passing it on and the herd immunity threshold.
  - Responses: do nothing, vaccinate at random first, vaccinate a ring around each case once found (radius and days to find a case), or vaccinate the people you paint. Isolating found cases can be added to any.
  - Watch one outbreak with a live epidemic curve, or **Compare responses**: 100 outbreaks each with the same random numbers, reporting doses used, average ill, chance of a big outbreak, cases saved per dose and the average curve of each response.
  - Paint people, empty land and first cases with mouse, finger or keyboard; save and open scenarios as JSON, save the map as PNG; the scenario is kept between visits.
  - A **How the model works** panel with the rule, the reasoning, experiments and limits.
- The epidemics application links to the planner; application cards can now link to any planner.
- Nine tests for the outbreak model (173 in total): R0 calibration and the herd threshold, outbreaks dying out below R0 = 1, a vaccinated wall that stops local spread but not travel, exact repeats with the same seed, random vaccination past the threshold, ring vaccination within its dose budget, isolation, generated towns, and scenario files.

## 10.6.0

- **Fire planner**, a new view (`#fire`, in the top bar and in Go to anything): a real use of cellular automata built out as a tool. It runs the wildfire model of Alexandridis et al. (2008), fitted to the 1990 Spetses fire, with its published constants for vegetation, density, wind and slope.
  - Paint grass, shrub, forest or bare ground with a brush, cut firebreaks (kept as their own layer so they can be compared on and off), and mark fire starts and numbered homes. Works with a mouse, a finger, or the keyboard (arrow keys move a cursor, Space applies the tool).
  - Generate a landscape with hills, a lake, a road and a village, set the hill height and cell size, or open a greyscale heightmap image; fuel is guessed from height and can be painted over.
  - Watch one fire spread, or run 100 for a **risk map**: every square coloured by the share of fires that reached it, with each home's chance and median arrival step. Fires start at your marks or anywhere at random.
  - **Do my firebreaks help?** runs the same 100 fires, with the same random numbers, with and without your breaks, and reports the hectares saved and each home's risk both ways.
  - Save and open scenarios as JSON, save the map as PNG, and the current scenario is kept between visits.
  - A **How the model works** panel with the rule, the reasoning, experiments and the model's limits.
- The forest-fire application links to the planner.
- Ten tests for the fire model (164 in total): the published factors, even spread in calm flat country, faster spread downwind and uphill, firebreaks that stop fire only when switched on, diagonal one-cell breaks leaking at the corners, a home behind a break never being reached, terrain and heightmaps, and scenario files that round-trip and reject damage.

## 10.5.0

- **Three new applications about agreement**, each a live demo backed by a tested model, with the rule, the reasoning and an experiment in its **Why it works** panel:
  - **Fireflies that flash together.** Pulse-coupled oscillators after Mirollo and Strogatz: a flash tops up the neighbours' charge, and because charge levels off as it fills, nearly ready fireflies get dragged into the same flash. A 72 × 72 swarm glows on a night ground, a chart follows how much in step it is, and a slider shows the threshold below which groups never take over.
  - **Reliable memory from unreliable parts (Toom's rule).** Two grids side by side store the same bit under the same noise, which only ever turns 1s into 0s. Toom's rule (majority of me, north and east) erodes every island of errors from its south-west corner and keeps the bit; the symmetric five-vote majority gets stuck 2 × 2 squares that grow until the bit is lost. A chart compares the two.
  - **Opinions, imitation and the stubborn few (voter model).** Everyone copies a random neighbour. Regions of agreement grow until one opinion wins by chance; add 1% zealots and their side always wins.
- Seven tests for the new models (154 in total): fireflies locking into one flash and staying scattered without coupling, Toom keeping its bit where the symmetric vote loses it, every island eroding under Toom while a 2 × 2 square survives the symmetric vote, zealots winning the town, and a Why panel for each new card.

## 10.4.0

- **Three new applications about order appearing from local rules**, each a live demo backed by a tested model, with the rule, the reasoning and an experiment in its **Why it works** panel:
  - **Magnets and phase transitions (Ising).** A 100 × 100 grid of spins under Metropolis dynamics. A temperature slider runs from frozen to hot; a chart measured live shows how magnetised the grid settles at each temperature, with the exact critical temperature 2 / ln(1 + √2) marked. **Scramble the spins** shows domains coarsening; **Start fully magnetised** shows a magnet melting when heated.
  - **Why cooperation survives (spatial prisoner's dilemma).** Nowak and May's game on a grid, in the classic four colours (kept cooperating, kept defecting, and the two switches). A slider sets the temptation to defect: below about 1.8 cooperators keep a majority, near 1.9 they hover around a third forever, above 2 they lose. **One defector** grows a symmetric kaleidoscope. The readout compares every generation with a well-mixed crowd, where cooperation would be extinct.
  - **Lightning, frost and dendrites (DLA).** Witten and Sander's diffusion-limited aggregation, coloured by the order particles stuck. When the cluster reaches the edge it reports its fractal dimension (about 1.7). A stickiness slider shows slippery particles packing the cluster denser.
- Nine tests for the new models (147 in total): Onsager's critical temperature, a cold grid staying magnetised and a hot one losing it, cooperators surviving on the grid but not in a crowd, squares only copying their neighbours, one connected cluster, a fractal dimension between a line and a disc, and a Why panel for each new card.

## 10.3.0

- **Three new practical applications**, each a live demo backed by a tested model:
  - **Firebreaks, vaccines and the percolation threshold.** Light one edge of a random forest and watch whether the fire crosses. A chart measured live in the browser shows the chance of crossing jumping from nearly 0 to nearly 1 around 59.3% density, and marks your setting. The card explains why the same threshold decides forest thinning, herd immunity, seepage through rock and how many routers a network can lose.
  - **Evacuation: why exit width matters.** A floor-field model of a room emptying through a door. The floor is shaded by walking distance to the exit, a chart follows how many people are still inside, and a run log compares door widths.
  - **Routing and path planning by wavefront.** Lee's 1961 circuit-board router. A wave floods a maze one square per step, then the shortest path is traced back. Click to add or remove walls.
- **Why it works, on every application.** All 21 demo cards open up to show the local rule in a sentence, why that rule adds up to the behaviour on screen, and one experiment to try with the demo's controls, with what it shows.
- **The maths in plain words.** Each of the 20 sections of the Math page now opens with the idea without symbols ("In plain words") and where the same idea is used outside Life ("Where it matters").
- Seven tests for the new models (138 in total): the percolation threshold, shortest paths that match the wave's numbers, everyone leaving the room, wider doors emptying it faster, and never two people on one square.

## 10.2.0

- **Bring your own patterns.** Drop a pattern file on the board, open one with **Open file**, or press Ctrl V (⌘V) on the board to paste RLE or plaintext straight from the clipboard. The pattern's name and rule come with it.
- **From LifeWiki.** Type a pattern's name (Sir Robin, 119P4H1V0, Gosper glider gun) and **Fetch** gets its RLE from LifeWiki's pattern collection. If there's no file by that name, the app says how LifeWiki names its files. If the browser can't reach LifeWiki (offline, or the site turns down requests from other sites), it links to the file so you can copy it in by hand.
- **Macrocell in Deep time.** Deep time opens Golly's Macrocell files (`.mc`), the format for patterns too big to list cell by cell, straight into its quadtree, by **Open file** or by dropping the file on the board. **Save .mc** writes the universe out at any generation, sharing every repeated square: a Gosper gun at generation 65,536 is 4 KB. A broken file leaves the current universe alone and says which line is wrong, and Reset goes back to the file you opened. Macrocell files dropped or pasted on the main board open in Deep time.
- **Headings.** Side-panel headings sit one level under each view's title, so screen-reader heading lists nest properly. axe-core finds nothing on any view.
- Seven tests for Macrocell, pattern reading and LifeWiki names (131 in total).

## 10.1.0

- **Deep time runs in the background.** Hashlife now lives in a Web Worker. A jump to 2^50 generations no longer freezes the page: the board keeps animating and shows *Computing…* while it works, and **Reset** abandons a jump that is taking too long. The worker sends only the squares that are on screen, down to about a pixel each and never more than 75,000, so a pan or zoom redraws the last view at once and a sharper one follows.
- **An accessibility pass.** Every view was checked with axe-core in both modes, on a desktop and a phone, and every violation fixed:
  - every view has a top-level heading, and section headings no longer skip levels;
  - every drop-down and timeline slider has a name;
  - wide equations and the chapter formula can be reached and scrolled from the keyboard;
  - the search window is a proper combobox and listbox, says nothing is selected when nothing matches, and Esc closes it even after typing (before, the first Esc only cleared the text);
  - the arcade's lives are read out as "2 of 3 lives left";
  - the badge counts, unearned badges and search hints now meet 4.5:1 contrast.
- **Phone polish.** The Campaign, Arcade and Badges tabs share the width on a phone instead of cutting off the badge count.
- Four tests for the Deep time engine (124 in total).

## 10.0.0

- **An arcade.** Play has a second way to play: quick-fire questions about the rule against the clock. Pick which of four boards comes next, say whether the ringed stone survives or is born, count the stones in the next generation, and call where a pattern ends up (dies out, settles, keeps blinking or flies away). Questions are generated from a seed and every answer is worked out by running the engine, so nothing is typed in by hand. The wrong boards are the mistakes people make when they learn the rule: forgetting deaths, forgetting births, running two generations, or one stone out. Three right in a row raises a multiplier up to five times, quicker answers score more, the clock gets shorter as the run goes on, and three misses end the run. After a fate question the board plays out, so you see the answer as well as read it. **Today's run** asks everyone the same questions that day, and **Copy result** gives a line of black and white stones for right and wrong. Keys 1 to 4 answer. `#play/arcade` opens it.
- **Win cards.** Finishing a level now brings up a card whose stars pop in one at a time, each with its own bell, while black, white and gold stones burst out and tumble down the page. Finishing a chapter or the whole campaign gets a fanfare and a bigger burst. The card offers the next level or chapter, a replay to chase three stars, and the chapter's real-world application.
- **Badges.** 22 badges, worked out from the scores the game already keeps: one for each chapter, a first win, a clean three-star solve, a chapter without hints, 25, 50 and every star, arcade scores of 1,000, 5,000 and 10,000, streaks of 10 and 25, and 100 questions answered. New badges appear on the win card or as a toast, and a **Badges** shelf shows them all. Badges you had already earned before this version count as seen, so returning players aren't flooded.
- **The chapter path is a trail of stones.** Bigger lit stones, a line that fills in as chapters are finished, and a gently breathing ring on the current chapter. Wrong answers shake the board a little.
- **Wood and stones.** Every flat board in the app (the game, puzzles, Duel, the field guide, ancestors, lineage previews, deep time and the home board) is now drawn on procedural kaya: a seamless tile of straight grain with fine rings, darker late-wood streaks and a soft light from the top left, or a warm lamp pool in Lamplight. Stones are lit: a radial shading from the rim, a specular glint, a soft contact shadow and, on clamshell, faint growth lines. Both are drawn once into small offscreen canvases and reused, so a board of thousands of stones is one image per stone. SVG export keeps the flat shapes. The main board's shader gets finer grain and the same light falling across it.
- **Go to anything.** A search box for every view, chapter, recipe, pattern and section of the maths, opened with Ctrl K (⌘K on a Mac), the `/` key or the new Search button. With nothing typed it's a launcher that shows every view as a card with its own small board. Arrow keys move and Enter opens. A pattern can be opened in the field guide or run straight on the board.
- **A shorter top bar.** The top bar keeps the seven views most people use (Board, Play, Field guide, Lineage, Synthesis, Puzzles, Math) and puts the rest behind **More**, which opens the launcher. The view you're on always shows as a tab.
- **Keyboard shortcuts.** Press `?` for a sheet of every shortcut.
- **More celebrations.** Solving a puzzle and winning a Duel throw stones too.
- Nine tests for the arcade and the badges (120 in total), including one that checks every generated question against the rule.

## 9.1.0

- **Synthesis, building with gliders.** A new tab. The engine tries every way a second glider can meet a first one, head on or at right angles, in every lane and with every timing: 300 settings, of which 126 touch. A chart shows what they leave (49 destroy both), and picking a bar plays that crash. Seven objects come out on their own from two gliders: a block, blinker, beehive, pond, boat, loaf and an eater.
- **A recipe book.** For every clean product, the search fires one more glider from each direction, lane and timing, and keeps the cheapest way to make each object. Three gliders make a ship or a tub; four make a beacon or a long boat. Pick a recipe and the lab builds it a glider at a time, then keep firing your own gliders at the result and the lab says what you made and whether you beat the book. `#synth/<object>` links to a recipe.
- **A new chapter in Play.** Chapter 6, "Building with gliders", has three levels: build a block, then a beehive (only a right-angle crash will do), then turn a pond into a ship with a third glider. It unlocks where the idea is used: ribosomes, chemical synthesis and machines that build copies of themselves. The game now has nine chapters and 25 levels.
- **Math §20, Building with gliders.** The glider cost of an object, why the two-glider catalogue is complete, which objects cost exactly 2, and why a Garden of Eden can never be built, with the recipe book as a table.
- **Eaters have a name.** The engine now recognises the eater (fishhook), so lineage trees and censuses label it.
- **Game boards keep their shape.** A board that's wider than it is tall no longer leaves an empty strip beside it when the window is short.
- Six tests for synthesis and one more for the game (111 in total). Every recipe is checked with all its gliders in flight from the start.

## 9.0.0

- **Play, a game that teaches the maths.** A new tab, linked from the top of the home page ("Learn it by playing") and first among the view cards. Eight chapters walk a path from the rule itself to the edge of chaos: predict the next generation, repair a still life with one stone, count a period, race a glider or spaceship to a flag against the speed of light, aim two gliders so their collision vanishes, leaves a block or lets one through, draw a pattern's parent, guess how much of a random soup survives, and design a rule that boils and one that makes structure. That's 22 levels in all.
- **The idea, the play and where it's used.** Each chapter shows its idea in a paragraph and one formula, then its three levels, then a panel that unlocks when you finish: where that idea matters outside the board (memory, clocks, signals and light cones, computers built from collisions, inverse problems like CT scans, why epidemiologists model contacts rather than averages, designing for emergence), with a link into the view that goes deeper.
- **Feedback that teaches.** The engine judges every answer. A wrong prediction marks the stones you missed and the ones that shouldn't be there, a wrong repair is played out so you see what it does instead, a parent can be run one step to compare with the target, and a period that is a multiple of the real one is told why it's not the smallest. Levels earn up to three stars, chapters unlock in order, progress is saved in the browser, and `#play/<chapter>` links to a chapter.
- **The README, rewritten.** A contents table, a section on the game with a chapter table and three recordings of it, and a tour that shows every view in motion. New recordings of the field guide, lineage tree, deep time, state space, puzzles, Duel and the math page replace the old still screenshots.
- Ten tests for the game, including one that solves every level (105 in total).

## 8.9.0

- **Save any tree as an SVG file.** The four trees now have a **Save SVG** button: the lineage tree, the state-space basins, the rule family tree in Evolution and the ancestors' family tree. The file is a vector drawing, so it stays sharp at any size and opens in a browser, Inkscape, Illustrator or Figma. The lineage tree and the basins are saved as you see them, with the zoom, layout and highlight you chose, plus a caption and a colour key. The ancestors' tree is laid out afresh as one column per generation, so it doesn't depend on your window. Each file uses the colours of the mode you're in, Daylight or Lamplight.
- **How it works.** The trees are drawn on canvases. Instead of writing each drawing a second time, a small class called `Svg2D` takes the canvas's place: it has the same drawing calls, and writes SVG elements instead of pixels. Fields of same-sized dots are written as short round-capped strokes, which keeps the biggest basin file (every state of a 4×4 torus) to about 2 MB.
- The state-space view now fills its dots one colour at a time instead of one at a time, which is quicker on screen too.
- Six tests for the SVG writer (95 in total).

## 8.8.0

- **Daily puzzle.** The Puzzles tab opens on a new puzzle every day, the same for everyone and made from the date alone, so there's no server. The date seeds a search over small patterns in a 5×5 box, and the first one whose fate makes a good goal becomes the answer: keep changing for at least so many generations, vanish in exactly so many, or settle into exactly a given set of objects. Every daily puzzle is therefore solvable, and par is the number of stones the answer used. Solving keeps a streak of days in a row, and **Share your result** copies a line such as "Life Tree daily #1: solved with 5 stones (at par) ●●●●●" with a link, without giving the answer away. `#puzzles/daily` opens it.

## 8.7.0

- **Field guide.** A new tab with a card for each of the 27 classic patterns, each moving on its own small Go board. Every number on a card is measured by running the pattern: period, speed, heat, rotor and stator for the ones that repeat, gliders per period for the guns, and for the methuselahs the generation they settle, their peak, what they leave and how many gliders fly off, with a population sparkline. Filter by kind, open a pattern on the board, or link to a card (`#guide/acorn`).
- **Faster, truer methuselah runs.** The fate runner can now take gliders away as soon as nothing lies ahead of them, instead of when they reach the edge. On a big field this finds the generation the rest settles (1,103 for the R-pentomino, 5,206 for the acorn) and keeps long runs fast.
- **Tabs that don't fit fade at the edge**, so it's clear the row scrolls.
- **Pattern notes checked.** The single-row growth pattern is 39 cells long with 28 alive, not 39 alive, and Rabbits' note now says "more than 17,000 generations": the engine measures 17,334, and the commonly quoted figure is 17,331.

## 8.6.0

- **Stones you can hear.** A speaker button in the top bar turns on sound effects. A stone placed on the main board, the home page, a puzzle or Duel clicks onto the wood, a stone taken off ticks, a solved puzzle or a won game gets a short rising chime, and a wrong answer or a lost game a soft low pair of notes. Every sound is synthesised with the Web Audio API, so there are no audio files, and each stone varies slightly. Off until you turn it on; the setting is remembered.
- **Paper grain.** A faint grain sits behind every page, dark in Daylight and pale in Lamplight, under the content so boards and text stay crisp.
- **Device mockups.** The README opens with Life Tree on a laptop and a phone, made from real screenshots.

## 8.5.0

- **Board links.** A new link button on the board, and Copy link under Import / export, copies an address that carries the pattern, its rule and its name, such as `#sim/b3s23/bo$2bo$3o!/Glider`. Opening it shows that board, paused and framed. On a phone it opens the share sheet. Nothing is uploaded, and boards too big for a link (over about 4,000 characters of RLE) say so and point to Export RLE.
- **Listen to the board.** A sound button (or L) turns on soft plucked notes for the newborn stones on screen: low notes on the left, high on the right, on a pentatonic scale, louder where more are born. At most five notes sound per generation and about fourteen generations a second, and sound turns off when you leave the board.
- Four tests for board links (79 in total).

## 8.4.0

- **3D spacetime is built from Go stones.** Each generation is a layer of lit, lens-shaped stones, with a highlight that follows the camera, stacked on the one before. The default layer spacing is wider so the layers read apart, and the stones flatten if you squeeze the layers together. A new **Shape** control switches back to cubes, and sculptures of more than 60,000 stones are drawn as cubes automatically, with a note saying so.
- **Duel against a friend.** Set Opponent to "A friend on this device" and two people take turns, black against white, on one screen. The status line names whose move it is, the preview shows the result for the side about to play, and these games stay out of your record against the computer.
- Until you zoom, the spacetime camera now pulls back far enough to keep the top of a tall tower in view.
- The README's spacetime animation shows the new stones.

## 8.3.0

- **Duel**, a new view: Life for two players (Immigration). Black stones are yours and white the computer's. Each round both sides take turns placing three stones, then the board runs eight generations, and a newborn takes the colour of most of its parents. After five rounds, whoever has more stones wins. The computer plays at Easy, Normal or Hard by running each candidate move forward and comparing the stone counts. A preview shows faint stones where the board would end up if you played at the point you're aiming at. Your record at each level is kept in the browser, and the board plays fully from the keyboard.
- The computer opens rounds 1, 3 and 5, so you place the last stone of the game. In computer-against-computer trials, the side that places the last stone of a round won most games, so this ordering gives the advantage to you.
- The home page lists twelve views, with Puzzles and Duel in a new Play group.
- Four tests for the Immigration rules and the computer player (75 in total).

## 8.2.0

- **The home page is a scroll story on a 3D Go board.** A kaya board with lit, lens-shaped slate and clamshell stones stays pinned while four chapters scroll past. Five stones drop into place, the rule runs generation by generation, and then every generation is stacked into a tower the camera circles. The scroll position drives everything, so scrolling up runs it backwards. With a mouse, a warm light follows the pointer across the board and lifts the stones under it. Reduced motion holds the camera still for each chapter, and browsers without WebGL2 get the chapters as plain paragraphs.
- **The whole rule, on nine points**: a toy where you tap the eight neighbours and the middle point. The next turn shows what happens to the middle, whether it is born, stays, dies of loneliness or is crowded out, with a short animation for each.
- **Life in four numbers**, which count up the first time they come into view, and **view cards** whose small boards play their pattern while you point at or focus them.
- The playable home board is now its own section, "Your turn".
- Moving between views cross-fades the page where the browser supports view transitions. The top bar is translucent over the page.

## 8.1.0

- **The board can step back in time.** B or ← goes back one generation, through the last few hundred (fewer on very large boards; turbo speed keeps none). **Undo and redo** (Ctrl+Z, Ctrl+Shift+Z, or the new toolbar buttons) cover drawing, stamping, clearing, random soups and loaded patterns.
- **Puzzles play like a game of Go.** Stones drop onto a board with star points on a small spring, a solved board breathes once, and Watch it run colours stones by turn as the main board does. Each puzzle remembers your fewest-stone solution. The board plays fully from the keyboard (arrows, Space, Enter, W), with undo and redo. On a phone the puzzle list becomes a row of numbered stones so the board is on the first screen.
- **One voice for figures.** Live numbers, status lines and statistics are set in the interface face with tabular figures instead of a monospace font, which is kept for code, rule strings and RLE. Boards say "stones" and "Generation 12 of 150" everywhere.
- Chart keys now draw the mark they explain (same width and dash), and a chart with one series names it instead of showing a key. Charts use at most five gridlines.
- Stone and button shadows are soft instead of hard offsets. Sparse far-out features in deep time are easier to see. The 3D spacetime camera pulls back as the tower grows, until you zoom yourself. The lineage loading message no longer overlaps its progress bar on a phone, and mouse-only hints are hidden on touch screens.
- Census results mark spaceships that flew away as "(flew off)", as the lineage tree does, instead of with an arrow.

## 8.0.0

- **Common Room redesign**: the app and website now look like the Go board Conway first played Life on. Kaya-wood board, slate and clamshell stones, Bricolage Grotesque and Literata (self-hosted), a 24px spacing unit and spring motion that switches off under reduced motion.
- **Daylight and Lamplight modes** that follow the system until you pick one. Canvases and charts read the same design tokens and repaint when the mode changes.
- **Home page**, also the GitHub Pages site: a live 19×19 board that places and runs the R-pentomino, a glider, a pulsar and an acorn, and hands itself over on first touch or key press.
- **The board** is drawn as a Go board in WebGL: stones on line crossings, star points, stones that spring down when born and lift away when they die.
- Empty, loading and error states for every view; one crashing view no longer stops the others.
- README rewritten with a Design section, and every screenshot and GIF re-recorded.
- **Progress tracker** in the README: a roadmap checklist grouped by area, an animated SVG of progress per area (`docs/media/progress.svg`), a summary table, and a release timeline. `npm run progress` regenerates it from the checklist; CI fails if it is out of date. 71 tests in total.
- Desktop: the Windows portable `.exe` gets its own file name, so it no longer overwrites the installer in a release.

## 7.1.0

- **Web app**: the site is now an installable, offline-capable app. A service worker generated at build time precaches every file, a web manifest and icons make it installable, and a new **⬇ Get the app** button opens a dialog with *Install in this browser*, the web link and downloads for each operating system.
- **Desktop app**: `desktop/` wraps the build in Electron for Windows (`.exe` installer and portable), macOS (`.dmg`, `.zip`) and Linux (`.AppImage`, `.deb`). A new `release.yml` workflow builds all three on GitHub Actions and publishes them when a `v*` tag is pushed.
- **README**: ten animated GIFs recorded from the running app (simulator, 3D spacetime, ancestors, rule atlas, evolution, heart, wind tunnel, snowflake, Lenia, traffic), Mermaid diagrams of the architecture, the lineage algorithm and the build-to-app pipeline, badges, and a "use it three ways" section.

## 7.0.0

- New **Ancestors** tab: draw a pattern and a backtracking search lists its parents (patterns that become it in one step) in a box around it, smallest first. Click a parent to search further back; the result is a family tree that grows back in time, with curves from each pattern to its parents. **Rewind** follows the smallest parent five generations at once. Honest reporting when the search finds none, stops at 400, or gives up.
- Math page: section 19, **running time backwards**: parents as constraint satisfaction, and a live census of all 2^25 5×5 patterns showing how many pasts each 3×3 present has (entropy, most and fewest, no 3×3 orphans).
- New engine module `src/engine/predecessors.ts` with tests: parent counts match brute force over every pattern in the box, every parent found evolves into the target, and the 3×3 census sums to 2^25 and is mirror symmetric. 66 tests in total.

## 6.0.0

- New **Puzzles** tab: ten construction challenges (still life, period-2 and period-3 oscillators, a 7-cell still life, four cells that grow into a beehive, spaceships, a pattern that vanishes in exactly 5 generations, a 5-cell methuselah, a die-hard). Each answer is checked by running the engine; wrong answers are told what their pattern does. In-place playback, hints, and progress saved in the browser.
- Math page: section 18, **every pattern in a 4×4 box**: Burnside's lemma with a table of counts up to 8×8, then all 8548 patterns run to their fate in a Web Worker (main-thread fallback; results cached). Outcome shares, fate by starting size, the lifespan distribution and a gallery of the 12 longest-lived histories, each openable in the simulator.
- New engine modules `src/engine/exhaustive.ts` (D4 symmetries, Burnside counts, orbit representatives, a fate runner that removes escaping gliders) and `src/engine/puzzles.ts`, with tests: Burnside against brute force, classic fates (R-pentomino 1103, glider, block, blinker), symmetric patterns get identical fates, and a known solution plus wrong answers for every puzzle. 63 tests in total.

## 5.0.0

- New **Evolution** tab: a genetic algorithm (in a Web Worker) evolves radius-3 one-dimensional rules for the density classification task. Live fitness curves (training and unbiased benchmark), the champion's space–time diagram next to the hand-designed GKL rule with a right/wrong verdict, the champion's rule table, and a **phylogeny** of every rule that survived selection with the champion's main line of descent highlighted.
- Math page: section 17, **evolving computation**: a proof that the local-majority rule freezes, how GKL works, the GA fitness function, the Land–Belew impossibility result, and a live chart of accuracy against initial density.
- New engine module `src/engine/evolve.ts` with tests: the ring stepper against a direct implementation, GKL's ~82% accuracy and its 0/1 mirror symmetry, local majority's frozen islands, and a GA run that improves and records parents. 58 tests in total.

## 4.0.0

- New **Rule atlas** tab: 18 Life-like rules run side by side and are classified live into Wolfram's classes I–IV, with Langton's λ, activity, density and a population sparkline. Sets: famous rules, random rules, and Life with its 17 one-bit neighbours. Click a card to open the rule in the simulator.
- Math page: section 16, **rule space and the edge of chaos**: a live scatter of λ against activity for hundreds of random rules, the share of each class per λ band, and a proof that the replicator rule erases every pattern on a 2^k × 2^k torus.
- Applications: four new live demos, each with a tested model:
  - **Phantom traffic jams** (Nagel–Schreckenberg on a ring road, with a space–time diagram).
  - **Segregation** (Schelling).
  - **Chemical waves** (hodgepodge machine / Belousov–Zhabotinsky).
  - **Lenia** with the Orbium creature.
- Tests: classifier tests and four new model tests (Orbium keeps its mass and glides; Schelling conserves agents and segregates; traffic conserves cars, never overtakes, and its flow peaks at low density). 53 tests in total.

## 3.0.0

- Applications: five new live demos, each with a tested model in `src/engine/models/`:
  - **Heart rhythm** (Greenberg–Hastings excitable medium): pacemaker, a triggered re-entrant spiral, defibrillation, crude ECG.
  - **Wind tunnel** (FHP lattice gas): cylinder, flat plate or wing; speed or vorticity colouring with velocity arrows.
  - **Avalanches** (Abelian sandpile): live power-law fit of avalanche sizes, or a fractal pile grown from the centre.
  - **Predators and prey** (Wa-Tor): population chart and fish–shark phase loop.
  - **Snowflakes** (Reiter's hexagonal model): five presets plus β and γ sliders.
- Math page: new section 15, **criticality and the sandpile group** (abelian property, group order = det Δ = spanning trees with exact BigInt values, the group identity drawn live, measured avalanche exponent).
- Simulator: **Record video** button saves the running grid as WebM.
- Tests: 13 new model tests (44 in total), including brute-force verification that recurrent sandpiles are counted by det Δ.

## 2.0.0

- **3D spacetime** tab: instanced WebGL2 cubes, time runs upward, orbit/zoom, colour by time or object.
- **Deep time** tab with a new **Hashlife** engine (`src/engine/hashlife.ts`): jump to 2^n generations, log–log population chart, live quadtree stats.
- Simulator can send the current pattern to the 3D view or to Hashlife.
- Math page: Hashlife explained, and a live **census of random soups** with a Zipf fit and Shannon diversity.
- Applications: **Wireworld** circuits (diode, reversed diode, fan-out, verified by simulation) and **Langton's ant**.
- Tests: Hashlife checked cell for cell against the direct engine, a 2^30-generation glider-gun jump, and a seeded soup census (31 tests).

## 1.0.0

- Simulator with WebGL2 rendering, pattern library, rules, RLE import/export.
- Lineage tree, state-space (basin) trees, math page, seven application demos.
