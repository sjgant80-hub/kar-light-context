**Live: https://sjgant80-hub.github.io/kar-light-context/**

# Light in Context

Paste any text. Every word that LIGHT's public dictionary already holds is marked, with its real meaning from Princeton WordNet 3.0 and the dictionary lines it appears in beside it in the margin. A plain lookup: no model, no network, nothing sent anywhere, and it works offline.

The page explains itself (what it is, how to use it, how it works, the blueprint, adoption, a white paper, a buyer brochure and a recorded buyer walkthrough). You do not need this repository to use it.

## What is in the repository

| | |
| --- | --- |
| `kernel.mjs` | The whole logic: tokens, the index, annotate, segments, escaped HTML. Pure and total. Mutation-gated. |
| `kernel.test.mjs` | Its tests, including a fuzz over garbage input. |
| `data/wordnet.json`, `WORDNET-LICENSE.txt` | The meanings: the three most common senses of each word the page can mark, from Princeton WordNet 3.0 (© 2006 Princeton University, used under the WordNet licence, which is in WORDNET-LICENSE.txt). Built by `scripts/make-wordnet.mjs`; the downloaded database is not kept in the repository. |
| `data/dict.txt` | The dictionary text: the public LIGHT dictionary (v2) less the lines this page does not republish (`scripts/make-dict.mjs` counts them). |
| `src/claims.mjs`, `CLAIMS.md` | Six claims, written before the sealed run. |
| `scripts/run.mjs`, `data/run.json` | The run: five real documents (`data/corpus/`), every mark re-checked against the dictionary text. |
| `index.html` | The page, built from `page/` with the kernels inlined byte for byte. |

```
node --test test/*.test.mjs kernel.test.mjs   # the tests, the page build, the house standard
node scripts/make-page.mjs                    # rebuild index.html
node scripts/seal.mjs                         # freeze the kernels and the claims, before the run
node scripts/run.mjs                          # the sealed run
node scripts/gates.mjs --witness <witness.mjs>   # the mutation gate on every gated file
```

## What it does not do

A WordNet meaning is shown for the word or its base form (found by rules: "logged" finds "log"; irregular forms such as "mice" are not found), not matched to the sense in your sentence; the three most common senses are shown with the total. The dictionary lines in the margin are usage, not definitions. It does not read words under four letters, and the dictionary is mostly technical English, so everyday prose gets few marks. The sealed run is five documents.

<details><summary>How it is built</summary>

Built from [the house standard](https://github.com/sjgant80-hub/house-standard): a crystal hero, receipts, a stack, a glass that runs on your device, and limits one click away. Claims are registered in [CLAIMS.md](CLAIMS.md) before the run, a seal freezes everything that can change a result, every kernel is mutation-gated, and the page re-derives every number in your browser.

</details>

MIT licence (holder Simon Gant). Built by Kar. Supplied by [AI Native Solutions](https://www.ai-nativesolutions.com).

Powered by the Konomi architecture, created by Thomas Frumkin.
