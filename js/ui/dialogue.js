// What the flame says. Lines are short (the bubble is small), warm, and never
// scold — the worst it does is sulk.

const MOOD_LINES = {
  sleepy: [
    "mmf… five more minutes.",
    "morning. what are we burning today?",
    "I'm barely a candle right now.",
    "wake me when you pick something.",
    "low and slow. for now.",
  ],
  determined: [
    "the day isn't over yet.",
    "still time. still time.",
    "one thing. that's all I'm asking.",
    "evening rescue mission?",
    "I've seen comebacks before.",
  ],
  happy: [
    "ooh, that's the good stuff.",
    "warmer already.",
    "keep going, I like this.",
    "look at us being people who do things.",
    "more. I want more.",
  ],
  blazing: [
    "PERFECT DAY. I'm incandescent.",
    "every daily, done. I could cook.",
    "this is my favourite temperature.",
    "you did the whole list. absurd.",
    "roaring. absolutely roaring.",
  ],
  azure: [
    "I've gone blue. that's the hot kind.",
    "everything. you did everything.",
    "this is the rare form. savour it.",
    "burning at a colour you don't see often.",
    "no habit left behind. incredible.",
  ],
  sulky: [
    "you left me cold yesterday.",
    "*flickers pointedly*",
    "I'm not mad. I'm just small.",
    "one check-off and I'll forget it happened.",
    "yesterday and I aren't speaking.",
  ],
  frozen: [
    "a freeze took the hit. you're welcome.",
    "streak saved. I spent ice on you.",
    "close one. let's not repeat it.",
    "I thawed us out. barely.",
    "the chain held. just.",
  ],
};

const EVENT_LINES = {
  firstOfDay: [
    "there it is. first spark.",
    "we're moving!",
    "and the day begins properly.",
  ],
  cheer: [
    "another one down.",
    "nice.",
    "that's the rhythm.",
    "chef's kiss.",
  ],
  lastOne: [
    "ONE left. I can taste it.",
    "one more and I go supernova.",
    "so close. finish it.",
  ],
  perfect: [
    "PERFECT. DAY.",
    "clean sweep!",
    "you finished the list!",
  ],
  allIn: [
    "EVERYTHING. even the weeklies.",
    "total clearance. I'm blue.",
    "nothing left on the board!",
  ],
  newBest: [
    "that's a personal best, you know.",
    "longest we've ever burned.",
    "new record. I'm keeping score.",
  ],
  milestone: [
    "look at this streak!",
    "we've evolved. check me out.",
    "I grew. that was you.",
  ],
  poke: [
    "stop poking me.",
    "I am made of fire, you know.",
    "boop.",
    "this is not a habit.",
    "okay, that one tickled.",
  ],
  cozy: [
    "…okay that's nice.",
    "*warm crackling*",
    "I'll allow this.",
    "mmmm.",
  ],
  undone: [
    "wait, we're taking that back?",
    "oh. okay. un-done.",
    "*dims slightly*",
  ],
};

const lastPicked = new Map();

// Random line that never repeats the previous one from the same pool.
function pick(pool, key) {
  if (!pool || pool.length === 0) return "";
  if (pool.length === 1) return pool[0];
  const prev = lastPicked.get(key);
  let line;
  do {
    line = pool[Math.floor(Math.random() * pool.length)];
  } while (line === prev);
  lastPicked.set(key, line);
  return line;
}

export function moodLine(mood) {
  return pick(MOOD_LINES[mood] ?? MOOD_LINES.happy, `mood:${mood}`);
}

export function eventLine(event) {
  return pick(EVENT_LINES[event], `event:${event}`);
}

export const STAGE_NAMES = [
  "Wisp", "Spark", "Flicker", "Flame", "Blaze", "Pyre", "Inferno", "Everburn",
];
