export interface SpellIssue {
  word: string;
  start: number;
  end: number;
  suggestions: string[];
}

// High-frequency common misspellings mapped directly to their right forms
const TYPO_MAP: Record<string, string[]> = {
  teh: ['the'],
  hte: ['the'],
  adn: ['and'],
  nad: ['and'],
  taht: ['that'],
  thta: ['that'],
  wiht: ['with'],
  whit: ['with'],
  wtih: ['with'],
  fo: ['of'],
  ot: ['to'],
  si: ['is'],
  ti: ['it'],
  yu: ['you'],
  yuo: ['you'],
  u: ['you'],
  becuase: ['because'],
  beacuse: ['because'],
  becouse: ['because'],
  recieve: ['receive'],
  recived: ['received'],
  reciving: ['receiving'],
  beleive: ['believe'],
  acheive: ['achieve'],
  achive: ['achieve'],
  definately: ['definitely'],
  definatly: ['definitely'],
  definetly: ['definitely'],
  seperate: ['separate'],
  seperated: ['separated'],
  occured: ['occurred'],
  occuring: ['occurring'],
  untill: ['until'],
  wich: ['which'],
  thier: ['their'],
  therefor: ['therefore'],
  tommorow: ['tomorrow'],
  tomorow: ['tomorrow'],
  tommorrow: ['tomorrow'],
  writting: ['writing'],
  writng: ['writing'],
  grammer: ['grammar'],
  speling: ['spelling'],
  speeling: ['spelling'],
  mistak: ['mistake'],
  misteak: ['mistake'],
  mistaks: ['mistakes'],
  somethink: ['something'],
  anythink: ['anything'],
  everythink: ['everything'],
  nothink: ['nothing'],
  diffrent: ['different'],
  diferent: ['different'],
  succesful: ['successful'],
  sucessful: ['successful'],
  enviroment: ['environment'],
  environement: ['environment'],
  necesary: ['necessary'],
  neccessary: ['necessary'],
  neccesary: ['necessary'],
  goverment: ['government'],
  importent: ['important'],
  imporant: ['important'],
  exampel: ['example'],
  exmple: ['example'],
  calander: ['calendar'],
  calender: ['calendar'],
  routen: ['routine'],
  routin: ['routine'],
  complet: ['complete'],
  compleat: ['complete'],
  complate: ['complete'],
  dedent: ["didn't", 'did not'],
  didnt: ["didn't"],
  dont: ["don't"],
  doesnt: ["doesn't"],
  cant: ["can't"],
  wont: ["won't"],
  isnt: ["isn't"],
  arent: ["aren't"],
  wasnt: ["wasn't"],
  werent: ["weren't"],
  couldnt: ["couldn't"],
  wouldnt: ["wouldn't"],
  shouldnt: ["shouldn't"],
  im: ["I'm"],
  ive: ["I've"],
  youre: ["you're"],
  theyre: ["they're"],
  whos: ["who's"],
  studing: ['studying'],
  stuying: ['studying'],
  subect: ['subject'],
  subjets: ['subjects'],
  subjct: ['subject'],
  langauge: ['language'],
  progamming: ['programming'],
  programing: ['programming'],
  progrm: ['program'],
  pyhton: ['Python'],
  pythn: ['Python'],
  javascipt: ['JavaScript'],
  typescipt: ['TypeScript'],
  algorithim: ['algorithm'],
  algoritm: ['algorithm'],
  databsae: ['database'],
  databse: ['database'],
  funcktion: ['function'],
  funtion: ['function'],
  functon: ['function'],
  varible: ['variable'],
  variabel: ['variable'],
  scedule: ['schedule'],
  shedule: ['schedule'],
  schedual: ['schedule'],
  timetabel: ['timetable'],
  notepade: ['notepad'],
  noteboo: ['notebook'],
  seting: ['setting'],
  setings: ['settings'],
  sittings: ['settings'],
  sitting: ['setting', 'sitting'],
  dashbord: ['dashboard'],
  dashboad: ['dashboard'],
  securty: ['security'],
  secuirty: ['security'],
  pasword: ['password'],
  passwrod: ['password'],
  acount: ['account'],
  acccount: ['account'],
  realy: ['really'],
  reallly: ['really'],
  alot: ['a lot'],
  thnk: ['think'],
  thik: ['think'],
  tink: ['think'],
  knwo: ['know'],
  konw: ['know'],
  waht: ['what'],
  wht: ['what'],
  hwo: ['how'],
  becasue: ['because'],
  agian: ['again'],
  aginst: ['against'],
  alwyas: ['always'],
  allways: ['always'],
  befroe: ['before'],
  betwen: ['between'],
  beter: ['better'],
  chnage: ['change'],
  chek: ['check'],
  chack: ['check'],
  cource: ['course'],
  currect: ['correct'],
  corect: ['correct'],
  corret: ['correct'],
  desing: ['design'],
  desgin: ['design'],
  detaild: ['detailed'],
  devlop: ['develop'],
  develp: ['develop'],
  documnt: ['document'],
  excersize: ['exercise'],
  exercize: ['exercise'],
  follwo: ['follow'],
  folow: ['follow'],
  forgt: ['forget'],
  freind: ['friend'],
  frend: ['friend'],
  genral: ['general'],
  guarentee: ['guarantee'],
  happend: ['happened'],
  helpfull: ['helpful'],
  histroy: ['history'],
  histry: ['history'],
  holliday: ['holiday'],
  holidy: ['holiday'],
  improv: ['improve'],
  imrpove: ['improve'],
  infomation: ['information'],
  intersting: ['interesting'],
  knowlege: ['knowledge'],
  leran: ['learn'],
  laern: ['learn'],
  lisen: ['listen'],
  maby: ['maybe'],
  managment: ['management'],
  messaeg: ['message'],
  mesage: ['message'],
  mornng: ['morning'],
  needd: ['needed'],
  numbr: ['number'],
  opnion: ['opinion'],
  organiz: ['organize'],
  orgnize: ['organize'],
  peopel: ['people'],
  peopl: ['people'],
  perfct: ['perfect'],
  perfact: ['perfect'],
  persnal: ['personal'],
  planing: ['planning'],
  plasce: ['place'],
  pleas: ['please'],
  plese: ['please'],
  practise: ['practice'],
  practis: ['practice'],
  problm: ['problem'],
  projct: ['project'],
  quesion: ['question'],
  queston: ['question'],
  quik: ['quick'],
  readng: ['reading'],
  rember: ['remember'],
  remmber: ['remember'],
  reviw: ['review'],
  reveiw: ['review'],
  scool: ['school'],
  serach: ['search'],
  seach: ['search'],
  shold: ['should'],
  shoud: ['should'],
  simpel: ['simple'],
  somone: ['someone'],
  spech: ['speech'],
  strat: ['start'],
  studet: ['student'],
  studnt: ['student'],
  sumary: ['summary'],
  summery: ['summary'],
  systm: ['system'],
  sytem: ['system'],
  tody: ['today'],
  togther: ['together'],
  totall: ['total'],
  undestand: ['understand'],
  understnd: ['understand'],
  usefull: ['useful'],
  usally: ['usually'],
  verfy: ['verify'],
  viedo: ['video'],
  wether: ['whether', 'weather'],
  whne: ['when'],
  wold: ['would'],
  woud: ['would'],
  workd: ['worked'],
  wrng: ['wrong'],
  yestrday: ['yesterday'],
  intrest: ['interest'],
  explaination: ['explanation'],
  expalin: ['explain'],
  calclate: ['calculate'],
  compuetr: ['computer'],
  scince: ['science'],
  sciene: ['science'],
  physic: ['physics'],
  chemisty: ['chemistry'],
  bilogy: ['biology'],
  mathamatics: ['mathematics'],
  mathemtics: ['mathematics'],
  geometery: ['geometry'],
  algbra: ['algebra'],
  calculas: ['calculus'],
  eqation: ['equation'],
  foruma: ['formula'],
  formla: ['formula'],
  chaptr: ['chapter'],
  lessn: ['lesson'],
  topc: ['topic'],
  exampl: ['example'],
  soluton: ['solution'],
  answr: ['answer'],
  anser: ['answer'],
  defin: ['define'],
  definiton: ['definition'],
  concpt: ['concept'],
  theoy: ['theory'],
  princple: ['principle'],
  memry: ['memory'],
  poiter: ['pointer'],
  pionter: ['pointer'],
  arrray: ['array'],
  aray: ['array'],
  strng: ['string'],
  objct: ['object'],
  clss: ['class'],
  methd: ['method'],
  retrun: ['return'],
  retun: ['return'],
  imprt: ['import'],
  exprot: ['export'],
  synax: ['syntax'],
  compilr: ['compiler'],
  debgging: ['debugging'],
  recusion: ['recursion'],
  recurison: ['recursion'],
  iteraion: ['iteration'],
  complexy: ['complexity'],
  strcture: ['structure'],
  struture: ['structure'],
  netwrk: ['network'],
  servr: ['server'],
  clint: ['client'],
  broswer: ['browser'],
  internt: ['internet'],
  websit: ['website'],
  apllication: ['application'],
  applicaton: ['application'],
  softwre: ['software'],
  hardwre: ['hardware'],
  oprating: ['operating'],
};

