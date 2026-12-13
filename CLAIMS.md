# Light in Context: the claims, registered before the sealed run

This file is committed, with the seal (`SEAL.json`), before the run is made. The verdicts are worked out by
`src/claims.mjs` from the recorded run, and the bars in that file are the bars below. A claim that fails stays on the
page, failed, in red. No bar is moved after the run.

The run reads five documents (`data/corpus/`): three of the estate's own READMEs, the Gettysburg Address and the MIT
licence. Every flag in a record is worked out by `scripts/run.mjs` from the dictionary text itself, not by the
kernel's own lookup.

## The claims

**C1 · The run is whole.** Every document the seal fixed has a record in the run.

**C2 · Only dictionary words are marked.** In every document, every marked word is a word the dictionary holds.

**C3 · Every echo is the dictionary's own text.** In every document, every echo is a piece of a dictionary line,
character for character.

**C4 · The passage comes back whole.** In every document, the marked and plain runs joined are the passage.

**C5 · Same text, same margin.** In every document, reading it twice gives the identical result.

**C6 · The margin is never empty.** Every document has at least one marked word. (Predicted before the run: this is
the claim most likely to fail on the two documents that are not the estate's own, because the dictionary is mostly
technical text. If it fails it stays failed.)

**C7 · Every meaning is WordNet's own.** In every document, every meaning shown is, character for character, a definition WordNet holds for that word or its base form. (Added with the WordNet meanings; the run was re-made after it was sealed again.)

## What is not claimed

One sealed run is one sealed run. It says nothing about other inputs. A margin entry is the dictionary line a word is
remembered by, not a definition of it.
