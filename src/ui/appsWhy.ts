/**
 * The reasoning behind each application on the Applications page: the local
 * rule in plain words, why that rule adds up to the behaviour you see, and one
 * experiment to try with the demo's own controls. Keyed by the card title.
 */
export interface Why {
  /** The rule each cell follows, in a sentence or two. */
  rule: string;
  /** Why that local rule adds up to the global behaviour. */
  why: string;
  /** One experiment with the demo's controls, and what it shows. */
  tryIt: string;
}

export const WHY: Record<string, Why> = {
  'Procedural cave generation': {
    rule: 'A cell becomes rock if at least five of its eight neighbours are rock, and stays rock if at least four are.',
    why: 'It is a local majority vote. A lone rock in open floor, or a lone gap in solid rock, is outvoted and disappears, while big lumps vote for themselves and survive. Each pass rounds off corners and fills small holes, so noise turns into smooth blobs. The starting fill sets the balance: near 45% neither side wins outright, so you get caverns joined by passages instead of one solid mass or one empty field.',
    tryIt: 'Set the initial rock to 40% and smooth a few times: the caves join into one open space. At 55% they break into isolated pockets. A level designer picks the number in between that gives connected caves.',
  },
  'Forest fires & self-organised criticality': {
    rule: 'Empty ground grows a tree with probability p. A tree catches fire if a neighbour is burning, or with tiny probability f from lightning. Fire burns out in one step.',
    why: 'Two slow processes fight. Growth fills the forest until clusters of trees connect across the map, and then a single lightning strike can burn a huge cluster at once. Fires keep the forest just below the density at which everything connects. Sitting at that threshold is what makes fire sizes follow a power law: most fires are tiny, but some are enormous, and there is no typical size.',
    tryIt: 'Push lightning to almost zero. Fires become rare but huge, because the forest grows dense before each strike. This is the argument behind controlled burns: many small fires prevent the rare catastrophic one.',
  },
  'Epidemics on a grid': {
    rule: 'A healthy cell catches the infection from each infected neighbour with probability β. The infected recover after a few steps and are immune for a while before they can be caught again.',
    why: 'Infection can only travel through contact, so it spreads as a front, like fire. Behind the front is a band of immune cells, which is why the wave keeps moving outwards instead of reinfecting the same place. When immunity wears off, the ground the wave passed over becomes fuel again and new waves, sometimes spirals, follow. An equation that assumes everyone mixes with everyone predicts one smooth peak and misses all of this geography.',
    tryIt: 'Lower β until the outbreak keeps dying out. Below a threshold, each case infects fewer than one other on average (R < 1) and the disease cannot spread. Masks and distancing aim to push a real disease below that same line.',
  },
  'Traffic jams (Rule 184)': {
    rule: 'Each car moves one slot forward if the slot ahead is empty, and waits otherwise.',
    why: 'Below half full, every car eventually finds a gap ahead, so traffic settles into free flow and flow rises with density. Above half full, there are more cars than gaps, and each gap travels backwards as the car behind fills it. So jams move upstream even though every car moves forward. The fundamental diagram peaks at exactly 50%: past that point, adding cars lowers the total flow.',
    tryIt: 'Move the density from 40% to 60% and watch the chart. Throughput falls as the road fills. Ramp metering works on this principle: holding cars at the on-ramp keeps the motorway below its jam density.',
  },
  'Random numbers (Rule 30)': {
    rule: "Each cell's next state is its left neighbour XOR (itself OR its right neighbour).",
    why: 'The XOR makes every cell depend on cells further and further away, so a single starting bit spreads into a triangle in which each column mixes information from a growing number of cells. The left side is chaotic, and the centre column has no short pattern that predicts the next bit. That is what a pseudorandom generator needs: it is cheap to compute and looks unpredictable to anyone who doesn\'t know the start.',
    tryIt: 'Watch the stats line. The share of 1s in the centre column hovers around 50% and does not drift. Restart and you get exactly the same bits, which is why such generators are reproducible, and why on their own they are not secure.',
  },
  'Image denoising': {
    rule: 'Each pixel takes the colour most of its 3×3 neighbourhood shows. Near-ties flip, which wears corners down slowly instead of freezing them.',
    why: 'Noise is scattered single pixels and real shapes are big connected regions. In a majority vote a speckle is outnumbered by its neighbours and disappears in one step, while a pixel inside a shape is surrounded by agreement and stays. Only the boundary is in doubt, and there the tie-breaking makes edges smoother instead of rougher. Every pixel decides from its own small window, so a GPU can clean the whole image at once.',
    tryIt: 'Raise the noise to 30% and press Denoise step a few times. The speckle goes in one or two steps. At very high noise the vote starts to invent blobs, because noise clumps together by chance and wins its own local vote.',
  },
  'Morphogenesis: spots and stripes': {
    rule: 'A cell is pushed towards pigment by pigmented cells close by and pushed away from it by pigmented cells a little further away.',
    why: 'Short-range activation makes small pigment patches grow. Long-range inhibition stops them growing into each other, so the patches settle at a typical spacing. Whether they become spots or stripes depends on the balance: strong inhibition keeps patches small and round, weaker inhibition lets them stretch into lines. Turing proposed this in 1952 as how an embryo makes a pattern with no blueprint, only chemistry and distance.',
    tryIt: 'Slide the inhibitor strength from low to high and reseed each time. Stripes become labyrinths, then spots. The same tug of war is thought to set zebrafish stripes, leopard spots and the spacing of fingers.',
  },
  'Digital circuits (Wireworld)': {
    rule: 'An electron head becomes a tail and a tail becomes copper. Copper becomes a head if exactly one or two of its neighbours are heads.',
    why: 'The tail behind each head stops it going backwards, so signals travel one way along a wire. The "one or two" rule is the logic. Where wires meet, a junction lit by one incoming head fires, but too many heads at once block it. Shapes built from that rule make diodes, OR gates and XOR gates, and since those can be combined into anything, Wireworld can compute anything a computer can.',
    tryIt: 'Watch the diode: electrons pass one way and are blocked the other, purely because of the shape of the copper. A real diode is a material property, but the idea of directing signals with geometry is the same one used in chip layout.',
  },
  "Langton's ant: emergence": {
    rule: 'On a white square the ant turns right, on a black square it turns left. It flips the colour of the square and steps forward.',
    why: 'Every move is reversible and the rule is tiny, yet the ant\'s path depends on everything it has drawn before, so it behaves chaotically for about 10,000 steps. Then by chance it builds a configuration that steers it into a 104-step cycle that copies itself one step diagonally, and from then on it runs along that highway for ever. Nobody has proved it must happen from every start: simple rules can be easy to state and very hard to reason about.',
    tryIt: 'Raise the steps per frame and wait for the highway. The long chaotic phase before order appears is why simulations sometimes need to run far longer than seems reasonable before you trust what they show.',
  },
  'Avalanches & self-organised criticality': {
    rule: 'Drop one grain. Any site with four or more grains topples, sending one to each neighbour, which may make them topple too.',
    why: 'Grains only leave at the edges, so the pile fills up until it is just barely stable everywhere. At that point a single grain can cause anything from no toppling to an avalanche across the whole pile, because whether it spreads depends on a long chain of sites that are each one grain from tipping. Nothing needs tuning: the pile drives itself to this critical state. That is why power laws turn up in systems as different as earthquakes and forest fires.',
    tryIt: 'Drop at random and watch the avalanche-size chart settle into a straight line on its log–log axes. Then drop at the centre: the same rule builds a fractal, showing that the order of events does not matter, only how many grains landed where.',
  },
  'Wind tunnel: a lattice-gas fluid': {
    rule: 'Particles hop to the next site in their direction, then particles that meet head on scatter in a way that keeps their total number and momentum.',
    why: 'One particle is meaningless and the motion of each is almost random. But conservation laws survive averaging. Mass and momentum are conserved in every collision, so when you average over many cells, the averages have to obey the equations of a fluid that conserves mass and momentum, which are the Navier–Stokes equations. The hexagonal grid matters, because on a square grid the averaged flow would not be the same in every direction.',
    tryIt: 'Increase the driving force and switch the colour to vorticity. The wake behind the obstacle starts to roll up into alternating eddies. Engineers use the descendant of this method, lattice Boltzmann, to find where cars and buildings shed vortices.',
  },
  'Predators and prey (Wa-Tor)': {
    rule: 'Fish move and breed after a few steps. Sharks eat a neighbouring fish if there is one, breed after a while, and die if they go too long without eating.',
    why: 'The populations chase each other. Plenty of fish lets sharks multiply, which eats the fish down, which starves the sharks, which lets the fish recover. Each turn of the cycle is a delay, so the system overshoots instead of settling. On a grid, food is local, so different patches are at different stages of the cycle, which keeps the whole ocean from crashing at once.',
    tryIt: 'Make sharks starve faster. They die out, and the fish fill the ocean. Make them starve slowly and they overeat and then crash. Ecologists see the same sensitivity in real food webs, which is why removing a predator can destabilise a whole system.',
  },
  'Heart rhythm, arrhythmia and defibrillation': {
    rule: 'A resting cell fires if a neighbour is firing. After firing it stays refractory, unable to fire, for a fixed time.',
    why: 'The refractory band behind every wave is what makes waves travel in one direction and annihilate when they collide. A beat that arrives while part of the tissue is still refractory can only spread one way, and its broken end has nowhere to go but round in a circle. That spiral fires faster than the pacemaker and takes over. A shock fires every cell at once, so they all become refractory together and the spiral runs into tissue that cannot respond.',
    tryIt: 'Trigger an arrhythmia, watch the ECG go fast and irregular, then defibrillate. Note that defibrillation works by making everything fire, not by stopping the heart.',
  },
  'Snowflakes: crystal growth': {
    rule: 'Ice cells and cells touching ice collect vapour. Everywhere else vapour spreads evenly to the neighbours. A cell that collects enough becomes ice.',
    why: 'A tip that sticks out reaches into fresher vapour than a hollow between branches, so tips grow faster than the hollows. That runaway is what makes branches. Because the lattice and the rule are the same in all six directions, all six arms meet the same conditions at the same time and grow identically, without any communication between them.',
    tryIt: 'Try the presets. A little more vapour gives fernlike dendrites, less gives broad plates. Real snowflakes are the same, sensitive to the humidity and temperature they fell through, which is why no two match.',
  },
  'Phantom traffic jams on a ring road': {
    rule: 'Each car speeds up by one up to the limit, slows to avoid the car ahead, sometimes brakes at random, then moves.',
    why: 'A random brake costs the car behind a little more distance than it cost the car in front, because the driver behind reacts late. When the cars are close together, that loss grows with each car, until somebody has to stop. Then the stopped car leaves the jam at the front while others join at the back, so the jam travels backwards. No accident or bottleneck is needed, only reaction delays and dense traffic.',
    tryIt: 'Set random braking to zero: the cars flow evenly for ever. Then add a little: jams appear by themselves. Adaptive cruise control is designed to absorb these ripples instead of amplifying them.',
  },
  'Segregation from mild preferences (Schelling)': {
    rule: 'An agent is content if at least the chosen share of its neighbours are like it. Unhappy agents move to a random empty home.',
    why: 'Each move by an unhappy agent changes its old and new neighbourhoods. It leaves fewer of its own kind behind, so neighbours like it may become unhappy and move too, and it adds to the majority where it arrives. These knock-on effects run in one direction only, so even a mild preference keeps sorting the town until whole districts are uniform. The outcome is not what anyone wants, it is what everyone does.',
    tryIt: 'Set the wanted share to 30% and mix the town again. It still sorts into large districts. Then try 70%: almost nobody is ever happy and the town never settles. Mild individual preferences and strong collective outcomes need not match.',
  },
  'Chemical clocks: the BZ reaction': {
    rule: 'A healthy cell is infected by its infected neighbours, an infected cell gets more infected, and a fully ill cell resets to healthy.',
    why: 'This is the cycle of an excitable medium, the same as the heart demo: resting, excited, recovering. Excited cells excite their neighbours, so waves travel, and the recovering zone behind them makes them one-way. When a wave breaks, its ends curl into spirals that keep rotating. The patterns are a property of the cycle, not of the chemicals, which is why they are found in chemistry, the heart and slime moulds.',
    tryIt: 'Change the reaction speed g and start a new dish. Faster reactions make tighter spirals. Chemists use the spiral spacing to measure reaction rates in a real dish.',
  },
  'Lenia: continuous Life and artificial organisms': {
    rule: 'Each cell averages a smooth ring of its neighbourhood, and grows if that average is close to a target value μ (within a width σ), shrinking otherwise.',
    why: 'A creature is a shape whose own ring averages hold it together. The front edge sees the right density and grows, while the back edge sees too much and shrinks. Growing at the front and shrinking at the back is moving, so Orbium glides while keeping its mass constant. Because everything is continuous, small rule changes deform creatures smoothly instead of destroying them, which is what makes them evolvable.',
    tryIt: 'Nudge μ or σ slightly: Orbium wobbles, stretches or dies. Its survival depends on a narrow window of parameters, as a living thing depends on its environment.',
  },
  'Firebreaks, vaccines and the percolation threshold': {
    rule: 'Each square is a tree with probability equal to the density. Fire starts at the west edge and spreads to any tree directly next to a burning one.',
    why: 'Fire can only cross the forest if there is an unbroken chain of touching trees from one side to the other. Below about 59% density the clusters are separate islands and the fire dies; above it, one giant cluster spans the map and the fire gets through. The change is sudden, not gradual: on a large grid, the chance of crossing jumps from almost 0 to almost 1 within a few percent of density. That is a percolation threshold.',
    tryIt: 'Set the density to 55%, then 63%, and light the edge each time. Then read the chart: the crossing chance rises like a cliff near the dashed line. Thinning a forest a little below the threshold stops big fires, and vaccinating enough people breaks the chains of contact that an epidemic needs, for the same reason.',
  },
  'Evacuation: why exit width matters': {
    rule: 'Each person looks at the free squares around them and steps to the one closest to the exit by walking distance. If two people want the same square, one of them gets it.',
    why: 'The walking distance map works like a slope that everyone walks down. Far from the door people move freely, but at the door only as many people can pass each step as the door has squares, so a queue builds. The total time is then mostly the queue: everyone divided by how many can pass at once. Doubling the width roughly halves the time, until the door is wide enough that the walk across the room becomes the limit.',
    tryIt: 'Run the evacuation with a door 2 squares wide, then 4, then 8, and compare the times. Building codes size exits on exactly this basis, as a number of people per metre of door per minute.',
  },
  'Routing and path planning by wavefront': {
    rule: 'The start square is distance 0. Each step, every free square next to a reached square, and not reached yet, takes the next number.',
    why: 'Every square asks only its neighbours, but together they run a breadth-first search: the wave reaches each square first along a shortest route, because a longer route would arrive in a later step. Walking back from the target, always to a neighbour with a number one smaller, traces a shortest path. Lee published this in 1961 to route wires on circuit boards, and it is still the core of grid routers and many game and robot path planners.',
    tryIt: 'Make a new maze and watch the wave flow round walls like water, then the path appear. Then try to find a shorter path yourself: there isn\'t one, because the wave tried every route at the same time.',
  },
  'Magnets and phase transitions (Ising)': {
    rule: 'Pick a spin at random. If flipping it would make it agree with more of its four neighbours, flip it. If flipping would cost energy ΔE, flip it anyway with probability e^(−ΔE/T), so hotter means more random flips.',
    why: 'Two forces compete. Agreement lowers the energy, so neighbours pull each other into line and domains grow. Temperature adds random flips, which break domains up. When it is cold, the pull wins and one domain takes over the whole grid: a magnet. When it is hot, the flips win and the spins stay mixed. The switch is sharp rather than gradual because domains support themselves: a spin inside a big domain has four neighbours holding it in place, so once agreement gets a foothold it spreads. Near the critical temperature the two forces balance, and domains of every size appear at once.',
    tryIt: 'Start fully magnetised at 2.0 and watch it stay mostly one colour. Slide past the dashed line to 2.6 and it falls apart within seconds. Then scramble the spins at 1.5: two colours fight it out as slowly coarsening domains, which is how a real magnet ends up as patches pointing different ways until a field lines them up.',
  },
  "Why cooperation survives (spatial prisoner's dilemma)": {
    rule: 'Each square plays one round with itself and its eight neighbours. Two cooperators score 1 each; a defector who meets a cooperator scores b, more than 1; everything else scores 0. Then each square copies the strategy of the highest scorer around it.',
    why: 'Against any single opponent defecting scores more, which is why defectors take over a well-mixed crowd. On a grid you do not meet a random opponent, you meet your neighbours. A cooperator inside a clump meets eight cooperators and scores 9, more than a defector on the edge who exploits only two or three of them. So clumps grow at flat edges and shrink at corners, and for moderate temptation the two balance into a shifting patchwork. Locality is enough to protect cooperation; nobody needs to remember, punish or be related to anyone.',
    tryIt: 'Set b to 1.6 and mix again: cooperators settle into a stable majority. At 1.9 the share hovers near a third, with fronts moving forever. At 2.2 the clumps break up and defectors win. Then press One defector at 1.85: a single cheat in a sea of cooperators grows a symmetric kaleidoscope instead of taking over.',
  },
  'Lightning, frost and dendrites (DLA)': {
    rule: 'A particle starts far away and takes random steps. When it lands next to the cluster it sticks with the chosen stickiness, otherwise it keeps wandering. Then the next particle is released.',
    why: 'The tips of the cluster stick out furthest, so a wandering particle almost always touches a tip before it can wander deep into a fjord between branches. Tips that grow get even longer, and the fjords are shielded, so the cluster branches instead of filling in. This screening is why lightning forks and frost feathers. The result is a fractal: its mass grows like its radius to the power 1.71, between a line (1) and a filled disc (2).',
    tryIt: 'Grow a cluster at 100% stickiness and read its fractal dimension. Then set stickiness to 5%: particles bounce off the tips and get further in before they stick, so the cluster grows thicker, rounder and denser. Battery makers slow lithium plating for the same reason: dendrites form when ions stick the moment they arrive.',
  },
  'Fireflies that flash together': {
    rule: 'Each firefly charges up at a steady rate and flashes when full, then starts again from empty. When a neighbour flashes, its charge jumps up by a small amount; if that fills it, it flashes too, in the same instant.',
    why: 'The charge rises quickly at first and then levels off, so the same jump of charge moves a nearly full firefly further ahead in time than an empty one. A flash therefore drags the fireflies that were almost ready into flashing with it. Once two fireflies flash together they see the same flashes from then on and can never drift apart again, so every flash can only grow the group of fireflies in step, never shrink it. Groups spread outward as waves, merge, and finally the whole swarm flashes as one.',
    tryIt: 'Set the nudge to zero and scatter them: they flash at random forever. At 0.005, small groups form but never take over. At the default 0.020, waves of flashes sweep across and merge, and within about half a minute the whole swarm flashes as one. At 0.040 it locks together in a few cycles. There is a threshold: below it, local groups stay local.',
  },
  "Reliable memory from unreliable parts (Toom's rule)": {
    rule: "Every cell holds one bit. Each step, noise turns some 1s into 0s, then each cell takes the majority of three votes: its own, its north neighbour's and its east neighbour's. The symmetric grid on the right uses five votes: its own and all four neighbours'.",
    why: "Under Toom's rule, a patch of errors always loses at its south-west corner: there, each error cell has a correct cell to its north or east, so two of its three votes say 1. That corner flips back every step, so any island shrinks diagonally and vanishes, however large or oddly shaped. The symmetric vote has no such weak corner. A 2 × 2 square of errors gives each of its cells three votes out of five for the wrong bit, so the square is stuck forever. Noise keeps creating these stuck squares, they merge, and the stored bit is lost.",
    tryIt: 'Leave the noise at 4% and watch: Toom keeps the 1 almost perfectly while the symmetric grid fills with growing red blocks and then flips entirely. Raise the noise past about 6.5% and even Toom gives up: each corner can only flip one cell per step, and the noise starts winning. Press Store the 1 again to rerun.',
  },
  'Opinions, imitation and the stubborn few (voter model)': {
    rule: 'Each round, every person in turn copies the opinion of one neighbour picked at random. Zealots ignore everyone and always hold blue.',
    why: 'Nobody prefers either opinion, so on average each copy is as likely to add a blue as an orange. What changes is where opinions sit: neighbours come to agree, so regions grow and their borders wander at random until one region swallows the town. With no zealots, which side wins is pure chance. A zealot breaks the symmetry: orange can never reach them, but they keep seeding blue into their neighbourhood. Orange can win a region for a while, but it can never win the zealots, so the only state that lasts is all blue.',
    tryIt: 'With no zealots, mix the town a few times: sometimes blue wins, sometimes orange, and agreement takes a long time. Then set zealots to 1%: blue wins every time, and faster with more zealots. Ecologists use the same model to explain how a few protected patches decide which species takes over a landscape.',
  },
};
