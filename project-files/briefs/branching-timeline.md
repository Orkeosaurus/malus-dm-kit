# Build brief: the branching timeline (what the party changes ripples out)

Design thread: "Build the living world timeline", 2026-11-26 (designed on Fable). Build on Opus,
two builds, following the implement skill's steps (workflow rule, 2026-11-21).
Status: **DONE. BOTH BUILDS LIVE, PC step PASSED 2026-12-23** on its first run (thread "Build the branching
timeline"; Dustin's "swarm it" and his card "Yes, in its turn"): checks 1 to 8, 34 PASS 0 FAIL, at eae83f72 (cloud
commit bece692). What the build settled is in the last section. Dustin answered "recc" (all recommended) to the six questions on 2026-11-26 at 6:27 PM Eastern, so
decisions 1 to 6 below are his. Do not re-ask them.
Spec issue: #45 (https://github.com/Orkeosaurus/malus-dm-kit/issues/45), a sub-issue of #30.

Read the world timeline brief first. This brief adds to it and changes none of its decisions
except the one named in decision 6.

## Goal

Dustin's words (2026-11-21): "branching timeline. if we intervene in an event that might create a
butterfly effect depending on how connected it is".

The world timeline's chain (its Build 2) already has a butterfly effect of one kind: when the
party really removes something, code cancels every event that strictly needs it, all the way down,
and a delay moves everything that needs the delayed event. That effect is all or nothing, and it
follows only strict needs.

This design adds the softer kind. Events can also lean on one another. When the party changes an
event, the events that lean on it might change too: more likely where the tie is tight, less
likely where it is loose, and weaker the further it travels. A changed event is stopped, moved
later or made smaller. Nothing is ever invented, and no model takes part in play.