// Core English + Study + Tech dictionary for fuzzy edit-distance checking
const CORE_WORDS = new Set(
  (
    'a an and are as at be been being but by can could did do does doing done for from get got had has have having he her him his how i if in into is it its just know let like make may me more most my new no not now of on one only or other our out over own say see she should so some take than that the their them then there these they thing think this those time to too up us very want was way we well were what when where which while who will with would you your ' +
    'about above across after again against all almost along already also always among another answer any anything appear apply area around ask away back bad base based basic become before begin behind below best better between big block body book both break build business buy call came case cause certain change chapter check child class clear close code color come common company compare complete computer concept consider continue control copy correct course create current cut dark data date day decide deep define definition design detail develop different difficult discuss divide does done down draw during each early easy edit effect effort either end energy enough enter entire equal equation error even evening ever every everyone everything exact example exercise exist explain export fact fail fair fall false family far fast feel few field figure file fill final find finish first follow food force forget form formula found free friend full function game general give go going good great group grow guess half hand happen hard head health hear help here high history hold holiday home hope hour house idea imagine import important improve include increase index info information input inside instead interest internet item join keep key kind land language large last late lead learn least leave left lesson letter level life light line link list listen live load local lock logic long look loop lost lot love low main maintain manage map mark match math mathematics matter maybe mean measure meet member memory method might mind minute miss mistake mode model moment money month morning move much music must name near need network never next night note notebook notepad notes nothing notice number object occur offer often old once open option order other outline output page pair paper part pass password path pattern pause pay people perfect period person phone pick picture place plan planned planning play please point pointer possible power practice prepare present press pretty price print problem process program programming project proof protect public pull push put question quick quickly quiet quite read ready real really reason recall receive record red reduce reflect regular remember remove repeat reply report require research reset rest result return review reward right room routine rule run safe same save say scale schedule school science score screen search second section security see seem select self send sense separate series server session set setting settings share sheet short show side sign simple since single sit sitting size skill sleep slow small smart smile soft software solution solve some someone something sometimes soon sorry sort sound source space speak spell spelling spend split staff stage stand start state stay step still stop store story strategy stream street strong structure student study studying style subject submit success successful such suggest sum summary support sure switch syntax system table take talk target task teach team tell term test text thank their theory therefore think thought thousand through time timetable title today together tomorrow tool top topic total touch toward track train tree true try turn type under understand unit until update upon use useful user usual usually value variable verify version video view visit wait walk want warm watch water week weekly welcome well west what wheel whether white whole whose wide window wish word work working workspace world worry write writer writing wrong year yes yesterday yet young zero ' +
    'python java javascript typescript html css sql react node vite express firebase firestore gemini ai pdf markdown pen highlight highlighter bold italic heading bullet checklist quote token tokens focus timer break routine streak calendar january february march april may june july august september october november december sunday monday tuesday wednesday thursday friday saturday today yesterday tomorrow holiday india global ' +
    'physics chemistry biology algebra geometry calculus statistics economics geography sociology psychology literature grammar essay thesis summary notes revision recall exam quiz test homework assignment lecture syllabus textbook diagram graph chart formula theorem lemma vector matrix array string boolean integer float double pointer struct class object method function recursion iteration algorithm database query table server client browser security privacy encrypted verified account login logout signin signup profile theme light ocean warm sage dark lined grid dots blank'
  ).split(/\s+/)
);

