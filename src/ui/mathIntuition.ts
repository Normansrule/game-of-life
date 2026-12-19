/**
 * Plain-language companions to the sections of the Math page: the idea
 * without symbols, and where the same idea earns its keep outside Life.
 * Keyed by section id.
 */
export interface Intuition {
  /** The idea in everyday words. */
  plain: string;
  /** Where the same idea is used in practice. */
  use: string;
}

export const INTUITION: Record<string, Intuition> = {
  rules: {
    plain: 'Every cell counts its eight neighbours and nothing else. Three is the magic number for a birth. Two or three keeps a cell alive: fewer and it is lonely, more and it is crowded. The formula is the same sentence written so that a computer, or a proof, can use it.',
    use: 'Writing a rule as a formula is what lets one line of shader code update a million cells at once on a graphics card, and it is the starting point for every proof further down this page.',
  },
  neighbourhood: {
    plain: 'Counting neighbours is sliding a 3×3 stencil over the board and adding up what is under it. That sliding sum is called a convolution. One step of Life is "convolve, then decide": blur the board into counts, then apply a yes/no threshold to each count.',
    use: 'The same convolve-then-decide step is a layer of a convolutional neural network, an image filter in a photo editor, and a step of a weather or heat simulation. Learn it once here and you will recognise it everywhere.',
  },
  counting: {
    plain: 'There are only 262,144 rules of this kind, few enough to explore by computer. A board of a fixed size has a finite number of states, so if you run it long enough it must eventually revisit one, and from then on it repeats for ever. That is the pigeonhole principle: more steps than states means some state comes back.',
    use: 'Pigeonhole arguments prove that any finite machine, a game, a random-number generator, a circuit, must eventually cycle. That is why a generator\'s period matters and why simulations on small grids can trap you in a loop.',
  },
  meanfield: {
    plain: 'Mean-field theory pretends each cell flips a coin, ignoring who its neighbours actually are. It gets the first step right, because a random soup really is coin flips. After that it goes wrong: Life builds clumps and holes, so neighbours are no longer independent, and the coin-flip guess overestimates what survives.',
    use: 'Epidemic models that assume everyone mixes with everyone, and economic models built on an average consumer, make the same simplification and fail in the same way when local structure matters. The gap between the curve and the dots on the chart is the cost of ignoring geography.',
  },
  order: {
    plain: 'Entropy measures how surprised you are by the next 2×2 block you look at. In a random soup, any block is as likely as any other, so surprise is high. As the board settles into empty space and a few standard shapes, blocks become predictable and entropy falls. Life can lose information because many different boards lead to the same next board.',
    use: 'Compression algorithms exploit exactly this: predictable data has low entropy and squeezes small. The same measure is used to detect structure in DNA, spot unusual network traffic and judge how random a random-number generator really is.',
  },
  chaos: {
    plain: 'Flip one cell and run both boards side by side. In a chaotic system that tiny difference spreads until the two boards have nothing in common. In Life the difference often spreads for a while and then gets frozen into still debris. That middle ground between spreading and dying is where interesting behaviour lives.',
    use: 'Weather forecasts run the same experiment with dozens of slightly different starting states, called an ensemble. How fast the runs drift apart tells forecasters how many days ahead they can trust.',
  },
  speed: {
    plain: 'A cell only hears from its immediate neighbours, so news can travel at most one cell per generation. Nothing in Life can outrun that, just as nothing in physics outruns light. Spaceships move at fractions of it, and the glider and lightweight spaceship already hit the theoretical maximum for their directions.',
    use: 'Any system with local interactions has a speed limit like this, from sound in a solid to signals in a chip. Engineers use it to bound how quickly a fault can spread or how long a signal takes to cross a processor.',
  },
  growth: {
    plain: 'A gun adds a glider every 30 generations, so its population climbs in a straight line. Growth faster than a square is impossible, because the pattern can only spread at the speed of light in each direction and the area it can cover grows like the square of time.',
    use: 'Arguments of the form "it cannot grow faster than its boundary allows" bound tumour growth, the spread of invasive species and how fast a city can expand along its roads.',
  },
  phase: {
    plain: 'Draw an arrow from every possible board to the board it becomes. Each arrow leaves a board, but many arrows can land on the same one, and some boards receive no arrow at all. Those are Gardens of Eden: patterns that can be drawn but never arise by themselves. Because many boards die into the same empty board, some boards must be left without a parent.',
    use: 'State-transition graphs like this are how engineers verify that a protocol or controller can never reach a bad state, and how biologists model which cell types a gene network can settle into.',
  },
  lineage: {
    plain: 'Any new cell was born from, or survived among, live cells within one step of it, and those cells are all within two of each other. So every cell at the next step can be traced to exactly one group at this step. That is what makes a family tree of objects possible instead of a tangle.',
    use: 'Tracking objects from frame to frame by "who was close to whom" is how video trackers follow cells under a microscope, storms on radar and players on a pitch.',
  },
  linear: {
    plain: 'In the replicator rule a cell is alive if an odd number of neighbours are. Odd-or-even arithmetic adds without carrying, so two patterns run side by side never interfere: the result is just the two results combined. That is why the rule copies anything you draw, again and again, at doubling distances.',
    use: 'The same carry-free arithmetic is behind error-correcting codes in QR codes and phone signals, CRC checksums in every network packet, and the linear feedback shift registers used to generate test patterns in chips.',
  },
  computation: {
    plain: 'Gliders can stand for bits and their collisions can act as logic gates, so Life can be wired into a computer. Once it can compute anything, it inherits the halting problem: there is no general method to predict whether a pattern will ever stop changing. You may have to run it and see.',
    use: 'This is why some questions about software, such as whether a program has a given bug, cannot be answered automatically in every case, and why testing is as important as proving.',
  },
  algorithms: {
    plain: 'The straightforward method updates every cell every step. Hashlife notices that most of the universe is made of repeated pieces, empty space and identical gliders, and that a piece always has the same future. It remembers the future of every piece it has seen and reuses it, so regular patterns can be jumped forward astonishingly far.',
    use: 'Remembering answers to repeated sub-problems, called memoisation, speeds up spell checkers, route planners and the compilers that build software. Sharing identical pieces is how version-control systems and file systems store many copies cheaply.',
  },
  census: {
    plain: 'Fill a square with random cells, let it settle, and count what is left. Do it thousands of times and a stable ranking appears: blocks and blinkers everywhere, rarer shapes far down the list. A few common types and a long tail of rare ones is the same shape as word frequencies in a language.',
    use: 'Rank–frequency charts like this are used to study word use, city sizes, website traffic and species abundance. Ecologists use the same diversity measure to compare rainforests and reefs.',
  },
  criticality: {
    plain: 'Add grains to a pile until it is just barely stable everywhere. Then one more grain can do nothing or set off a slide across the whole pile, and every size in between happens, with no typical size. Nobody tuned anything: the pile drives itself to that knife edge, which is why it is called self-organised criticality.',
    use: 'Seismologists use the same picture to explain why earthquake sizes follow a power law. Grid operators use it to think about cascading blackouts, and neuroscientists about bursts of activity in the brain.',
  },
  edge: {
    plain: 'Langton\'s λ is the share of situations in which a rule says "alive". Too low and everything dies, too high and the board boils with noise. Complex rules like Life tend to sit at a low-to-middle λ, between the two, but λ alone does not decide: which counts are switched on matters as much as how many.',
    use: 'The idea that useful complexity lives between rigid order and noise guides how researchers tune neural networks (initialising them neither too damped nor too explosive) and how ecologists think about resilient ecosystems.',
  },
  density: {
    plain: 'Can cells that only see their neighbours agree on whether most of the ring is black? The obvious majority vote gets stuck in local clumps. Rules that work have to send signals across the ring, like messengers, so that bigger regions can win their boundaries. No rule is perfect, because local cells can never be sure of the whole.',
    use: 'Reaching agreement with only local communication is the problem behind sensor networks, swarms of drones, distributed databases and even how bacteria decide to act together (quorum sensing).',
  },
  box: {
    plain: 'Instead of guessing, try every pattern that fits in a 4×4 box. Rotations and reflections behave the same, so only one of each family needs running, and Burnside\'s lemma counts the families exactly: 8548 of them, not 65,536. Then run them all and see how each one ends.',
    use: 'Counting things up to symmetry is how chemists count distinct molecules, how designers count distinct necklaces or tilings, and how a search can be made eight times smaller for free.',
  },
  backwards: {
    plain: 'Going forward, each cell follows from its neighbours. Going backward, you have to find a whole board that produces the one you see, and each cell gives a puzzle clue that interlocks with its neighbours\' clues, like a Sudoku. Often there are many answers, and sometimes none at all.',
    use: 'Working back from effects to causes is an inverse problem: a CT scanner reconstructing a body from X-ray shadows, a seismologist locating a quake, a detective working from clues. Easy-forward, hard-backward functions are also the basis of passwords and cryptography.',
  },
  synthesis: {
    plain: 'Everything in Life that can be built at all can, in principle, be built by crashing gliders together in the right order. The cheapest recipe for an object is its glider cost. Small objects take two or three gliders; bigger ones are built in stages, each crash adding to what the last one made.',
    use: 'Building complex things from a few standard parts in a planned sequence is how chemists plan a synthesis, how ribosomes assemble proteins and how self-replicating machines, first imagined by von Neumann, would work.',
  },
};
