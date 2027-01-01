// Malus Narrator: the ways a letter travels and the books' own times, in one place (slow mail #183, brief
// project-files/briefs/slow-mail.md). Data only: mail-engine.js reads it.
// miles: a day's, by the book: Movement in miles an hour, 6 hours a day (Core p. 262, "Travel Times").
// A coach's 6 and a barge's 8 are in the table beside it, a horse's 7 is Core p. 316, a person's 4 the standard Human's.
export const WAYS = {
  hand: { miles: 24, say: "by hand", how: "someone on foot, Movement 4" },
  post: { miles: 36, say: "by the post", how: "with the coaches, Movement 6" },
  coach: { miles: 36, say: "by coach", how: "a coach, Movement 6" },
  messenger: { miles: 42, say: "by messenger", how: "a rider, a horse's Movement 7" },
  barge: { miles: 48, say: "by barge", how: "a barge, Movement 8" },
};
// A time a book gives between two places wins over the maps, either way round. Names are compared folded (mail-engine).
export const BOOK_TIMES = [
  { by: "messenger", ends: [["Black Fire Pass", "Blackfire Pass"], ["Altdorf"]], days: 11,
    source: 'Enemy in Shadows, "The Highways": Imperial messengers with fresh horses' },
  { by: "messenger", ends: [["Kislev's border", "Kislev's borders", "Kislev border", "the border of Kislev", "the Kislev border"], ["Altdorf"]], days: 6,
    source: 'Enemy in Shadows, "The Highways": Imperial messengers with fresh horses' },
];
export const SAME_TOWN_MILES = 3;   // no farther than this: the same town, delivered the same day
export const AT_MILES = 5;          // a PC no farther than this from where a letter waits is there
