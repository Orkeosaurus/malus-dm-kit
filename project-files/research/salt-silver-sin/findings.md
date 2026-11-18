# Salt, Silver, and Sin: findings for Malus

Nov 17, 2026 · @Dustin

## At a glance

The series' biggest lesson for Malus is memory: in almost every session something was wrong or unknown (who holds an item, who paid whom, an NPC's name, a promised consequence), and an AI DM with a structured log can turn that human weak spot into a strength. The second is that the GM ran the table by asking players to describe, which is exactly what Rule Zero needs. 31 findings below, ranked by value; 13 are high.

| # | Finding | Value | Touches | Overlaps with |
| --- | --- | --- | --- | --- |
| 1 | Keep an "open accounts" list: promises, debts, who carries what, coin carried vs banked, banked rolls | High | Campaign log, DM Helper (status, watches) | Clocks & wages, NPC cards |
| 2 | Whisper the knowledge to the PC who earned it; the player tells the party | High | DM instructions, panel whispers | GM practice (spotlight) |
| 3 | Hand the description to the player at fixed moments | High | DM instructions | GM practice (spotlight) |
| 4 | Say what success buys before the roll; every critical pays something | High | DM instructions, campaign log prep | GM practice (stakes) |
| 5 | Never hang a key step on one skill; check skills against who is coming | High | DM Helper, prep | GM practice (three clues) |
| 6 | Put Fortune, Resolve, Fate, Resilience and Dark Deals on the result card, with the price | High | Panel, DM instructions | GM practice (reminders) |
| 7 | Show the modifier stack; audit what Foundry adds and what it misses | High | Panel, Foundry system, sheets | none |
| 8 | An absent-player protocol | High | DM instructions, session-zero, campaign log | GM practice, recaps |
| 9 | Run the Up in Arms pursuit rules when the party runs | High | DM instructions, DM Helper, clocks | Fight sizing |
| 10 | A fixed travel-day loop with one job per PC | High | DM Helper travel, DM Tools weather | Clocks & wages |
| 11 | A between-adventures procedure (Core) | High | DM instructions, DM Helper, campaign log | Clocks & wages |
| 12 | Open from the log's last scene; close by asking what they plan next | High | DM instructions, campaign log | GM practice, recaps, local model |
| 13 | Check the record before a PC says something false or costly | High | DM instructions, campaign log, panel | NPC cards |
| 14 | A "where do we stand" reset after a long gap | Medium | DM instructions, handout | GM practice, recaps |
| 15 | An upkeep "due" list after fights and at dawn | Medium | DM Helper status | GM practice (Corruption) |
| 16 | Hirelings in play: a +10 helper, a sounding board, never forgotten | Medium | DM instructions, DM Helper hire | Clocks & wages |
| 17 | A new PC joining, or replacing a dead one | Medium | DM instructions, session-zero | none |
| 18 | Fights: enemy morale, rout, allies off the tracker | Medium | DM instructions, combat lines | Fight sizing |
| 19 | Small standing jobs, and players rolling the world's dice | Medium | Panel (Roll buttons), DM instructions | none |
| 20 | Split party and one-on-one scenes | Medium | DM instructions, whispers | GM practice (spotlight) |
| 21 | Scene readiness: no live map building; ask a question before long work | Medium | Foundry scenes, prep | Pre-session check |
| 22 | Pacing breakers for long debates and stalled scenes | Medium | DM instructions | GM practice |
| 23 | Investigation techniques that worked | Medium | DM instructions, prep | GM practice (clues) |
| 24 | NPC introductions that stuck | Medium | DM instructions | NPC cards |
| 25 | A marked out-of-character huddle before big talks and plans | Medium | DM instructions | Local model (table-talk screen) |
| 26 | Corruption and Psychology as priced choices | Medium | DM instructions | GM practice (Corruption) |
| 27 | Player notes journals | Medium | Foundry journals | Local model (scribe) |
| 28 | Report-back scenes with patrons | Medium | DM instructions | Clocks & wages |
| 29 | Price preparation aloud; huge set pieces as a scored contest | Medium | DM instructions, DM Tools clocks | Fight sizing |
| 30 | Small games in downtime (pub games, camp activities) | Medium | DM instructions | none |
| 31 | A geography handout: places in days of travel | Medium | DM Tools, handouts | none |

"NPC cards", "recaps", "pre-session check" and "rules clerk" are parts of the table-extras brief (`briefs/dm-table-extras.md`), a fourth build that is designed but not built yet. Small additions to all the builds in flight are listed together further down.

## High-value findings

Episode numbers are playlist positions (001 to 071); times are from auto-captions and approximate. "Seen" lists the clearest examples, not every one.

### 1. Keep an "open accounts" list

The single most repeated time-waster was state nobody owned: who holds the dangerous item, whether the patron paid, how much coin is carried versus banked, what a banked roll was for.

