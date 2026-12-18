# Coloryard: working notes

See `PLAN.md` for the design, decisions and next step.

## Conventions

- Everything in the repository is in English: code, file names, comments, commits.
  The only exceptions are `README.es.md`, kept in step with `README.md`, and the
  Spanish interface texts. Chat with the maintainer is in Spanish.
- Plain JavaScript, not TypeScript.
- Interface texts live in `src/frontend/locales/en.js` and `es.js`, always in both.
- License: GPL-3.0-or-later.
- Tests: `npm test` (Node's built-in runner, no dependencies).
- Run the app: `tinyjs dev`.
- Judge aesthetic changes by eye too: `npm run preview` writes `dist/preview.html`.

## Git

- Commit after each finished step, only when all its tests pass.
- Do not push on your own: suggest it, ideally once per version change.
- Commits use the maintainer's public identity. Set it in every new clone:

      git config user.name "Rodrigo Farías"
      git config user.email "57115850+rod-farias@users.noreply.github.com"
