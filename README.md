# Panchnama Assist: TRAINING DRAFT PROTOTYPE

**TRAINING DRAFT, NOT AN OFFICIAL RECORD.** A voice-first prototype that turns
spoken field observations (Hindi/Hinglish) into a structured, human-verified
*draft* inventory of seized items - without losing information or hiding
uncertainty. Built for the Scaler x Wispr Flow "India Runs on Voice" hackathon
with **fictional data only**. It does not replace audiovisual recording,
signatures, eSakshya or any legal procedure, and it never claims that a format
or checksum check proves authenticity.

## Why voice, why this

A panchnama is written by hand or typed while the search is still happening.
Speaking is how the officer on the spot naturally works; the bottleneck is
turning speech into a record *without silent mistakes*. This prototype's bet:
software that refuses to guess, always asks, and makes a human re-confirm every
change - that is what makes a voice draft trustworthy.

## What it does

One core flow, done by speaking, or by typing / dictating into the text field:

1. **Speak items**, "2 kilo RDX baramad hui", or several in one sentence,
   "2 kilo RDX aur teen kilo ganja". Each entry is proposed with quantity,
   unit, description and a suggested category. The category classifies the
   *words said*, never the actual substance. Multi-item statements are split
   only when every part is clean; otherwise the tool asks.
2. **Clarify**, a missing unit or description produces a short question, never
   a guessed value. "teen ya chaar" is held until the user picks one.
3. **Read-back**, proposed fields are shown and read aloud (device speech
   synthesis when available; otherwise the visible text is the read-back and
   the limitation is stated). Identifiers are stored as exact strings and read
   digit by digit, leading zeros preserved.
4. **Confirm / correct**, human confirmation applies only to the displayed
   version. Any correction clears the previous confirmation and asks again.
   Nothing is silently overwritten; history keeps old and proposed values.
5. **Cash**, denominations and counts ("500 rupaye ke 4 note" / "4 x 200")
   are totalled in code and flagged against a spoken total on mismatch.
   Duplicate identifiers are flagged.
6. **Draft export**, unresolved rows stay visibly marked
   `[UNRESOLVED - NEEDS HUMAN CONFIRMATION]` in the printable draft and carry
   `needs_human_confirmation: true` in the JSON export. Nothing is invented
   or described as fully confirmed.

## Voice input

The UI is a five-screen flow (Start, Set up, Record, Review & confirm, Final
draft), one decision per screen. On the Record screen, the large mic button
uses the browser's built-in speech recognition (hi-IN) where available; the
transcript is editable before it is processed. Where live capture is
unsupported or blocked, the app says so and the text field is the primary
route: type, or dictate into it with Wispr Flow, accepted as dictated text.
This prototype does not detect accents or background noise by itself, and no
claim is made that live speech accuracy has been field-tested.

## App structure and production notes

- **Login before any feature**: a device-local officer profile (officer ID +
  4-6 digit PIN) gates the whole app. Profiles live only in this browser's
  `localStorage` as a salted SHA-256 hash; the unlocked state lives in
  `sessionStorage`, so closing the tab locks the device again. Five wrong PIN
  tries lock the profile for 30 seconds. The UI says plainly what this is: a
  casual-eyes deterrent on a shared device, **not** real security, and it
  never sends the PIN anywhere. A real deployment would replace it with
  server-side auth.
