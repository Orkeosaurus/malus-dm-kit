---
name: pc-session-approval
description: Getting Dustin's yes to a Remote Control session on the PC, so it need not ask again
metadata:
  type: reference
---

Seen 12-26 (item 23, a new Windows task). For a lasting change to Windows the PC session wants to see Dustin's own words, not a
thread's word for them:

- A tap on a decision card does NOT travel to the PC session. Only messages Dustin typed in the thread do.
- The same for a delete that can't be undone (seen 12-26, `repos.old`: his card "Yes, delete all three for good", quoted
  word for word in the instructions, was not enough). Ask him for typed words from the start, not for a card.
- By default the session gets the LATEST typed message, which can be about something else ("i dont want to do that").
  Pass `message_id` with the message that asked for the build.
- It comes with a session's START only. For a running one: stop it, start a fresh one with that `message_id`, and say in the
  instructions what the message answers and what the card said.
- A bare "Yes" is not enough for a download either (seen 12-26, 87 free boat pictures): the session gets the "Yes" without the
  question, and my quote of the question, word for word with ids, did not count. So ask from the start for a whole sentence
  that names the step ("Yes, download the boat pictures").
- Then it checked the review doc itself and went on. If it still says no: ask Dustin for a typed yes in the thread.

End the PC session when the step is done.

Related: [[pc-step]]
