# FRIDAY — reserved, not active

FRIDAY (the AI maths tutor) is postponed until the hosting/login decision is
made (PRD v0.2 §12, audit A2). Nothing in this folder runs.

When it returns, it must follow these rules:
- It talks to the network only through the Electron main process, never from the UI.
- The OpenAI key is never shipped inside the app (SAFE-06).
- The user sees exactly what will be sent, notes included (SAFE-05).
- It reads results from `src/core`; it never computes answers itself, and its
  suggestions are re-checked by the engine before they are applied.

The prototype's server (`server/friday.js` in `the-arc-lab`) is a good
reference for request limits, prompt-injection guards and structured replies.
