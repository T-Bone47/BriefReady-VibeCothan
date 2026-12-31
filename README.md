# BriefReady by Vibe Cothan

Review one client request, check what each claim is based on, ask up to three questions and produce a shareable brief.

[Open BriefReady](https://briefready-vibecothan.vercel.app/) and choose **Play reply** on the bakery example. No sign-in or personal API key is required. The optional Gemini review only receives the message after you choose **Send message to Gemini**.

## Local development

Use Node 22.12+ and npm. From this directory run:

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:5186/. Local review needs no credentials. The included bakery request is editable. Choose **New request** to start from scratch.

The optional Express endpoint uses a server-only GEMINI_API_KEY and GEMINI_MODEL. Set them in a private .env file using .env.example. Do not prefix keys with VITE_. Restart the server after changing environment variables. In deployment, use a Node serverless function for api/review.ts alongside the Vite dist output. Static hosting alone supports only local analysis.

## Try the workflow

Press Ctrl+K or ⌘K to search actions, use the arrow keys to select one and press Enter. Use the highlighter beside Edit to switch between marked and plain text. On phones the bakery walkthrough starts next to Add evidence.

1. Hover over a finding or focus it with Tab to highlight the original words. Open the finding for its quote range. Escape returns to your place. Use **Add evidence** to select an overlooked phrase or a whole sentence. The currently open review lives in memory. Export it before refreshing.
2. Open **Questions**. Compare alternative answers, edit a question and reorder it. Choose **Preview** to see exactly which questions will be copied. Alternatives are hypothetical.
3. Choose **Client reply**, try the sample and accept each change individually. A direct conflict requires an extra confirmation. Use Undo to restore the previous state.
4. In **Brief**, change the phrasing of a verified entry or save a private proposal. Tick delivery checks. Copy the brief, download Markdown or choose **Export project** → **Download PDF**. The PDF defaults to A4. Select Letter if needed. The preview offers the same download.

## Final-round workflow

Use **Take a tour** in the bakery example. The readiness ring opens the list of resolved decisions and outstanding questions. Its percentage measures coverage of the configured decisions for the detected project type. It is a review aid, not a prediction of success. Conflicts rank first. Timing urgency, implementation effort, integration, production and sign-off guide the remaining order.

Choose **Registration update** from the example menu. Compare the sample reply, check the added phone field and review the change from 10 to 15 May. Accepting the change requires confirmation. In **Export**, choose **Preview client brief** to review the agreed scope, open decisions, delivery checklist and confirmation. Keep private backups separate from client exports.

The browser builds the download locally using the client sheet and bundled fonts. Each page combines a high-resolution rendering with searchable text. Use the browser’s Print command for the native vector print version or if your browser blocks the download.

The folder icon opens **Save or restore**. Explicitly save a snapshot in this browser or download a private JSON backup. Backups include source text, notes, revision history, checkmarks and question edits. They are unencrypted and limited to 2 MB. Saving again replaces the single browser snapshot after confirmation. Changes after saving are not autosaved. Import checks the format and verifies quotes against the included source. Only open trusted files. The app cannot authenticate the author of a backup or a client message.

## Validation and limits

Run `npm run benchmark` to score 300 distinct synthetic cases without calling Gemini. The script writes [case results](validation/benchmark-results.json) and exits with an error on any failure. [Expected results and scoring](tests/benchmark.ts) cover 160 single-finding inputs, 10 mixed requests, 10 conflicts, 10 reply updates 10 simulated provider outputs and 100 more cases covering field revisions, deadline changes, project types, conflicting scope and urgent requests. Each case checks its own assertions. Passing this suite does not imply general accuracy. See [local checks](validation/LOCAL-CHECKS.md).

Gemini review makes at most two attempts for temporary network or service failures, timeouts and malformed output. Quota, permissions and configuration failures stop immediately. The browser keeps the local review available on failure.

Run `npm test` for the authored extraction and regression cases. Run `npm run build` and `npm run preview` for the production bundle on port 4186. The independent evaluation plan is in [validation](validation/README.md).

The browser uses English rules to match terms and preserve quotes. It can miss unfamiliar phrasing, compound negations, implicit instructions and ambiguous dates. Automated checks are aids for human review. An accepted reply replaces relevant decisions, so inspect the previous terms before approving. No message is sent to Google unless the user explicitly requests a Gemini check. The server does not persist projects or log request bodies. Browser storage is optional.

## Project history

This two-person Vibe Cothan implementation follows the Round 1 concept. Asish previously worked on a separate Team Hunters prototype. The earlier project and its benchmarks are separate from this project. AI assistance supported implementation, layout and test preparation. Runtime AI review uses Google's Gemini API through the Google Gen AI SDK.


## Next steps

1. Test 20 independently labelled requests and three freelancer walkthroughs. Track unsupported claims, missed decisions and time to a usable reply.
2. Add a side-by-side comparison of saved revisions so a freelancer can show which commitments changed after a client reply.
3. Add a second language only after reviewers check its deadlines and negations against a separate set of examples.
