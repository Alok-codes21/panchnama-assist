# Demo video script (target 2 min 45 s, hard limit 3:00)

Record on a supported device. If Wispr Flow dictation is used for the item lines,
keep the camera on the screen while dictating so the voice input is visibly real.
If any line is typed or replayed instead, the on-screen label already says so; do
not hide that. One continuous take is fine; no music needed.

0:00-0:15  Open the app (docker compose up, then localhost). Say:
          "Panchnama Assist, a voice-first tool for a draft inventory of seized
          items. Training draft only, fictional data, not an official record."
          Camera catches the red banner.

0:15-0:45 Dictate: "2 kilo RDX baramad hui."
          Show the proposed row: 2 kg, RDX, category "explosive". Say:
          "The category classifies the words I said, not the actual substance."

0:45-1:10 Dictate: "teen ya chaar kilo charas."
          Show the tool refuses to pick: "3 ya 4? Ek chuniye." Say "chaar."
          Then dictate "paanch kilo" and show the missing-description question.
          Say: "Missing details become questions, never guessed values."

1:10-1:35 Paste or dictate the fictional identifier 001122334455667 in the
          identifier check. Show it stored with leading zeros and read back
          digit by digit. Say: "A format check flags some entry errors. It never
          proves authenticity."

1:35-2:00 Say "confirm item". Show confirmed state. Then say
          "item ek ki quantity chaar karo." Show the confirmation visibly clear
          and the old and new values in history. Say: "Every correction
          invalidates the previous confirmation. Nothing is silently overwritten."

2:00-2:20 Say "500 rupaye ke 4 note" and "4 x 200". Show computed total 2800.
          Enter spoken total 2500, show the mismatch flag. Say:
          "Cash totals are computed in code and checked against what was said."

2:20-2:40 Open Draft inventory. Show unresolved rows marked
          "[UNRESOLVED - NEEDS HUMAN CONFIRMATION]" and the training-draft label
          in the export. Print to PDF briefly.

2:40-3:00 Close: "45 of 45 fictional tests pass, and the limits are written in
          the README: one item per statement, keyword categories, read-back helps
          a human verify but cannot prove a value was right. Thank you."