// Fast Damerau-Levenshtein distance with early exit threshold
function damerauLevenshtein(a: string, b: string, maxDist = 2): number {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > maxDist) return maxDist + 1;
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    let rowMin = Infinity;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        dp[i][j] = Math.min(dp[i][j], dp[i - 2][j - 2] + 1);
      }
      if (dp[i][j] < rowMin) rowMin = dp[i][j];
    }
    if (rowMin > maxDist) return maxDist + 1;
  }
  return dp[m][n];
}

function getFuzzySuggestions(lower: string): string[] {
  const scored: Array<{ word: string; dist: number }> = [];
  for (const candidate of CORE_WORDS) {
    if (candidate.length < 3 || Math.abs(candidate.length - lower.length) > 2) continue;
    const dist = damerauLevenshtein(lower, candidate, 2);
    if (dist <= 2) {
      scored.push({ word: candidate, dist });
    }
  }
  scored.sort((a, b) => a.dist - b.dist || a.word.length - b.word.length);
  return scored.slice(0, 3).map((s) => s.word);
}

function matchCase(original: string, suggestion: string): string {
  if (original.length === 0) return suggestion;
  if (original === original.toUpperCase() && original.length > 1) return suggestion.toUpperCase();
  if (original[0] === original[0].toUpperCase() && original.slice(1) === original.slice(1).toLowerCase()) {
    return suggestion[0].toUpperCase() + suggestion.slice(1);
  }
  return suggestion;
}