- **Three tabs**: Record (dark, voice-first: mic, live waveform driven by real
  mic levels, recording timer, transcript card, one primary action), Items
  (confirm / fix by voice / read back, cash by denomination), Draft
  (identifier check, draft paper, JSON export, judges' log).
- **Accessibility**: `aria-live` regions for the assistant bubble, mic status,
  identifier result and toasts; focus moves to the screen title on tab
  switches; `prefers-reduced-motion` disables animation; tap targets 44px+;
  `viewport-fit=cover` with `dvh` units for real mobile viewports.
- **Error handling**: every microphone failure mode (blocked, no-speech,
  network, unsupported) gets a plain-language message with a working typed
  fallback; export failures surface as a toast plus a log line, never silently.
- **No demo data**: the app starts empty. Every entry comes from the user;
  fictional-data and TRAINING DRAFT labels remain visible throughout.
- **Tests**: 59 parser/inventory unit tests, 24 noisy-ASR fixtures and a
  42-check browser smoke suite (login gate create/unlock/lock/wrong-PIN,
  onboarding, tab flow, badge, confirm, cash, draft, reset, deep links, no
  demo-data controls), run locally before every push.

## Run (one command, no secret keys)

```
docker compose up
# then open http://localhost:8080/
```

The container command is `python -m http.server 8080 --directory app`: the main
screen is served at the root URL. The app is plain HTML/CSS/JS served by
Python's built-in server. There are no API keys and no paid services. The
app's own code makes no network calls; the optional live-mic button uses the
browser's built-in speech recognition, which may contact the browser vendor's
speech service. If Docker is unavailable, `python -m http.server 8080 --directory app`
from the repo root works the same.

Verify the build (no keys, no network):

```
node tests/run-tests.js      # expect: passed 59 of 59 (100%)
node tests/noisy-fixtures.js # expect: passed 24 of 24 (100%), see below
```

## Architecture

```
spoken/typed command
        |
        v
+------------------+    asks when unclear    +---------------------------+
| app/parser.js    | ----------------------> | specific question shown;  |
| finite grammar:  |                         | nothing committed         |
| numbers, units,  | ---- clean parse -----> +---------------------------+
| categories, cmds |                         |
+------------------+                         v
        |                            app/inventory.js
        |                            state machine:
        v                              proposed ->
  proposed row (never                   confirmed; any
  silently confirmed)                   correction clears
        |                               confirmation
        v
  Review & correction: confirm / correct / read back digit by digit
        |
        v
  Draft inventory + JSON export: unresolved fields stay marked
  NEEDS HUMAN CONFIRMATION; TRAINING DRAFT banner on every output
```

Case state lives in the page session only; the device-local profile survives
in `localStorage` and can be removed by clearing site data. `tests/` runs the
same parser and inventory modules against fictional held-out data.

## Documented grammar (finite, on purpose)

This is a small structured command grammar, not unrestricted language
understanding:

- **Item statement:** `<number> <unit> <description>` in any order, with a
  Hindi/English number lexicon (ek...bees, one...ten, digits) and units
  (kilo/kg, gram, litre, piece/nag, packet, bottle/botal, box/dibba, metre).
- **Several items in one sentence:** split on "aur" only when every part is a
  complete, unambiguous entry; anything unclear is asked about, never merged.
- **Clarifications:** missing unit, missing description and "X ya Y" ambiguity
  each produce a specific question; the answer completes the original entry.
- **Commands:** "dobara padho", "confirm item [N]", "galat hai",
  "item N ki quantity M karo", "<denom> rupaye ke <count> note", "<count> x <denom>".
- Unknown input asks for a shorter phrase; nothing is committed.

## Tests (honest report)

```
node tests/run-tests.js
```

Current result: **59 of 59 passing (100%)** on fictional held-out data, covering
field accuracy, missing-field clarification, ambiguity handling, multi-item
splitting (including clarify-then-split), digit-exact identifiers with leading
zeros, cash arithmetic and mismatch flagging, duplicate detection,
correction-invalidation of confirmation, JSON export markings, and draft
labelling. Development examples (`DEV`) are kept separate from held-out tests
(`HELD_OUT`) in `app/fictional-cases.js`.

### Noisy-transcript robustness

```
node tests/noisy-fixtures.js
```

24 realistic messy transcripts (ASR-style misspellings, code-switching,
Devanagari tokens, number-word variants, stutters, vague quantities).
The metric matches the product principle: under noise, a correct parse **or a
clarifying question** is a pass; a silent confident guess is a failure.
Current result: **24 of 24 (100%)** = 10 clean parses, 13 clarifying questions,
1 recognised command, **zero silent guesses**. Known honest gaps surfaced by
this suite: composed number words ("do sau" = 200) and the long form
"kilogram" trigger a question instead of a parse.

## Known limits

- Multi-item splitting is conservative by design: when a sentence cannot be
  split cleanly, the tool asks for one item at a time.
- The category keyword map classifies words, not substances.
- Read-back lets a human verify; it does not prove the original value was correct.
- No persistence beyond the page session; Reset clears all fictional entries.
- Any real use would need user research, accent/noise testing, and legal and
  security review first.
