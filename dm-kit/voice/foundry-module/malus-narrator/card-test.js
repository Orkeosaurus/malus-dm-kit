// Malus Narrator: a chat card's test, or null when it cannot be read. The system builds the test again from the card each time it
// is asked for, and throws once what it was rolled with is gone: after a pistol blew up in the hand, every reading of the turn's
// cards threw, and with it the next foe's attack and "> Combat: next" (second practice night, #194).
export function cardTest(m) { try { return m?.system?.test ?? null; } catch { return null; } }
// what the roll was for ({defending, previousMessage, speaker ...}): from the test, else as the card keeps it
export function cardContext(m) { return cardTest(m)?.context ?? m?.system?.testData?.context ?? m?.system?.context ?? {}; }
