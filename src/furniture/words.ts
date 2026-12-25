// More specific descriptions take priority over generic words like "table".
const kinds: [RegExp, string][] = [
  [/shoe.*(bench|cubb)|bench.*(cubb|shoe)/, 'shoebench'], [/(library|bookcase|bookshelf|velvet) bench|bench.*(bookcase|cushion)/, 'librarybench'],
  [/(hook|peg)s? (rail|rack)|coat hooks/, 'hookrail'],
  [/arch(ed)?\b.*mirror/, 'archmirror'], [/olive (branch|tree|plant)/, 'olive'], [/(jute|sisal)/, 'jute'],
  [/(paper|lantern)\b.*lamp|lamp.*\b(paper|lantern)/, 'paperlamp'], [/(marble|dome|mushroom|amber)\b.*lamp/, 'marble-lamp'], [/(table|desk|bedside|nightstand) (lamp|light)/, 'tablelamp'],
  [/\bwine\b/, 'winerack'],
  [/(pedestal|martini|drinks?|brass (side|end|accent)) table/, 'pedestal'],
  [/coffee table|cocktail table/, 'coffee'], [/bedside table|nightstand|night stand/, 'night'], [/side table|end table/, 'side'],
  [/entry table|console table|hall table/, 'etable'], [/desk chair|office chair/, 'dchair'],
  [/piano (stool|bench)/, 'pstool'], [/piano|keyboard/, 'piano'],
  [/\b(sled|reclin(ed|ing))\b.*chair|teak.*(lounge|easy) chair/, 'sledchair'], [/foot ?stool/, 'sledottoman'],
  [/safari|sling|leather.*chair/, 'safari'],
  [/armchair|reading chair|lounge chair|recliner/, 'reading'], [/chair/, 'chair'],
  [/pillow|cushion/, 'pillow'], [/(stack|pile) of books|book (stack|pile)|^books?\b/, 'bookpile'],
  [/ottoman|pouf|footrest/, 'ottoman'], [/(leather|counter|upholstered|padded)\b.*stool/, 'counterstool'], [/stool/, 'stool'], [/(wood|oak|pine|walnut|maple).*bench|bench.*shelf/, 'woodbench'], [/bench/, 'bench'],
  [/(floating|wall|mounted)\b.*shel(f|ves|ving)/, 'wallshelf'],
  [/\b(low|danish)\b.*(shel(f|ves|ving)|bookcase)/, 'lowshelf'],
  [/cubb(y|ies)|five.compartment/, 'cubby'], [/shel(f|ves|ving)|bookcase/, 'shelf'],
  [/dresser|chest of drawers|cabinet/, 'dresser'],
  [/sofa|couch|loveseat/, 'sofa'], [/bed\b/, 'bed'], [/desk/, 'desk'],
  [/\bhoya|wax plant|\bvine|ivy|pothos|(hanging|trailing) plant/, 'hoya'], [/\bfern\b/, 'fern'], [/calathea|prayer plant/, 'calathea'], [/peperomia/, 'peperomia'], [/\bpalm\b/, 'palm'],
  [/money tree|pachira|(indoor|potted|braided|cat.safe) tree/, 'moneytree'],
  [/lamp|floor light/, 'lamp'], [/plant|ficus/, 'plant'],
  [/painting|picture|poster|print\b|artwork/, 'picture'], [/mirror/, 'mirror'], [/coat rack|clothes rack/, 'rack'], [/litter/, 'litter'],
  [/strip(e|ed|y)\b.*(rug|runner|carpet)/, 'striped'], [/(vintage|persian|oriental|patterned)\b.*(rug|runner|carpet)/, 'vintage'], [/rug|runner|carpet|mat\b/, 'rug'], [/television|\btv\b/, 'tv'],
  [/acoustic/, 'acoustic'], [/guitar|stratocaster/, 'electric'], [/table/, 'dining'],
];

/** Everyday words for objects that are not built in. */
const added = new Map<string, string[]>();
export const addWords = (type: string, words: string[]) => { added.set(type, words.map((w) => w.toLowerCase())); };

/** What else an added object is called. */
export const wordsFor = (type: string) => added.get(type) ?? [];

/** The catalog type that everyday words are about, if they name one. */
export const kindOf = (text: string) =>
  [...added].find(([, words]) => words.includes(text))?.[0] ?? kinds.find(([pattern]) => pattern.test(text))?.[1];
