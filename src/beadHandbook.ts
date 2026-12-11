export interface BeadingInfo {
  style: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  bestThread: string;
  bestNeedle: string;
  tensionCustom: string;
  startingProcedure: string;
  steps: string[];
  tips: string[];
  rowLockingMethod: string;
}

export const BEADING_HANDBOOK: Record<string, BeadingInfo> = {
  'Peyote Stitch (Flat)': {
    style: 'Peyote Stitch (Flat)',
    description: 'An off-loom bead weaving technique where beads are woven in alternating rows, creating a secure, flexible fabric resembling bricks. Exceptional for fluid tapestries, amulets, and cuffs.',
    difficulty: 'Beginner',
    bestThread: 'FireLine Ultra (4lb or 6lb) or Nymo (Size D) for smooth tension.',
    bestNeedle: 'English Beading Needle #11 or #12.',
    tensionCustom: 'Moderate and uniform. Keep thread firm but do not pull so tight that the beadwork buckles.',
    startingProcedure: 'String an even number of beads for row 1 & 2. Add an extra "stop bead" temporarily to anchor the tail.',
    steps: [
      'Row 1 & 2: Slide the initial beads onto your thread, leaving a 6-inch tail.',
      'Row 3: Pick up 1 bead, skip the first bead from the needle end, and pass your needle through the second bead.',
      'Alternating steps: Pick up 1 bead, skip 1 bead in the prior row, and pass through the next projecting "up-bead".',
      'At the row end, turn and weave back through the newly created "up-beads".'
    ],
    tips: [
      'Use Miyuki Delica cylinders for a perfectly smooth, mosaic-like grid finish.',
      'Maintain tension by holding prior rows between your thumb and forefinger.',
      'Fasten ends by zigzagging back into the weave without knots.'
    ],
    rowLockingMethod: 'Use simple vertical step-up turns for even-count Peyote, or a figure-eight weave-back for odd-count Peyote.'
  },
  'Brick Stitch': {
    style: 'Brick Stitch',
    description: 'Similar in visual appearance to Peyote, but constructed horizontally with beads standing vertically. Beads are anchored to the thread bridges of the row underneath. Superb for shaped edges and earrings.',
    difficulty: 'Intermediate',
    bestThread: 'Nymo (Size B) or One-G thread for clean loops.',
    bestNeedle: '#12 English Beading Needle.',
    tensionCustom: 'Tight. Beads must stand securely on edge without flopping.',
    startingProcedure: 'Create a foundation row using the ladder stitch with double thread loops.',
    steps: [
      'Foundation Row: Stitch a single row of beads in a ladder formation.',
      'First turn: Pick up 2 beads, pass the needle under the second thread bridge from the end of the previous row, and pass back up through the second bead.',
      'Subsequent beads: Pick up 1 bead, catch the next adjacent thread bridge, and pass back up through the bead.',
      'Shaping: To decrease, insert into a bridge further in; to increase, weave multiple beads into a single bridge.'
    ],
    tips: [
      'Delica cylinders work well, but high-quality round seed beads give a softer textured edge.',
      'Do not skip thread bridges or your rows will sag.',
      'If beads tilt, check that your needle passed through the bridge cleanly.'
    ],
    rowLockingMethod: 'Loop under the terminal thread bridge and lock with a half-hitch knot concealed inside the bead hole.'
  },
  'Square Stitch': {
    style: 'Square Stitch',
    description: 'An off-loom weave where beads lie in straight columns and rows, perfectly aligned like graph paper. Strongly resembles a loom weave but is completely handmade.',
    difficulty: 'Beginner',
    bestThread: 'K0 thread, FireLine (6lb), or WildFire thread.',
    bestNeedle: '#10 or #11 Beading Needle.',
    tensionCustom: 'Firm. Ensure columns align strictly without vertical gaps.',
    startingProcedure: 'String the entire first row of beads. Check length against desired physical size.',
    steps: [
      'Row 1: Bead the baseline row in a linear thread.',
      'Row 2: Pick up 1 bead. Pass the needle through the corresponding bead of the previous row in the opposite direction, then back through the new bead to form a secure square loop.',
      'Repeat for every bead in the row, anchoring each bead to its physical sibling directly below.',
      'Reinforce rows by passing the thread through the entire active row after completion.'
    ],
    tips: [
      'Essential for beginners who find looms cumbersome or want portable, durable tapestries.',
      'Perfect for text, geometric bands, and graphic designs.',
      'Use a bead spinner to speed up loading solid color areas.'
    ],
    rowLockingMethod: 'Double pass back through the row margin and tie off on hidden warp lines.'
  },
  'Herringbone': {
    style: 'Herringbone',
    description: 'An elegant stitch also known as Ndebele style, where beads tilt slightly toward each other in a V-shape pattern, reminiscent of knit fabric.',
    difficulty: 'Intermediate',
    bestThread: 'FireLine (4lb) or Sonoko thread for high flexibility.',
    bestNeedle: '#12 English Beading Needle.',
    tensionCustom: 'Light to moderate. High tension will buckle the center V seams.',
    startingProcedure: 'Establish a base using 2 x 2 ladder row alignment.',
    steps: [
      'Base: Gather a row of ladder beads standing vertically.',
      'Row 2: Pick up 2 beads. Pass down through the next bead of the previous row, then up through the adjacent bead.',
      'Repeat along the length of the row, always picking up 2 beads and diving down-then-up.',
      'At row end, step up through the side bead of the new row.'
    ],
    tips: [
      'Use alternating bead finishes (e.g., matte and metallic) to make the herringbone columns pop.',
      'Great for organic shapes, tubular ropes, and dynamic geometric cuffs.'
    ],
    rowLockingMethod: 'Vertical edge step-up loop through the ladder edge margin.'
  },
  'Crochet Tube (6-around)': {
    style: 'Crochet Tube (6-around)',
    description: 'A hybrid technique combining crochet hooks with seed beads to construct spiral jewelry tubes. Offers incredible strength and flexibility.',
    difficulty: 'Advanced',
    bestThread: 'Size 80 Crochet Cotton or Pearl Cotton size 8/12.',
    bestNeedle: 'Steel crochet hook size 12-14 (0.6mm-0.75mm).',
    tensionCustom: 'Consistent and snug. Loose loops expose core threads.',
    startingProcedure: 'Pre-string all beads required for the entire project onto the thread spool before crocheting.',
    steps: [
      'Chain 6 stitches. Slip stitch the ends together to form a tight, tiny ring.',
      'Insert the hook into the first stitch, slide 1 bead close to the crochet loop.',
      'Yarn over behind the bead, draw a loop through, and pull tightly to complete the slip stitch.',
      'Repeat around in a spiral, always anchoring 1 bead per stitch.'
    ],
    tips: [
      'Always string extra beads, as fixing stringing errors in crochet is very tedious.',
      'Maintain an exact bead count in the circle (6 beads) or the spiral pattern will distort.',
      'Use high contrast thread if you are learning so you can spot the stitch loops.'
    ],
    rowLockingMethod: 'Terminal slip stitches without beads, bound off with textile glue inside the end caps.'
  },
  'Tubular Crochet (Cobra Stitch)': {
    style: 'Tubular Crochet (Cobra Stitch)',
    description: 'A specialized tubular bead crochet method that mimics serpentine continuous scales. Using precision cylindrical Miyuki Delica 11/0 beads, the cylinders nest side-by-side perfectly under diagonal tension, creating a seamless, snake-like pattern without gaps.',
    difficulty: 'Advanced',
    bestThread: 'C-Lon Tex 135 or bead crochet micro-cord for supreme structural support.',
    bestNeedle: 'Steel crochet hook size 10-12 (0.75mm - 0.90mm) matching Miyuki Delica 11/0 holes.',
    tensionCustom: 'Firm and absolute. Weave around a hollow plastic straw or wooden dowel core to prevent cord buckling.',
    startingProcedure: 'Calculate pattern repeat based on continuous girth (e.g., 8-around). Pre-string Miyuki Delica 11/0 beads in design order.',
    steps: [
      'Stringing the Rope: String the exact color bead sequence onto the main cord first.',
      'The Loop: Chain 8 or 10 stitches, then loop back with a slip-stitch to establish a robust tubular base ring.',
      'Anchor Stitch: Slip hook under prior loop bridge, slide 1 Delica 11/0 bead close, yarn over behind the bead, and pull tight with a slip stitch.',
      'Locking scales: Push each cylinder bead flat with your thumb so it stands perfectly parallel to the center axis, locking the scales.'
    ],
    tips: [
      'Cylindrical beads (Miyuki Delica 11/0) are superior to round seed beads for Cobra stitch because of their perfectly flat ends.',
      'Crocheting too loosely exposes inner cotton fibers. If visible, downsize your hook size immediately.',
      'Keep a safety bead pin inserted in the active loop if setting the project down.'
    ],
    rowLockingMethod: 'Close down to a point with decreasing slip stitches of thread, capped with jewelry cone beads.'
  },
  'Bead Crochet': {
    style: 'Bead Crochet',
    description: 'A technique creating continuous tubular structures (like ropes or bangles) using a crochet hook to catch beads placed on a thread. Beads sit beautifully offset along a continuous spiral.',
    difficulty: 'Intermediate',
    bestThread: 'C-Lon micro cord, size 8 or 10 crochet cotton, or specialized bead crochet thread.',
    bestNeedle: 'Steel crochet hook size 10 to 12 (0.75mm to 1.0mm).',
    tensionCustom: 'Tight and consistent to keep the rope rigid and hide the core thread.',
    startingProcedure: 'Pre-string the entire pattern sequence onto your spool of thread before making the first stitch (often requires thousands of beads).',
    steps: [
      'Pre-string: Carefully read your pattern sequence to string beads onto the thread.',
      'Foundation: Chain your required circumference (e.g. 6 or 8 chains). Join ring with a slip stitch.',
      'The Stitch: Insert hook under the "V" of the next stitch. Slide one bead down the thread until it rests against the work.',
      'Locking: Yarn over behind the bead and pull through both loops on the hook (for single crochet).',
      'Continuous Spiral: Work in a continuous round without stepping up, maintaining firm tension so beads pop to the outside.'
    ],
    tips: [
      'If you make a stringing mistake, you may have to cut the thread or break the incorrect bead and string a new one over the knot.',
      'String a small test section first to check if the beads and thread fit tightly together without showing thread gaps.',
      'Use a small piece of tubing in the center of your work during the first few rounds to maintain structure.'
    ],
    rowLockingMethod: 'Finish off with a slip-stitch decrease round without beads, bind off, and secure with glue into a metal end cap.'
  },
  'Loom Weaving': {
    style: 'Loom Weaving',
    description: 'Traditional and modern machine weaving using parallel warp threads on a frame. Rapid, beautifully geometric, and highly satisfying for long patterns.',
    difficulty: 'Intermediate',
    bestThread: 'Warp thread: C-Lon size D or stout linen. Weft thread: FireLine 6lb.',
    bestNeedle: '#10 long beading needle (crucial for spanning width).',
    tensionCustom: 'High warp tension (guitar string tight) and moderate weft tension.',
    startingProcedure: 'Warp the loom frame with N+1 threads where N is the desired bead column count.',
    steps: [
      'Thread needle with weft line and attach to the leftmost warp thread with a secure knot.',
      'Pick up a full row of beads (N columns) on your long needle.',
      'Pass the needle under the warps, pushing the beads UP between individual warp threads with your finger.',
      'Pass the needle back through the bead holes from right to left, making sure the thread runs ABOVE the warp threads.'
    ],
    tips: [
      'Keep your warp threads perfectly parallel. A spacing comb is highly recommended.',
      'Do not let the needle slide under any warp thread on the return path, or those beads will fall out.',
      'Lock in the tails securely by weaving them back into the structure for 4-5 rows before clipping.'
    ],
    rowLockingMethod: 'Double looping returning warp pass with weft tie-off knots.'
  }
};