/**
 * Checks text for misspellings, skipping Markdown code blocks, inline code, URLs, emails, and ignored words.
 */
export function checkSpelling(text: string, ignoredWords: ReadonlySet<string>): SpellIssue[] {
  if (!text) return [];
  const issues: SpellIssue[] = [];

  // Mask out code blocks, inline code, URLs, emails using spaces to preserve character offsets
  const masked = text
    .replace(/```[\s\S]*?```/g, (m) => ' '.repeat(m.length))
    .replace(/`[^`\n]+`/g, (m) => ' '.repeat(m.length))
    .replace(/https?:\/\/\S+/g, (m) => ' '.repeat(m.length))
    .replace(/\S+@\S+\.\S+/g, (m) => ' '.repeat(m.length));

  const wordRegex = /\b[A-Za-z']{2,32}\b/g;
  let match: RegExpExecArray | null;
  while ((match = wordRegex.exec(masked)) !== null) {
    const raw = match[0];
    const clean = raw.replace(/^'+|'+$/g, '');
    if (clean.length < 2) continue;
    // Skip ALL-CAPS acronyms (e.g. HTML, CSS, CPU, AI)
    if (clean.length <= 5 && clean === clean.toUpperCase()) continue;

    const lower = clean.toLowerCase();
    if (ignoredWords.has(lower)) continue;

    const startOffset = match.index + raw.indexOf(clean);
    const endOffset = startOffset + clean.length;

    const direct = TYPO_MAP[lower];
    if (direct && direct.length > 0) {
      issues.push({
        word: clean,
        start: startOffset,
        end: endOffset,
        suggestions: direct.map((s) => matchCase(clean, s)),
      });
      continue;
    }

    // Only flag words NOT in our core dictionary when they are very close (distance 1) to a known word
    // to prevent annoying false positives on rare domain terms or names
    if (!CORE_WORDS.has(lower) && lower.length >= 4 && !lower.includes("'")) {
      const fuzzy = getFuzzySuggestions(lower).filter((w) => damerauLevenshtein(lower, w, 1) === 1);
      if (fuzzy.length > 0) {
        issues.push({
          word: clean,
          start: startOffset,
          end: endOffset,
          suggestions: fuzzy.map((s) => matchCase(clean, s)),
        });
      }
    }

    if (issues.length >= 60) break;
  }

  return issues;
}
