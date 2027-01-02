"""A character's Death waits for their player's word on Fate: nobody is told dead before it (dying.py, #230).

A part of bridge.py, which holds the map and the rules of the parts.
"""
import time

import dying as DY
import gate as G
import rule_zero as RZ

import bridge as B


class DyingPart:
    """Methods of bridge.DM. The open choices, {first name in small letters: {pc, t: when, asked: has the table read it}}."""

    def _dying_player(self, pc):
        """The login name of who plays this character, or ""."""
        key = DY.first(pc).lower()
        return next((str(u.get("name") or "") for u in (B.HAND_STATE.get(self.mode) or {}).get("users") or []
                     if isinstance(u, dict) and DY.first(u.get("pc")).lower() == key and u.get("active", True)), "")

    def _asks_for(self, text, d):
        """Does this put that character's choice to their player?"""
        return DY.asks(text, (d["pc"], self._dying_player(d["pc"])) if len(self.dying) > 1 else ())

    def _dying_turn(self, prompt):
        """A DM turn begins: the Deaths its prompt brings are open, and those whose player has spoken since are not."""
        try:
            now = time.time()
            with self.lock:
                past = list(self.state["history"][-60:])
            for pc in DY.opened(prompt):
                told = [e["t"] for e in past if e.get("role") == "roll" and pc in DY.opened(e.get("text"))]
                self.dying[DY.first(pc).lower()] = {"pc": pc, "t": told[-1] if told else now, "asked": False}
            for key, d in list(self.dying.items()):
                said = [str(e.get("text") or "") for e in past if e.get("role") == "player" and e.get("t", 0) >= d["t"]
                        and (RZ.given_line(e, self._rz_party()) or ("",))[0] == key]
                if DY.first(self.turn_whisper).lower() == key:
                    said.append(self.turn_private)           # (one from Foundry's chat is in no history)
                if now - d["t"] > DY.KEEP_S or any(DY.answers(G.bare(s)[0], d["asked"]) for s in said):
                    del self.dying[key]                      # (their word: what it means is the DM's to read)
        except Exception as e:                               # never a turn lost to it
            B.log(f"dying ({self.mode}): a prompt was not read: {e!r}")

    def _not_dead_yet(self, text):
        """This piece of a reply as the table may read it: nobody told dead while their player's choice is open. Where that
        leaves nothing that asks the player, code asks."""
        try:
            for key in DY.settled("\n".join(self.turn_text)) | DY.settled(text):
                self.dying.pop(key, None)
            if not self.dying or self.turn_whisper or not str(text or "").strip():
                return text
            pcs = [d["pc"] for d in self.dying.values()]
            left, gone = DY.cut(text, pcs, self._pc_names())
            if not gone:
                return text
            B.log(f"dying ({self.mode}): not shown, for the choice about Fate is open: " + " ".join(gone)[:300])
            ask = [d for d in self.dying.values() if not (d["asked"] and left) and not self._asks_for(left, d)]    # (never an empty answer)
            for d in ask:
                left = (left + "\n\n" + DY.question(d["pc"], self._dying_player(d["pc"]))).strip()
                d["asked"] = True
            self.prefix.append(DY.cut_note(pcs, gone, bool(ask)))
            return left
        except Exception as e:
            B.log(f"dying ({self.mode}): a reply was not read: {e!r}")
            return text

    def _dying_end(self, kind):
        """A turn ends: was the choice put to the player? If nothing they could read named it, the next prompt says so."""
        if kind not in ("player", "raw", "roll", "alert", "quiet") or not self.dying:
            return
        for d in self.dying.values():
            d["asked"] = d["asked"] or self.turn_outcome != "checked" and self._asks_for("\n".join(self.turn_text), d)
        self.prefix += [DY.unasked(d["pc"], self._dying_player(d["pc"])) for d in self.dying.values() if not d["asked"]]