Words used in this brief (the build adds them to the repo's `CONTEXT.md`):

- **Mark**: the DM's record that the party really did something to the world's future. The chain
  gives `gone`, `avert` and `delay`; this design adds `weaken`.
- **Changed**: an event that, because of a mark, does not happen, happens later or happens
  smaller. An event that runs by the book is not changed.
- **Lean**: a link written in the timeline data that says one event is shaped by another event or
  by a pillar without strictly needing it. A lean has a strength and an effect.
- **Ripple**: a change that reaches an event through a lean.
- **Step**: one lean crossed on the way from a mark. Strict needs do not count as steps.
- **Alternative**: a record a book itself gives for what happens when another event does not.

## What the books give (quote these, invent nothing)

- *Empire in Ruins Companion*, "We Must Do Something": the Third Battle of Black Fire Pass "is
  fated to happen in 2520 IC ... But the skeins of fate or the Characters' actions may change the
  future. The party may remove the threat of Waaagh! Ironjaw altogether or their actions could be
  the reason that his horde invades the Empire in 2520 rather than in the next few years." One
  passage gives all three outcomes this design uses: stopped, moved in time, and changed by what
  the Characters did.
- The data today (2026-11-26, `dm-kit/foundry/timeline.json`): 643 events, 58 of them from 2512 on,
  no pillars and no links yet. Among those 58, 21 names and 8 places appear in two or more
  records. The chain's Build 2 adds the End Times spine (60 to 120 events) with pillars and needs.
  So the leans to write number in the low hundreds at most.

## Decisions

Answered "recc" by Dustin, 2026-11-26:

1. **Connected means written down.** A link between two events is written into the timeline data
   once, with a strength (strong, medium or loose), and checked against a source. Code never
   guesses a link in play from a shared name or place.
2. **A ripple is a chance.** A strong link always carries. A medium one carries 2 times in 3. A
   loose one carries 1 time in 3. Code rolls once from the world's hidden seed. No model decides.
3. **Three effects only.** A ripple can stop an event, move it later, or make it smaller (its
   news travels less far and its mark on a region is shorter). It never makes a new event.
4. **How far.** Strict needs run the whole chain, as the chain build has them. Softer links stop
   after two steps, and the second step is weaker than the first.
5. **Weakened.** The DM can mark an event "weakened" when the party really hurt it without
   stopping it. It then happens one size smaller. Talk alone marks nothing.
6. **Alternatives from a book.** Where a book itself says what happens instead, the timeline may
   hold that record and use it. Only where a book states it. This is the one exception to the
   world timeline brief's "nothing replaces a cancelled event".

Left out for now, said to Dustin with the questions: the party making an event bigger by helping
it.

Worked out in the design from those answers. They are ours in the way `size` and `reach` are.
Dustin was told them with the brief and answered "ok" (2026-11-26, 6:43 PM Eastern), so they
stand; do not re-ask them:

7. **What sets a lean's strength**, judged once when the data is made:
   - strong: the source says the later event follows from, or was shaped by, the earlier one, yet
     does not say it could not happen without it (that would be a strict need);
   - medium: the same named figure, army or thing acts in both, by the sources;
   - loose: the same force (a people, a cult, a horde) in the same region within five years, by
     the sources, with no closer tie.
8. **What a lean does** is written on the lean: `stops`, `later` or `smaller`. `smaller` is the
   usual one. `stops` and `later` are written only where the source supports them. A strong lean
   that stops is a strict need and is written as `needs`; the lint refuses it as a lean.
9. **When a lean fires.** Only on a change that goes back to a mark. If the thing leaned on does
   not happen (or a pillar is gone early), the lean rolls at its own strength and does what it
   says. If the thing leaned on only happens smaller, the lean rolls one strength lower and
   `stops` becomes `smaller`. An event that is only moved later fires no lean, whether a mark or
   a ripple moved it: the chain already moves what strictly needs it, and that is all a move in
   time does.
10. **The second step.** An event changed by a ripple is step 1. Leans on it roll one strength
    lower (strong as medium, medium as loose, loose never) and can only make an event smaller or
    later, never stop it. The two lowerings do not add up: a second-step roll is one strength
    lower whatever happened to the event leaned on. Nothing leans further than step 2. An event
    stopped by a ripple still
    cancels everything that strictly needs it, as any event that does not happen does, and those
    cancellations carry the same step number.
11. **Smaller** means one size down, never below 1, and a region state half as long, rounded up.
    An event is at most one size smaller however many causes it has. Its words do not change.
12. **Later** means the days written on the lean where the source gives a span, and otherwise 100
    days (one season; ours). It moves the event's strict dependents with it, as a DM's delay does.
13. **The roll never changes for one world.** The same world seed, event and lean always give the
    same result, so taking a mark back with `restore` and making it again gives the same world,
    and the order of marks does not matter.
14. **What is safe from ripples.** Events that already happened in a running world, events before
    the world's start, and events that wait for an adventure are never changed. The record that
    ends the world can be stopped only through its strict needs and can be moved later by a
    ripple; `smaller` does nothing to it.
15. **No look ahead.** The DM gets no "what would happen if" question. A mark records what the
    PCs did, and its answer comes after. This keeps the DM from steering a PC.
16. **An alternative** is its own record with `instead` naming the event it stands in for, a
    source from a book (tiers 1 to 3, never the fan wiki), and its own date or, with none, the
    window of the event it replaces. It happens only when that event does not. It can be leaned
    on and needed like any event.
17. **Who writes the leans.** Opus, once, in the same kind of pass as the chain's pillars and
    needs, over the End Times spine and every event from the campaign's start year on. Every lean
    is rechecked against its source lines by a second Opus pass (the count is small). Dustin does
    not review the data; replies give counts only.

Settled by earlier rules, not asked: in play no model makes, picks, words or changes an event; the
engine is generic and holds no setting, place or person name; nothing of this is shown to any of
the three players and there is no doom meter; only what the PCs really did counts and "power" is
never measured; the DM never speaks, acts or chooses for a PC; book text stays out of the repo; a
book's record always wins over the fan wiki's.

## Design

### 1. The data: three additions to `dm-kit/foundry/timeline.json`

```
"events": [ {
  "id": "e-2520-some-battle",
  ...
  "leans": [ { "on": "e-2518-some-raid" | "p-some-warlord",
               "strength": "strong" | "medium" | "loose",
               "effect": "smaller" | "later" | "stops",
               "days": 400,                  // only with "later", only where the source gives a span
               "because": "Our own words, at most 120 characters.",
               "src": { "book": "...", "ref": "p. N" } } ],
  "instead": "e-2520-some-battle"            // only on an alternative: the event it stands in for
} ]
```

`version` stays 1: the new fields are optional and an older engine ignores them. `about` gains one
sentence saying that leans, their strengths and their effects are ours, read from the sources.

The lint (`tools/timeline/lint.mjs`) gains: `leans` is a list; `on` names an event or pillar that
exists and is not the event itself; strength and effect are from the lists above; `days` is a
whole number above 0 and appears only with `later`; `because` is text of at most 120 characters;
`src` has book and ref; a strong lean never has `stops`; an event does not both need and lean on
the same thing; nothing is dated before a thing it leans on; `instead` names an event that exists,
the alternative has a source of tier 1 to 3, and no event has two alternatives; an alternative is
not the end record. `because` is checked for copied words like `what` and `say`.

`tools/timeline/build-timeline.py` takes `leans` and `instead` from a fixes file and runs the copy
check on `because`.

### 2. The engine: `world-engine.js`, the plan

The chain build's `plan(data, state, cal)` gives `{days, happens, order, why}`. This build keeps
that and adds, per event, how it was changed:

- `size`: the event's size in this world (its own, or one down).
- `changed`: for each changed event, `{how: "stopped" | "later" | "smaller", step, by, through}`:
  the mark it goes back to, and "needs" or the lean's strength.
- `standing`: which alternatives happen.

Working it out, in plain steps:

1. Take the marks from the world state: `gone`, `averted`, `delayed` (the chain's) and the new
   `weakened`. A marked event or pillar is step 0.
2. Go through the events in day order, as the chain's plan does. For each one that is not done,
   not before the start and not marked:
   - if a strict need fails, it does not happen (the chain's rule); its step is the largest step
     among the things that failed;
   - otherwise look at each lean whose target is stopped, gone or smaller (not merely later) and
     whose target's step is 0 or 1. Work
     out the lean's strength for this case (decisions 9 and 10), roll it (below), and if it
     carries, apply its effect (decisions 10 to 12). The event's step is the target's step plus 1.
     Where several leans carry, the strongest effect wins: stopped, then later, then smaller; a
     later takes the largest number of days.
3. A `later` moves the event's day, so the plan is worked out again with that move added, until
   nothing changes. Step numbers bound this: three passes at most. The build's tests include a
   chain that needs all three.
4. An alternative happens when the event it names does not happen, on its own day rule.

The roll: `hash(seed + "|ripple|" + eventId + "|" + targetId) % 3`, with the engine's existing
FNV-1a `hash`. Strong always carries; medium carries on 0 or 1; loose carries on 0. One step lower
means the next row down, and below loose nothing carries.

News, coming lines, states and history then read `size` from the plan instead of from the record,
so a smaller event reaches less far and its state runs half as long. An event that does not
happen makes no news, as now.

### 3. The DM's side: `world` in `dm-helper.js`

- `{op: "weaken", id, why}`: the party really hurt this event without stopping it. Refused for an
  event that already happened, that waits for an adventure, or that is the end record. Kept in the
  world state as `weakened: {id: {why, day}}`. `restore` takes it back, as it does the other marks.
- Every mark (`gone`, `avert`, `delay`, `weaken`, `restore`) answers for GM eyes with what is now
  different because of it, at most eight lines: what no longer happens, what moves and by how
  much, what is smaller, and which alternative now stands. Each line names how it got there
  ("needs it", "a strong tie", "a loose tie, second step").
- `{op: "changed"}`: everything that now differs from the books in this world and the mark it goes
  back to, at most twelve lines, for a DM who starts a fresh conversation.
- `{op: "about", id}` also lists what the event leans on and what leans on it.
- `status`'s world line gains a count: "changed by the party: N".

No new alert, no new digest line and no chat message. None of these answers is ever shown to a
player.

### 4. The DM guide (`dm-kit/CLAUDE.md`, the world section the chain build writes)

At most eight lines, added to the chain's "mark what the party really removed" rule:

- Mark `weaken` only when the PCs' own actions in play really hurt an event that still goes
  ahead: its leaders killed, its supplies burned, its allies turned. Never for talk, plans or luck.
- You never ask what a mark would do before it is made, and you never tell a player what a mark
  did. The answer is for ruling the world truthfully afterwards.
- A changed event is told with the same words, only later, smaller, or not at all. Nothing takes
  the place of an event that does not happen unless `world` names an alternative, and then you
  tell that record as written.

### 5. Making the leans (once, when the data is made)

1. A script lists the pairs worth a look: for every event from the campaign's start year on and
   every spine event, the earlier events and pillars that share a name, a pillar, a place or a
   region within five years. It prints ids and sources only.
2. Opus reads each pair's source lines (on the PC or from staged copies, as the chain's pass
   does; the text stays in session scratch) and writes a lean, a strict need, or nothing, with
   `because` in our own words. Where a source states what happens instead, it writes an
   alternative.
3. A second Opus pass checks every lean and alternative against its source lines. A lean it
   cannot support from the lines is dropped.
4. The build, the lint and the copy check run. The reply to Dustin gives counts only: leans by
   strength and effect, alternatives, and how many pairs were looked at.

The size of the model work is reported before it is spent, as the world timeline brief requires.

### 6. The builds

- **Build 1: the engine and the marks.** The plan with leans, steps, the roll, smaller and later;
  `weaken`, `changed`, the fuller answers; the lint and the build script; the guide lines;
  `CONTEXT.md`. All proved on made-up chains. The real data has no leans yet, so nothing in play
  changes until Build 2.
- **Build 2: the leans and the alternatives.** Section 5, on the real data, then one PC step.

Both wait for the world timeline's Build 2 (the chain). Build 1 here shares `world-engine.js`,
`world.js`, `dm-helper.js` and `dm-kit/CLAUDE.md` with it and takes its turn in the build queue.

## Usage

Nothing in play calls a model. The DM's input grows by a few words on the status line and by at
most eight lines when the DM makes a mark, which is rare. The guide grows by at most eight lines.
The only model work is Build 2's pass over a few hundred pairs, once, sized before it is spent.

## Out of scope

Leans guessed in play. Made-up events or made-up alternatives. The party making an event bigger.
A "what if" look ahead for the DM. Any display for players. Changing a changed event's words.
Ripples through leans from an event that was only moved in time. More than two steps. Changing events that wait for an
adventure. Dustin reviewing the leans.

## Touches

Changed: `dm-kit/voice/foundry-module/malus-narrator/world-engine.js`, `world.js` (the chain's),
`dm-kit/foundry/dm-helper.js` (shared), `dm-kit/CLAUDE.md` (shared), `tools/timeline/lint.mjs`,
`tools/timeline/build-timeline.py`, `tools/test/world-engine.test.mjs`,
`tools/test/timeline-lint.test.mjs`, `tools/timeline/test_build_timeline.py`, `CONTEXT.md`,
and in Build 2
`dm-kit/foundry/timeline.json`. New: a pair-listing script in `tools/timeline/` with a test on
made-up data, and `dm-kit/build-test/branching-timeline/` for the PC step. Not changed: the
bridge, the panel, the Scene Maker, the watch files.

## How to check it worked

In the cloud, before the push (tests first, at the plan's seam, per the implement skill):
`node --test tools/test/*.test.mjs` with new tests on made-up chains for:

- the odds: over 3,000 seeds a medium lean carries about 2 times in 3 and a loose one about 1 in
  3 (within three points), a strong one always;
- the same seed gives the same result; restore then the same mark gives the same world; two marks
  in either order give the same world;
- the second step rolls one strength lower and never stops an event; nothing changes at step 3;
- an event stopped by a ripple cancels what strictly needs it, and those carry its step;
- a weakened event is one size smaller, fires leans one strength lower, and turns `stops` into
  `smaller`;
- smaller is one size down at most, never below 1, and halves a state's days rounded up; news
  reach follows the new size;
- later uses the lean's days or 100, and moves strict dependents with it;
- a move in time alone, by a mark or by a ripple, fires no lean; done events, events before the start and adventure events never
  change; the end record ignores `smaller`;
- an alternative happens only when its event does not, and never from a tier 4 source;
- each lint fault in section 1.

The lint passes on `timeline.json`. `python3 -m unittest discover -s tools/timeline -p
"test_*.py"`. `node --check` on each changed script. The full suite once at the end, then a code
review, then the commit.

In the PC step (`docs/agents/pc-step.md`; Foundry open, no player in the game), in the sandbox, on
a copy of the world state so the real one is untouched:

1. Deploy. `world {op: "changed"}` answers that nothing differs from the books.
2. Add three made-up test events tied by a strong lean and a strict need. Mark the first with
   `weaken`: the answer names the second as smaller and nothing else.
3. Mark the first with `avert` instead: the answer names what stops and what follows it, with how
   each got there. `status` shows the count.
4. `restore`: `changed` is empty again, and the same mark gives the same answer as before.
5. Let the calendar pass the smaller event's day: its news reaches a shorter distance than the
   same event unmarked.
6. Ask the sandbox DM one real question after a mark, "what's the news here?": it tells nothing
   about the mark, the ripple or the future.
7. No chat message reached a player's window, and the campaign's helper journal flags are the same
   before and after.
8. Build 2: the lint is clean on the real file, `about` on one real event shows its leans, and
   the counts match the build's report.

## What the build settled (2026-12-23)

Points the design left open, settled in the build. Each has a test in `tools/test/world-branch.test.mjs` unless
another file is named.

**Days**
- By the book an event's hidden day is moved to after what it needs and after what it leans on. So in a world nobody
  marked, 11 events of the real data can get another hidden day than before this build (two or three of them in any one
  world, 1 to 67 days on). Which events happen is the same. Two of the 11 can land one day past their own window, in 8
  and 5 worlds in a hundred; the rest stay inside theirs.
- A mark changes only events whose day comes after the mark's day. What a mark stops by strict needs alone is known at
  once, at step 0, whatever the days.
- An event a ripple moved keeps the move when it then lacks what it needs: it was moved first. One that a ripple stops
  is never moved. The plan is walked again until nothing changes; the cap of 12 passes is a guard only.
- Two separate moves that reach one event add up, as two of the DM's delays do.

**Steps**
- An event that lost several needs carries the step of the one furthest from its mark.
- A pillar an event ends sooner than the books do counts as gone early, for needs and for leans.
- An event with a mark of its own is as that mark has it; a ripple changes it no further.

**Alternatives**
- One comes on its own hidden day, or the day after the mark that called it up if that is later. Its roll shifts no
  other event's hidden day.
- An alternative that happens, and what needs one, is told as `Happens instead` with its way there and is not counted in
  `Changed by the party`. One that lacks what it needs itself is in neither world, so it is in no list and no lean on it
  fires.
- An alternative may be averted in its turn. An event already averted is refused a second `avert`. `weaken` is refused on
  an event that does not happen as things stand.
- Once an alternative has happened, the event it stood in for never does, even if the mark is taken back.

**Telling**
- `about` names an event's alternative only once the event does not happen (decision 15, no look ahead).
- `changed` cuts a mark's names at 8 a kind only when many marks share its twelve lines; a few marks are told in full.
- An anniversary is only of an event this world saw on its own day; the past, and a figure's last place, give the year an
  event came in this world.
- A smaller event's region state runs half as long, rounded up.

**The data (Build 2)**: counts only, Dustin does not read it (spoilers).
- `tools/timeline/list-pairs.mjs` gave 627 pairs over 93 events. One Opus pass read them against the sources; a second,
  independent one checked every tie: of 108, 71 kept, 35 corrected, 2 dropped. More came out of that check; the five ties written after it were read again
  by a third: 4 kept, 1 made weaker.
- In the file: 92 leans (73 strong, 13 medium, 6 loose; 84 smaller, 8 later, none stops), 18 new strict needs, 1
  alternative (tier 1, the only case found where an owned book says what happens instead). `timeline.json` has 722
  events.
- Over 300 made-up worlds by the books every linked event still happens and the end comes in its own window. Over 1,289
  single marks no answer runs past 5 lines, and every change goes back to its mark.
- A lean is written only where losing the other thing takes something from the later event or holds it up. Where it would
  make that event worse (a defender lost), there is none, unless the record tells that person's own deed.
- A departure from decision 17 (every tie the sources support is written): about five leans on events whose window runs
  over several seasons are left out, because the later event would be pushed far out of its own window.