- **Seen:** 039 to 041 (the GM searched three sheets on air for a plot item, then allowed a retcon); 039 (a one-day promise nearly broken because the party slept first); 043 (nobody could say if a patron had paid); 049 (the token marking them as the elves' friends was on no sheet); 057, 060, 064 (carried vs banked coin, up to 15 minutes each time); 063 (a fumble banked as next session's cliffhanger was forgotten); 064 (a bounty the hunt hung on never had a number); 070 (banked rolls in the chat log nobody could label).
- **For Malus:** one section in `campaign-log.md`, "Open accounts": Promises (to whom, what, by which game date), Debts (both ways, amount, since when), Carried things (plot items and anything tainted: which PC's actor, since when), Coin (carried per PC, banked and where), Banked results (a roll made now whose effect lands later, with a label), Held scenes (for an absent player). Every reward gets a number when it is offered. `status` prints the list; a dated promise becomes a watch, so the DM warns in the fiction before a rest or journey breaks it. When an item changes hands the DM moves it between actors in the same reply.
- **Touches:** campaign log, DM Helper (`status`, watches), character sheets.
- **Overlap:** clocks and wages (a deadline is a small clock; debts sit beside the wage ledger). NPC cards already carry each NPC's "Promises, debts and grudges"; this is the party-side list. The scribe (local model) can feed it but should not own it.

### 2. Whisper the knowledge to the PC who earned it, and let the player tell the party

The cleanest fit with Rule Zero in the whole series: the GM sends what one PC learns privately, and the player passes it on in their own words.

- **Seen:** 049 \[0:40:09\] ("I'll whisper it to you and let you put it in your own words"; the player delivers the lore nervously, in character); 067 \[1:50:32\] (a private message so one player reveals the horror through their PC's reaction); 064 \[1:05:13\] (one Hard Perception, two PCs each get a different find, told not to share yet); 064 \[0:52:00\] (each PC's read of an NPC given in terms of that PC's own trade); 044, 055, 056, 063 ("as a dwarf you would know...").
- **For Malus:** after a test that several PCs pass, the DM sends each a different fragment as a `[whisper PC]` block, worded from that PC's career or background, graded by SL (plain fact; one telling detail; on a critical, a callback to an earlier logged event). The story box says only "you each noticed something". In prep, write key clues as two or three fragments tagged with the skills and backgrounds that catch them.
- **Touches:** DM instructions (clues, whispers), campaign log "Next up", panel whispers (already built).
- **Overlap:** GM practice (spotlight, secrets and clues). **Watch out:** the whisper states what the PC perceives or knows, never what they conclude or feel.

### 3. Hand the description to the player at fixed moments

The GM stated the mechanical result and the outward consequence, then asked one player one question; these answers were the session highlights and the most-quoted jokes.

- **Seen:** kills and miracles in nearly every fight (030, 045, 053, 059, 071: "what does it look like as you kill this one?"); dreams after a failed Cool test (050, 051, 070); failures ("what's distracting you?" 052, 058; "what do you think that fumble looks like?" 064); Psychology (030, 046: even a forced flight gets "what do we see as you turn and flee?"); mood rounds at camp, thresholds and session end (046, 052, 065, 067, 068).
- **For Malus:** a short table in the DM instructions: moment, what the DM states, the one question. Rows: killing blow on a named foe; miracle or spell landing; failed Fear, Terror or Corruption-linked test; a fumble with no rules table; a dream; arrival after a long arc; a death. One question, one player, about once a scene, aimed at whoever has had least spotlight; the player may pass. A critical failure that would give a PC a false belief is offered as a choice first, as at 055 \[1:35:31\]: "some consequence flows from your misunderstanding; okay, or Fortune it?"
- **Touches:** DM instructions. **Overlap:** GM practice (spotlight). **Watch out:** the GM broke this at 069 \[0:12:43\] (narrated a PC's thoughts at length) and 051 \[0:35:24\] (narrated a comic action for a PC); both landed at that table, both break Rule Zero.

### 4. Say what success buys before the roll, and make every critical pay something

Rolls felt fair and finite when the exchange rate was stated first, most often as a number of questions.

- **Seen:** 019 \[2:28:09\] ("why don't you ask me four questions"); 060 \[0:43:32\] (Gossip run by Core p. 123 as read aloud: one fact plus one per SL, the rest of the table suggests topics); 061 \[1:18:14\] (a crime-scene search run "as if it's a gossip roll", each SL a question, count kept aloud; 70 minutes that did not drag); 052 \[0:10:40\] (a Track crit becomes five questions); 051 \[1:37:23\] ("3+ SL finds a shortcut" stated first, then cheered); 065 \[1:48:26\] (surplus SL becomes a player choice between named benefits); crits on resistance or mundane tests paid in information or a token (051, 052 "your next Cool test is one step easier", 066, 067: a cold trail still yields a torn button).
- **For Malus:** default line before information tests: what one success buys and what each extra SL adds. Focused players ask that many questions; unfocused ones get that many items from the prepared clue list, most relevant first. If the answer is not available here, say where it might be. A critical always buys something: a fact, a carried bonus, or a choice from named benefits.
- **Touches:** DM instructions, campaign log prep. **Overlap:** GM practice ("stakes before the roll" covers the failure side; this is the success side).

### 5. Never hang a key step on one skill; check skills against who is coming

Two of the worst stalls in the series came from a lead that only an absent PC's Advanced skill could open.

- **Seen:** 058 \[0:32:30\] (the only Track PC's player was away: about 15 minutes of circling, then a whole session spent backtracking to hire a tracker); 060 \[1:31:08\] (an idea gated behind Lore (Law) that nobody had: seven minutes of dead air, then posed as a riddle); good contrasts: 061 \[1:32:41\] (a carving reachable three ways, in grades), 051 \[0:45:37\] (nearest Lore at Hard, an unrelated one at Very Hard, so everyone rolls), 056 \[1:00:39\] (Outdoor Survival at Hard "for a different purpose"), 020 \[1:02:05\] (test redirected to the PC who has the skill).
- **For Malus:** a prep step: for each key clue in "Next up", list at least two skills or actions that reach it and check them against the PCs expected tonight. A DM Helper `who-has <skill>` lookup (present PCs, ranks, talents that add SL) so the DM hands the moment to that PC instead of asking "does anyone have...". An absent PC's skill is never the only route.
- **Touches:** DM Helper, DM instructions (prep). **Overlap:** GM practice (three clues per conclusion); the pre-session check is technical only, so this would be a separate prep line.

### 6. Put the reroll and rescue options on the result card, with the price

The four metacurrencies were mixed up in almost every session, and the biggest cheers came when the GM walked a player through the options before a big hit landed.

- **Seen:** 053 \[1:44:25\] (Fortune gone, so Fate avoids the damage or Resilience sets the die; the player sets a critical dodge; biggest cheer of the fight); 032 \[1:35:28\] ("burning, not spending", and what taking the hit would do, read out first); 068 \[2:09:23\] (sacrificing the armour on the location to cancel a critical, "a rule only in the equipment section"); 017 (Dark Deal reminder, Core p. 182 as cited, big reaction); 053 \[0:24:54\] (the sliding cost of failure read out before the Fortune decision); 064 \[2:37:03\] ("unspent Fortune is wasted" with minutes left). Counter-examples: 063 \[0:50:44\] (Resilience offered for a low-stakes chat without saying it is permanent); 021 \[1:41:39\] (a reluctant player leaned on to take a Dark Deal); 057 \[2:42:35\] (routine travel rolls drained Fortune before the dramatic scene).
- **For Malus:** after a failed test, the panel's result card lists the options the PC actually has, each with its price in plain words: reroll (1 Fortune), +1 SL (1 Fortune), set the result (burn 1 Resilience, permanent), avoid the damage (burn 1 Fate, permanent), Dark Deal (reroll for a Corruption point), sacrifice armour against a critical. The DM states what is at stake once, neutrally, and never urges. About 20 minutes before the planned end, the DM says who still holds Fortune.
- **Touches:** panel (result card), DM instructions. **Overlap:** GM practice already writes these reminders as DM behaviour; this moves them onto the card where the decision is made.

### 7. Show the modifier stack, and audit what Foundry adds and what it misses

Wrong totals in a lethal, open-dice game are the worst kind of DM error, and this table made many.

- **Seen:** 004 \[0:26:33\] (one grapple fight, about 55 minutes, mostly adding +20 outnumbered, +10 per Advantage, -10 Entangled); 007 \[0:19:28\] (the weapon button added Advantage, the skill button did not: one roll 30 too high); 048, 065, 068 (Fatigued never applied by the sheet); 049 \[0:22:23\] (talents that add SL are "the most easily forgotten part of the system"); 053 \[1:18:31\] (3 to 4 minutes per bow shot of arithmetic); 032 \[0:58:32\] (size damage multiplier forgotten); 053 \[1:04:12\] (Fear applied as -2 SL; Core has a flat -1 SL against the source); 058 \[0:55:39\] (a PC's max Wounds 4 too low for years from a wrong size field).
- **For Malus:** a one-off audit, written up for the DM: which modifiers the WFRP4e system applies by itself (conditions such as Fatigued, talents, Advantage, size, outnumbering) and which it does not. The `> Test:` line and the result card show the stack ("Hard -20, Fatigued -10, Hunter's Eye +1 SL"). Check every PC's derived values (Wounds, Move, encumbrance) once at session zero.
- **Touches:** panel, Foundry system settings, character sheets. **Overlap:** none; it protects "real rules, open dice" and fight sizing's "book numbers".

### 8. An absent-player protocol

Attendance ran three to five of five; with three players, one absence is a third of the table.

- **Seen:** 021 \[0:09:08\] (absent PCs and every effect they had running vanished mid-fight; a PC nearly died); 018 (the three present chose not to enter a dangerous place without the others; a quorum rule stated); 048 \[0:20:03\] ("no benefit from last session, no penalty either"); 035 \[0:14:18\] (a returning PC was "left behind minding the shop" and the next scene opens on him); 042 (a six-minute recap by one player for one returner); 059 (with only two players, a side story with other characters in the same world, declared canon); 070 \[0:11:15\] (an absentee had watched the recording).
- **For Malus:** in the table agreement: an absent PC is offstage somewhere safe and plausible; their running effects end by the rules; scenes that belong to them go on the "held" list; no benefit and no penalty. If a book fight would resume short-handed, the DM says plainly that it runs at the book's numbers and the players choose to wait or go. On return: a headline whisper of what touches their PC, one question ("while the others did X, what was your PC doing?") settled with at most one test, any missed downtime run then. The XP rule for missed sessions is agreed at session zero.
- **Touches:** DM instructions, session-zero, campaign log. **Overlap:** GM practice (session zero, "Previously..."); recaps already go to every player; fight sizing (head count for made-up fights uses who is present). **Watch out:** a hireling must not stand in for the missing PC.

### 9. Run the Up in Arms pursuit rules when the party runs

Deaths stand in Malus, so a fast, book-legal way out of a fight going wrong matters.

- **Seen:** 021 \[1:31:59\] (switch from rounds to pursuit: start at distance 1, escape at 3, everyone rolls Athletics, a runner can make an obstacle; escape in one round of rolls); 033 \[0:10:49\] (a boat chase: half must use a movement skill, the rest pitch other skills; the Up in Arms obstacles table reskinned to the sewer); 054 \[1:55:29\] (a stalker shaken with one contested Stealth); 069 \[1:41:28\] (the GM laid out why a foot chase could not work, then asked what hunters do instead).
- **For Malus:** when the party flees, or chases, the DM ends the round and switches to the Up in Arms pursuit procedure as written, with the gap shown as a Global Progress Clock. A DM Helper `pursuit` call could hold the distances and roll order.
- **Touches:** DM instructions, DM Helper, DM Tools clocks. **Overlap:** fight sizing (fair warning) has no retreat mechanic. **Watch out:** the 033 GM raised the escape distance by one for local knowledge; that needs a story reason, as with any change.

### 10. A fixed travel-day loop with one job per PC

About a quarter of the series is wilderness travel; it worked when every day ran the same loop and failed when it was improvised.

- **Seen:** 051 \[0:05:07\] and 065 \[0:12:14\] (fixed daily order, 10 to 20 minutes a day once learned); 047, 049, 051, 058, 069 (players roll the weather, the GM states its one mechanical effect: mist -1 SL to Perception, heavy rain -2 SL to Track); 047 \[1:36:12\], 049 \[0:47:21\] (the scout's success turns the day's encounter into forewarning and a choice); 048 \[2:27:13\] (getting lost produced a stone circle, not just lost time); 048 \[1:03:08\] (a stated push-your-luck ladder: each further stretch one step harder); 071 \[0:57:13\] (an event shown as a week-old trail of another faction); 058 \[1:11:09\] (standing travel roles written into a shared party-notes handout mid-session); 048, 052 (a camp-bound PC idle for an hour).
- **For Malus:** a DM Helper `journey-day` card in fixed order: date and stage; weather with one standing modifier line (DM Tools sets the FX and ambience from it); rations and conditions from `status`; each player says what their PC does today, resolved with one Core test each; the Core p. 262 event check, shown where possible as a trace of an offstage clock; then narrate. Standing roles live in a party-notes journal so "your usual travel rolls" takes one line.
- **Touches:** DM Helper travel, DM Tools weather, ambience. **Overlap:** clocks and wages (days pass, wages fall due, clocks leave traces). **Watch out:** the job and camp menus the GM used come from Deft Steps, Light Fingers (named at 066 \[1:42:45\]), which Dustin does not own; use only the shape, Core tests and owned tables. Herb gathering can use the Death on the Reik Companion, which he owns.

### 11. A between-adventures procedure, from the Core

Downtime was the GM's favourite part and the engine for career change and money pressure, but it ran from memory and left knots.

- **Seen:** 040 to 042 (two Endeavours each, one Events roll per player; two results played as 20 to 40 minute scenes using existing NPCs, yielding a trainer, a nemesis and a contact); 041 (the table found by reading aloud that unbanked money is lost and banked money cannot be drawn mid-adventure); 060 \[0:22:19\] (nobody knew their coin; fixed with the Income test as walking-around money, 15 minutes); 044 \[0:10:12\] (career change: the GM asked why, and offered that the new career is an unseen part of the PC's past); 053 \[0:28:28\] (a new Herbalist gets the herb rules as a personal handout).
- **For Malus:** a fixed order: say how much game time passes; Money to Burn; one Events roll per PC, rolled by the player; Endeavours by the Core count; income by Status; then advance clocks and wages for the time passed. An event that needs "a friend, rival or ally" uses an existing NPC card before a new one is made, and plays as a short scene with a choice in it.
- **Touches:** DM instructions, DM Helper (a `downtime` call could roll the events table and Status income), campaign log. **Overlap:** clocks and wages (one shared "time passes" step). **Watch out:** the GM also used Endeavours from books Dustin does not own; use the Core chapter only.

### 12. Open from the log's last scene; close by asking what they plan next

The GM's best openings came after he re-watched the last few minutes of the previous session, and his best prep came from asking the table what they meant to do.

- **Seen:** 051 \[0:02:04\] and 068 \[0:03:06\] (re-listened to the end of the last recording; a player: "such a good call"); 063 \[0:01:33\] (he did not, had "zero recollection", and a banked cliffhanger vanished); 057 \[0:01:34\] (players recap, he quizzes on the one clue that matters, gets blank faces, re-plants it); 064 \[0:01:34\] (his part of the recap is where each PC stands, not plot); 056 \[2:35:42\] ("what do you want out of your dinner with the lord?": two weeks to prepare exactly that); 063 \[2:15:07\] (players write next session's intent in chat); 065 \[1:53:27\] (the last roll is tomorrow's encounter check, so he knows what to prep).
- **For Malus:** before the session the DM re-reads the last scene's end state and "Open accounts". The opening: players recap first, then the DM adds one fact they missed, one question on the clue that matters tonight, and a three-line "where you stand" (place, time, anything ticking on each PC). The close: "What do you each mean to do next time?", answers written into "Next up" so prep targets them.
- **Touches:** DM instructions, campaign log. **Overlap:** GM practice ("Previously...", end of session), written recaps (table extras), the scribe (local model) as a fact check.

### 13. Check the record before a PC says something false or costly

Across 60 sessions players kept stating guesses as facts to NPCs; the GM's short out-of-character check saved several scenes without playing the PC.

- **Seen:** 062 \[0:57:26\] ("are you intentionally lying, or...?", a 30-second refresher, then the player chooses); 057 \[0:31:46\] (a heresy accusation: is it based on something? here is how grave it is); 060 \[1:28:03\] ("your characters would remember how that man left this lord's service"); 036 \[0:30:59\] (a demand about to be relayed wrongly); 040 and 042 (a murder misattributed in a report to superiors); 071 \[2:27:54\] ("you told me, not this man"; then he gave way, because nobody had a record).
- **For Malus:** tag what the party knows about a mystery by source: seen, told by (name), or assumed. When a player is about to tell an NPC something the record contradicts, or make a move with heavy consequences in the setting, the DM sends one out-of-character line with the fact, its source and the likely consequence, then lets the player say whatever their PC says. If they keep the wrong version, the NPC acts on it.
- **Touches:** DM instructions, campaign log, panel (an out-of-character style the narrator voice does not read). **Overlap:** NPC cards ("Knows" and "Players know" fields). **Watch out:** state the record and the consequence, never what the PC believes or should say.

## Medium-value findings

### 14. A "where do we stand" reset after a long gap

- **Seen:** 022 \[0:29:05\] (a guided review by questions, then "think of them as factions; what connects them? where is your part?"; a player thanked him); 033 \[1:08:50\] (12 minutes with the regional map, ending "does that accord with your memory?"); 055 \[1:10:31\] ("I can't even remember why we're here"); 061 \[0:05:38\] ("what are you heading up there in search of?" and five minutes agreeing what counts as success); 063 \[0:14:13\] (after eight weeks off: "what do you want to achieve?", pressed for specifics until there was a one-line plan).
- **For Malus:** after a gap of three weeks or more, or when a player asks why they are here, the DM runs it: players state what they know, the DM corrects facts only, then each says what they want; the result becomes a short player-visible "Who wants what" handout. **Overlap:** GM practice, recaps. **Watch out:** at 022 \[0:55:03\] the GM walked a player to his answer; stop at facts and questions.

### 15. An upkeep "due" list after fights and at dawn

- **Seen:** 018, 021, 022 (healing, infection after Critical Wounds, Heal once per patient per encounter, worked out live each time); 022 \[2:47:42\] (exposure from a carried tainted item forgotten for six sessions); 046 \[0:27:54\], 032, 054 (buff durations and token dots nobody could decode); 051 \[0:03:05\] and 071 \[0:09:12\] (first act of the session is a Fatigue census, and players are unsure); 064 \[0:14:45\] (a hangover penalty survived only on a player's sheet); 067 (removing Bleeding leaves Fatigued); 068 \[0:48:04\] (starvation, Core p. 181 as cited).
- **For Malus:** extend DM Helper `status` with a "due" block per PC: conditions with source and when they lapse, blessings with rounds or hours left, injury recovery days, hangovers, rations and days without food, standing Corruption exposure, Corruption as n of threshold. Post it after each fight and each dawn. **Overlap:** GM practice (Corruption rules need a place to be remembered); wage ledger (same family of recurring bookkeeping).

### 16. Hirelings in play: a +10 helper, a sounding board, never forgotten

- **Seen:** 058 \[1:19:00\] (a tracker hired: players roll his name and his quirk from the GM Screen table, his token goes in a "hirelings" area with a health bar, all players can move him); 067 \[0:15:44\] ("he has no Fortune", so a PC leads and he assists at +10); 063 \[1:19:43\] (he asks the question the evidence has not answered, with a wrong guess of his own); 064 \[2:16:29\] (his Willpower rolled openly; a frightened youth released from the hunt); 064 \[0:13:15\] (skipping his round says what kind of employers they are); 052, 053 (a companion forgotten for whole fights, with no sheet after many sessions); 067 \[1:32:15\] (he dies offstage on a solo errand the GM suggested, with no specific warning).
- **For Malus:** hirelings get a token and an NPC card, assist rather than solve, speak up with an outsider's limited view, and test morale openly. Fair warning covers them: before a hireling goes off alone, the DM says what the risk looks like, and never proposes the solo job itself. **Touches:** DM instructions, DM Helper `hire`. **Overlap:** clocks and wages. **Watch out:** the series' tag-along mercenary had no wages; in Malus he would be a hireling with a contract.

### 17. A new PC joining, or replacing a dead one

- **Seen:** 029 (one-to-one creation; the new PC enters as a captive of the enemy the party is fighting, so his first short-term Ambition is ready-made; his old crew are people an existing PC grew up with); 030 \[0:06:10\] (he enters mid-fight at a run, and a Perception test lets him and that PC recognise each other); 066 (a new PC walks into camp with a grievance against one existing PC, built with the player beforehand; each veteran describes what the newcomer sees of their PC; the in-character briefing doubled as an audit of what the veterans thought mattered); 067 \[1:25:09\] (the newcomer's naive questions were welcomed: "we don't actually know what we're doing"); 030 to 035, 066 (catch-up XP until level with the lowest PC).
- **For Malus:** under full lethality, write the replacement routine now: the new PC enters where the party already is, with a tie to one existing PC agreed with both players, a ready-made short-term Ambition, and a catch-up XP rule set at session zero. **Touches:** DM instructions, session-zero. **Watch out:** the tie is offered to the players, not imposed; the DM writes no backstory for them.

### 18. Fights: enemy morale, rout, allies off the tracker

- **Seen:** 007 (one maimed, one runs, the fight ends in three rounds); 031 \[0:19:42\] (enemies roll Cool after watching the monster dissolve their own side; a messenger fails to fetch help); 046 \[1:27:13\] (the monster's own Psychology stops it switching targets); 053, 054 (the badly hurt monster flees; riders rout; the fight ends by rout, not extermination); 059 \[0:23:43\] (every enemy has a job at the start: dragging a net, beating a prisoner, which also shows the layout); 045 \[0:11:41\] (idle players roll the allied archers; NPC against NPC in one sentence); 071 \[0:02:04\] ("the enemy is bound by the same fatigue rules as you").
- **For Malus:** enemies test morale by their stat blocks and the Core rules, rolled openly; allied NPCs fighting other NPCs are narrated in a line or rolled by an idle player; the opening description of a fight says what each group is doing. **Overlap:** fight sizing. **Watch out:** never cut a book fight short; if the book has the PCs face them all, they do.

### 19. Small standing jobs, and players rolling the world's dice

- **Seen:** 047 \[0:12:05\] (the GM never rolled his own tables: "give me a d10"); 047 to 069 ("our weatherman", a job one player kept and a new player inherited at 066 \[0:05:36\] as his first roll); 069 \[1:23:28\], 070 \[1:56:09\] (target picked by everyone rolling a d10, "high roll's the lucky one"); 055 \[0:12:20\] (players roll NPC names off a table); 047 \[0:33:06\] (a player's roll sets a gambling NPC's skill).
- **For Malus:** open dice already; add `> Roll:` lines for world rolls (weather, event check, who is targeted, a name) addressed to a named player in rotation, giving the quiet player a die often. **Touches:** panel (gold Roll buttons for non-test rolls), DM instructions.

### 20. Split party and one-on-one scenes

- **Seen:** 035 \[1:13:36\] (a moving 17-minute private scene while four players sat silent; after the break he gave the four their own scene); 055 \[0:15:27\] (a 20-minute NPC confession to one PC, then four more minutes retold to the party); 052 \[1:51:00\] and 048 \[2:30:14\] (a waiting player idle for 30 to 60 minutes); 056 \[1:46:21\] (three parallel inquiries, one or two rolls each, 40 minutes for all three); 061 \[1:40:51\] ("let's leave you for a moment; you've still got two questions").
- **For Malus:** cut away from a one-on-one every few exchanges; give the waiting players a task before cutting; run private scenes as whispers alongside the main scene where they do not depend on each other. **Overlap:** GM practice (spotlight).

### 21. Scene readiness: no live map building, and ask a question before long work

- **Seen:** 020 \[1:19:28\] (about 25 minutes restoring a map and its lighting around a break); 047, 055 (minutes scrolling for a backdrop); 050 \[0:57:16\], 053 \[2:02:07\] (6 to 7 minutes building a battle map, and players read the wait as "a fight is coming"); 070 \[0:02:35\] (a new battle map also telegraphed a fight); 064 \[2:08:17\] ("while I do that, what are you thinking?"); 024 \[0:21:22\] (before a dungeon: approach, marching order, who carries which light, where you are heading); 070 \[0:25:55\] (candle 10 yards, lantern 20, Core p. 309 as cited, set on the tokens); 045 \[0:28:11\] (correct darkness left players unable to find their own token); 032 \[1:44:04\] (the GM must say aloud what one PC sees that others do not); 025 \[2:29:02\] (scouting by moving only the scout's player to the new scene, who then describes it).
- **For Malus:** "Next up" marks each likely scene as ready or words-only; scenes are built between sessions, quiet ones too, so a prepared map gives nothing away. Before any turn the DM expects to take long (tool runs, combat set-up, handouts), it first sends one line: a question to a named PC about the moment. Light radii follow the Core; each PC keeps a tiny self-vision radius. **Touches:** Foundry scenes, DM instructions. **Overlap:** pre-session check (technical only).

### 22. Pacing breakers for long debates and stalled scenes

- **Seen:** 055 ("anything else you wish to do this evening?" asked seven or more times; the session never reached its meeting); 035 \[2:23:30\] (a fizzling chase ended by summary, "the long and short of it", but late); 051 \[2:03:54\] (a 33-minute debate ended when a player called a vote and the GM enforced it); 063 \[1:49:16\] (after four sessions without a fight, a simple monster job with a reward: instant buy-in); 049 \[0:52:27\] (a player annoyed at tracking the same path a third time); 030 \[0:03:36\] (the players' own recap: "we just fought" for three sessions).
- **For Malus:** ask "anything else?" once, then move on with what comes next. When a debate passes about 15 minutes, restate the options and offer a vote. Log each session's main type (fight, talk, travel, investigation); after three of one kind, put a different, concrete opportunity on the table. **Overlap:** GM practice.

### 23. Investigation techniques that worked

- **Seen:** 051 \[0:39:59\] (the core find is free; the roll buys the inference); 054 \[2:13:40\], 055 \[1:25:17\], 066 \[1:55:57\] (absence as the finding: no warhorse prints, no claw marks); 063 \[0:26:23\] (raw pattern data restated whenever asked, never the conclusion); 019 \[0:19:55\] (a patron argues the innocent reading); 057, 060 (briefings delivered as one NPC's biased opinion); 062 \[0:43:47\] (a failed copy is a worse tool, not nothing); 008 (four discoveries dropped when players stalled); 071 \[1:42:09\] (honest negatives: "this axe could not have made those cuts").
- **For Malus:** add to the secrets-and-clues template: the innocent reading and who argues it; what absence shows; one floating clue to release when the table stalls. **Overlap:** GM practice (clues). **Watch out:** Socratic questioning ran long and read as grilling at 055 \[2:06:55\] and 069 \[1:53:50\]; one question, then facts.

### 24. NPC introductions that stuck

- **Seen:** 034 \[0:31:26\] (a merchant's cane, tapping until he is persuaded); 057 \[0:15:16\] (a lord pours the wine himself and admits he only knows it is costly; his first line is a question); 062 \[0:50:22\] (two officials contrasted by bearing; one turns "another shade greener" at every mention of heads); 060 \[2:25:08\] (a carter whose men groan when he starts on his broken wheel again); 063 \[2:00:55\] (one odd detail per inn kept three inns distinct); 062 \[1:14:11\] (the headman cannot speak frankly while the seneschal is in the room: an obstacle the players can remove); 056 \[1:09:16\], 063 \[1:33:28\] (the party's reputation arrives ahead of them, garbled).
- **For Malus:** NPC cards get a "tell" line (one prop or habit) and a "first line" (a question or a fear). **Overlap:** NPC cards (table extras).

### 25. A marked out-of-character huddle before big talks and plans

- **Seen:** 034 \[0:16:14\] ("do you want to talk about how to approach this merchant?": 15 minutes that made the audience work); 057 \[0:44:27\] (the NPC asks "what's on offer?", the face player flounders, the GM calls a time-out, the table builds an offer, the scene resumes on the NPC's question); 071 \[0:43:19\] to \[1:08:29\] (the plan forced into the open three times, with known facts and "that will probably fail" stated before they commit); 036 \[0:11:39\] (by contrast, the Charm roll fell to the PC who happened to be speaking, Fellowship 12).
- **For Malus:** a huddle block in an out-of-character style: what your characters would know, the question on the table, "talk it over and tell me". While it is open the quiet-table nudge pauses and table talk is not taken as addressed to the DM; afterwards the DM repeats the NPC's last line. Before big social scenes, the DM states the Status levers (Core: lower Status gives a penalty to Charm, 034 \[0:36:32\]; trappings worn set effective Status, 062 \[2:29:24\]) and asks who speaks. **Touches:** DM instructions, panel and bridge (huddle flag), DM Helper nudge. **Overlap:** the local model's table-talk screen needs to know a huddle is open.

### 26. Corruption and Psychology as priced choices

- **Seen:** 052 \[1:02:50\] (exposure as an escalating series, "I'm telling you, the player, what you avoided; your character has no idea", threshold stated); 052 \[1:40:10\] ("you can find a sample, but it opens you to another Corruption test"); 071 \[1:44:40\] (warning, choice, cost, tally against threshold); 050 \[2:04:23\] (a Lore test offered at the moment of risk); 030 \[0:12:16\] (each PC tests Terror when they first see the creature, not all at once); 046 \[0:07:12\] (Fear found misapplied on reading it aloud; extended Cool test toward the Fear rating); 051, 069, 070 (a PC attacks a friend under compulsion: buy-in first, then an escape ladder of tests the other players can win).
- **For Malus:** the DM offers risky knowledge with its Corruption price named, separates what the player is told from what the PC knows, and states the remaining threshold after each point. PC-against-PC compulsion needs a yes in the session-zero table agreement. **Overlap:** GM practice (Corruption exposure).

### 27. Player notes journals

- **Seen:** 066 \[0:13:44\] (each player has a private, player-editable notes handout only they and the GM see); 058 \[1:11:09\] (a shared party-notes handout); 049 \[0:15:18\] (a player typed the reason beside each Fatigue level); 051 \[0:02:04\] (a one-line summary a player wrote at the end of the last session); 064 \[2:30:28\] (players wrote an in-character letter "so our new characters can pick up where we left off").
- **For Malus:** one shared "Party notes" journal and one private journal per player, owned by them in Foundry. **Overlap:** the scribe (local model) can read them as a check.

### 28. Report-back scenes with patrons

- **Seen:** 040 \[0:30:22\], 041 \[1:40:44\] (each priest PC reports alone; the superior asks what happened, what they make of it, what should be done; refuses vague answers; sets policy partly on the answer; delivers a bought promotion in fiction); 039 (two patrons with honestly different priorities).
- **For Malus:** when an adventure ends and a PC has a patron, run a short report-back with those three questions and log the recommendation as a push on that faction's clock. **Overlap:** clocks and wages.

### 29. Price preparation aloud; huge set pieces as a scored contest

- **Seen:** 037 \[1:46:02\] (a session ahead, the GM explained the procedure, both sides' starting numbers and what each kind of preparation was worth); 038 (each round a named scene; players pick and justify any skill; net SL toward a threshold; both totals announced; the moment the party passed the enemy drew a cheer).
- **For Malus:** before a known danger, say what each preparation buys in Core terms and credit it by name when it pays. For a made-up crowd far too big for tokens, say plainly there are no mass-battle rules and run Extended Tests with two Global Progress Clocks. **Overlap:** fight sizing ("preparation makes fights easier"). **Watch out:** the mass-battle rules used are from a book Dustin does not own; never use this for a book fight.

### 30. Small games in downtime

- **Seen:** 060 \[1:07:23\] (arm wrestling as an extended opposed Strength test from Rough Nights & Hard Days, the NPC's rolls in chat; the loudest cheering of that session over a two-shilling bet); 047 \[0:33:06\] (cards while gossiping, Gossip Hard "because you're trying not to lose"); 057 \[2:08:30\] (camp activities; training the dog earned a bond point spent 15 minutes later).
- **For Malus:** offer one owned pub game or camp activity in quiet evenings, with open opposing rolls. Rough Nights & Hard Days is owned.

### 31. A geography handout: places in days of travel

- **Seen:** 055 \[0:43:31\] (village names and days of travel pasted into chat when a player got lost); 067 \[0:48:56\] (the regional map brought back after several sessions unseen re-anchored everyone); 065 \[1:05:41\] (a promise to make a map because village names were mixed up); 056 \[1:34:53\] (the place name typed onto the establishing image).
- **For Malus:** a player-visible journal listing known places with travel days between them, shown with the regional map when geography comes up. DM Tools title cards already name new places.

## Small additions to the builds in flight

These builds already cover much of what the series did well; the series adds a few concrete details to each.

**GM practice** (written to the PC, rehearsal pending)

- Rulings: when a rule was applied wrongly, let the earlier result stand and apply it correctly from now, saying so (032 \[0:58:32\]); keep a wrong-but-consistent ruling until a clean moment if switching mid-scene is unfair (046 \[0:17:31\]); check rulings for rules from other games ("rules bleed", 061 \[0:31:36\]); log table shortcuts too (an arrow-recovery rule only a player remembered, 050, 053).
- Motivation and Ambitions: a four-line block per PC in the campaign log (Motivation as a "why"; short and long Ambition; plus party Ambitions); Resolve when a PC acts on Motivation at a cost, not for what already pays (037 \[0:05:37\]); the player may claim it (051 \[2:38:47\]); re-set Ambitions at each new adventure (042). Do not copy the GM's habit of handing back Resilience (046) or Resolve for an Ambition (058); by the book those follow other rules.
- XP with reasons is confirmed: the flat 100 a session passed in silence, while the two reasoned awards (500 for a party Ambition, 250 for a delivered goal) drew reactions.
- Breaks: during a declared break, pause the quiet-table nudge and the narrator (051 \[1:25:21\]: the GM's mic stayed live through a private phone call). The GM's breaks worked best on a cliffhanger (064 \[1:21:30\], 069 \[1:12:33\], 071 \[1:27:15\]).

**Offstage clocks and wage ledger**

- Between-adventures procedure (finding 11) and the travel loop (finding 10) are the natural "time passes" moments; let them share one step with the clocks.
- A dated promise is a small clock (finding 1); a patron recommendation is a player-made push on a faction clock (finding 28).
- Travel events as traces of other factions' plans: a week-old beastman trail later traded to the headman as news (071 \[0:57:13\]); an old travel event reused as the reason the party is watched (044 \[0:21:47\]).
- The calendar answers "how long have we been away?", asked at 025 \[0:05:36\] and 063 \[1:09:30\] with no answer.
- A table shortcut worth a decision: the hired man fed himself unless he fought (057 \[2:04:51\]).

**Fight sizing**

- Preparation priced aloud before the fight (finding 29) is the visible form of "preparation makes fights easier".
- Avoid random-table brawls detached from the story: a d100 tavern encounter (036 \[0:48:34\]) produced the fight that nearly dropped two PCs; a player: the sewer enemies "couldn't take us out but five random thugs did".
- The honest anticlimax worked: a nemesis of three real months died to one arrow with no padding, and a "how do you feel" round carried the scene (071 \[1:37:06\]).

**Local model (chat screen and scribe)**

- The scribe should record banked rolls, held consequences and "who was told what", and tag facts seen, told or assumed (findings 1 and 13).
- Table talk during a huddle (finding 25) is table talk, not a message for the DM.

**Table extras** (recaps, NPC cards, pre-session check, rules clerk, soundscapes)

- "People you've met": group entries by faction or family (006 \[0:19:27\], 042 \[0:33:22\]); show it when an old thread resumes; add a fixed spelling and form of address at first appearance (one name drifted between three spellings, 042) and the table's nickname for the NPC (020 \[0:01:34\]). Screen new names against old ones: two NPCs with one first name stalled a scene (057 \[0:55:40\]).
- Recaps: the "Loose ends" list should match "Open accounts".
- Rules clerk: the lookups that ate the most table time were Fear and Terror, Broken, grappling and Entangled, size, poison, drinking and hangovers, starvation, light radius, disease, mounted dodge, armour sacrifice, and herbs (Death on the Reik Companion). Worth testing the clerk on exactly these.
- Pre-session check: players on the wrong scene and stale token bars cost time (053 \[0:26:27\]); a game-state line (who is expected, skills covered, scene ready) would sit beside the technical checks.
- Soundscapes: tie the wind or rain loop to the weather roll (050 \[0:34:46\]); the GM lost minutes fixing track and volume live (045, 046).

## Things to avoid

- **Dead air from lookups.** Ten to twelve minutes hunting one rule across several books happened many times (006, 033, 035, 046 "eight books open", 065). For an AI DM the same thing is a long silent tool run or a long rules quote: rule in a line, log it, check later. Reading a found rule aloud is worth it only when it sets the stakes (068: starvation, two days before the first test).
- **Building maps or hunting pictures during play** (020, 047, 050, 053, 055): the largest single loss of table time.
- **Narrating first, checking second:** weather rolled after the scene was described (039), a camp event staged on a one-day trip (042), a window smashed in a building that has none (034). Check time, distance, weather, the map and deadlines before describing.
- **The DM authoring a PC:** thoughts narrated at length (069), a comic action narrated for a PC (051), a player told what his own PC's aims are (042 \[0:55:40\]), a false certainty assigned on a failed roll without asking (054 \[2:25:30\]).
- **Hidden or joke information:** "a mysterious roll off screen" (066), false information on a failed roll as a joke (060 \[2:30:16\]), out-of-character secrets told after a failed Intuition test without a table agreement (041, 066). Malus has open dice.
- **Generous metacurrency in a lethal fight:** Fate burned to skip one round's damage and then refunded, plus Fortune every round (038). Full lethality says no.
- **House rules presented as rules:** a rising Sin chance for repeating a miracle (031, 032, 045), a critical on a minion as an instant kill and no hit locations for NPCs (030, 045, 053, 059). Foundry automates criticals and locations, so these would save no time; book rules apply.
- **Leading questions toward the GM's own answer** (022, 055, 062, 069), and leaning on a reluctant player to take a Dark Deal (021).
- **Long solo monologues while others wait** (035, 055, 060) and long chatter while the GM sets up (030, 031, 053, 065).
- **Unstable or clashing names** (019, 040, 042, 057): fix spelling and title at first appearance.
- **Flat XP with no reasons** in most sessions: the awards with reasons were the only ones the players reacted to.
- **Sending a hireling off alone on the GM's own suggestion** without saying what the risk looked like (067).

## Patterns across the series

- **Talk carried the campaign; fights were the slow part.** Whole sessions of negotiation, investigation and camp talk were the ones players praised. One cave fight ran four sessions; a fight with one large beast took about 50 minutes. Every scene that changed someone's standing, money, relations or orders held the table.
- **The GM ran the table by asking.** Recaps, kills, dreams, failures and moods came from the players; his own narration was places, NPC voices and consequences. This is the habit most directly portable to an AI DM bound by Rule Zero.
- **Memory was the weak point.** At a fortnightly pace, something was wrong or unknown in nearly every session, and the fix was always a live pause. A structured log (accounts, provenance, cast) is where an AI DM can do better than a human.
- **Attendance shaped everything.** Three to five of five every session; absences decided whether a fight was run, a lead could be followed, or the main story was played at all.
- **Visible procedure made bad luck acceptable.** Players took a worse encounter calmly when the GM said how it was rolled (052 \[0:50:59\]); fumbles produced the loudest laughs and running jokes still quoted 14 sessions later (064).
- **Players attach to small owned things:** a trained dog, a book of grudges, the weatherman job, an heirloom axe, a letter written "so our new characters can pick up where we left off" (064).

## Rule conflicts, decided items and sources

**Already decided, so mentioned only:** the series used the Up in Arms Group Advantage pool throughout and coached non-fighters toward Assess (019 to 021, 030, 045, 053, 066). Group Advantage is OFF in Malus (Dustin, 2026-11-15); not re-raised.

**Books the GM used that Dustin does not own:** Deft Steps, Light Fingers (journey and camp jobs), the mass-battle rules in 038, and extra Endeavours and careers from several supplements. Only the shapes are borrowed. All campaign plot, NPCs and Nordland setting stay out.

**Owned books the GM used that Malus can use:** Death on the Reik Companion (herbs; possibly river travel), Rough Nights & Hard Days (pub games), the GM Screen (name and quirk tables), Tribes & Tribulations (troll facts, 067), Up in Arms (pursuit, obstacles), and a building-plans book at 034, probably Buildings of the Reikland. Core page numbers in this doc are as cited on air; check them before writing them into instructions.

**How it was reviewed:** all 71 playlist entries (about 185 hours, Dungeon Musings, 2019 to 2023). Captions for 70; episode 002 (character creation) has none, so only its frames were seen. 15 frames from every video. Every transcript was read in full by ten Fable readers plus one for the last four, and the findings were merged and ranked from their notes. The campaign stops unfinished at chapter 67 (episode 071). Episode 059 is a separate 2e one-shot.

**Files:** transcripts in `/mnt/project-files/research/salt-silver-sin/transcripts/` (index in `index.tsv`); the readers' timestamped notes in `/mnt/project-files/research/salt-silver-sin/notes/`; a copy of the transcripts and raw captions on the PC at `J:\warhammer fantasy roleplay\_research\salt-silver-sin\`.
