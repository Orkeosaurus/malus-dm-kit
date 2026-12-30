// Who may be in the game during a practice night (windows.mjs). s: { present: players in, gms: people's Gamemaster
// logins in, seats: owner's seats in }, each a list of names. The game's owner may be in when it starts, at a Gamemaster
// window or at the owner's seat (issue #168, the module's party.js ownSeat): that window is left alone and goes quiet.
// Nobody else is, and anyone who comes in later ends the night.
export const notNow = (s) => (s.present?.length ? `someone is in the game: ${s.present.join(", ")}` : null);
export const foreign = (now, before) => [...(now.present ?? []), ...(now.gms ?? []).filter((n) => !before.gms?.includes(n)),
  ...(now.seats ?? []).filter((n) => !before.seats?.includes(n))];
// the windows with a person's speakers: each must say that it is quiet
export const soundWindows = (s) => [...(s.gms ?? []), ...(s.seats ?? [])];
