// What Foundry does to the dice of a chat card it is given: it writes them down as text in the very list it was handed, so code
// that reads its dice after the card finds text (the PC, 2026-12-26: a ship's hands never bailed a drop). The stand-ins do it too.
export const asText = (card) => {
  if (Array.isArray(card.rolls)) card.rolls.forEach((r, i) => { card.rolls[i] = JSON.stringify(r); });
  return card;
};
