# English Vocab Games

Two short browser games for reviewing English words with Chinese meanings. Each round uses six words drawn from a 96-word sample across CEFR A1–B2.

| Game | How to play |
| --- | --- |
| [Star Hunt · 听音寻星](star-hunt.html) | Listen to a word and select the star with the matching English spelling. Replay the word any time before answering. |
| [Gravity Ring · 六角引力环](gravity-ring.html) | Rotate the ring to align the English word with the incoming Chinese meaning. Choose 15, 9, 6, or 4 seconds per word. |

Both games track streaks, let you revisit missed words, and save progress on the device. Game sound effects can be muted independently of the spoken English.

## Play locally

Download or clone this repository and open `index.html` in a browser. The game includes its own audio and needs no build step.

Open [the tablet lobby](tablet/index.html) for the touch layouts. Both layouts share the vocabulary and locally saved progress.

## Credits

- Headwords and CEFR levels were selected from the [Oxford 3000](https://www.oxfordlearnersdictionaries.com/wordlists/oxford3000-5000). The Chinese prompts are part of this project.
- English pronunciation clips were synthesized with [Piper's US English LJSpeech voice](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/ljspeech/medium/MODEL_CARD), trained on the public-domain [LJ Speech Dataset](https://keithito.com/LJ-Speech-Dataset/).
