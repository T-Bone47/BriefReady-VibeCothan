# Vibe Cothan local checks

## Review and export follow-up

The frontend update passed 130 Node tests and 300 authored regression cases. The production preview passed the 16-width browser run, including keyboard access, reduced motion, client-only exports and a simulated provider failure.

After building, run `node validation/interactions.mjs` with the browser dependencies installed under `validation`. It checks question navigation, reordering, copy feedback, deadline comparison, acceptance, Undo, project naming and PDF downloads. It simulates a decoder failure and a stalled render separately and checks that retry works. The optional `--live` flag runs only the ordinary workflows on the Vibe Cothan site. These automated runs are separate from independent freelancer walkthroughs.

## What ran

- The workspace pass exercised keyboard action search, empty results, arrow navigation, opening a tab, the highlighter toggle, exact message text, all seven example choices and the visible mobile tour label. The layout uses self-hosted Inter and Lora and two generated illustrations. The bakery artwork is specific to the sample.

- The TypeScript check and Vite production build completed.
- All 123 Node tests passed, including 19 provider and response validation tests. Simulated upstream 502 responses recover on the next valid response. Repeated failures stop after two attempts. Quota and credential errors skip retries.
- A live Gemini call rejected an overly complex response schema. The server now enforces the 40-item limit after generation. Local checks with the bakery request, a dated registration form and a relative three-week deadline returned HTTP 200.
- Direct PDF downloads covered all seven samples on A4 and Letter and a longer two-page brief. Checks included the saved checklist state and exclusion of private proposals.
- All 300 unique synthetic benchmark cases passed across 30 groups. The initial 300-case pass exposed two false approval rules for “only collect” replies. A later regression check distinguished content handoff from a user upload feature. These cases informed development and cannot establish real-world accuracy.
- In an earlier run, three live Gemini reviews through the local endpoint returned HTTP 200 on the first attempt after setting an 11-second provider timeout. The bakery, registration and fixed-date messages produced the expected timing classifications. The earlier generic 502 did not preserve the underlying failure type.
- The Chromium review covered Review, Questions and Brief at 320, 360, 375, 390, 412, 430, 600, 768, 800, 801, 900, 1024, 1280, 1366, 1440 and 1920 CSS pixels. The document stayed within each viewport.
- The UI checks covered collapsing findings, opening evidence with Enter, restoring focus with Escape or Close, and comparing the preview to the clipboard before and after question edits. A 4,000-character message with a 70-character project name was submitted using Ctrl+Enter. The mobile jump brought the entire test review into view at 390 × 844.
- The bakery workflow covered ranking and editing three questions, viewing two possible outcomes, accepting reply changes, undoing the deadline, editing a verified phrase, keeping a conflicting payment proposal private, and explicitly accepting and undoing an exclusion change.
- The local export check inspected the clipboard, Markdown file and Chromium print PDF. The private Stripe proposal was absent. A manual evidence check added a missed sentence to a different request.
- Automated axe checks reported no violations for the tested main screens and rule sets. This does not establish full accessibility or physical device support.
- This UI pass used a simulated Gemini outage. The previous live test used a fictional bakery request. A separate simulated failure left local review usable. The API rejected missing consent. A byte comparison found no matching server key in the built client files.

- The guided tour and readiness checks covered the move from one to four resolved decisions out of five. The registration workflow kept the original name and email, added a phone number and required review before the May deadline changed. The exported sample PDF included all three fields and only the replacement date.
- Saving, restoring, deleting and importing private snapshots worked in a clean Chromium context. An invalid file was rejected. The browser checks also covered reduced motion, linked quote highlights and automated accessibility checks on the readiness, comparison, recovery and handoff dialogs.

## Repeat

Run npm ci, npm test, npm run benchmark and npm run build at the project root.

To repeat the optional browser checks, install the QA tools separately in the validation directory, set CHROME_BIN to an installed Chromium or Chrome executable and run the following commands from the project root.

```sh
npm install --prefix validation --no-save --no-package-lock playwright-core@1.66.1 @axe-core/playwright@4.14.1
node validation/browser.mjs
```

The script starts and closes a production preview on 127.0.0.1 port 4186. It writes test artifacts in validation/run and simulates provider failure. It does not require a key.

## Remaining evidence

Independent human labelling and three freelancer sessions have yet to take place. Use README.md in this directory. No public deployment or production verification is covered by these checks.
