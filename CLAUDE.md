# Coloryard: working notes

See `PLAN.md` for the design, decisions and next step, and `DEVELOPMENT.md` to set up
a computer, for the commands and for where things are.

## Conventions

- Everything in the repository is in English: code, file names, comments, commits.
  The only exceptions are `README.es.md`, kept in step with `README.md`, and the
  Spanish interface texts. Chat with the maintainer is in Spanish.
- Plain JavaScript, not TypeScript.
- Interface texts live in `src/frontend/locales/en.js` and `es.js`, always in both.
- License: GPL-3.0-or-later.
- Tests: `npm test` (Node's built-in runner, no dependencies).
- Run the app: `tinyjs dev`.
- Check interface changes in the real app with `tools/offscreen.sh`, and look at the
  screenshots. It does not disturb the maintainer's screen.
- Judge aesthetic changes by eye too: `npm run preview` writes `dist/preview.html`.

## Working with the maintainer

- One step at a time: propose, explain, and wait for approval before a new version or
  a design decision. Give a recommendation, not only options.
- When a step is finished, say how to try it, what was checked and what was not.
- The maintainer knows C#, SQL, JavaScript, HTML and CSS, and judges the looks by eye.
- Think of users who are not designers, such as people making slides at work.
- After a version is approved: update the version in `package.json` and `tinyjs.json`,
  `PLAN.md` and both READMEs; run the tests; commit; tag `vX.Y.Z`; push `main` and the
  tag.

## Git

- Commit after each finished step, only when all its tests pass.
- Do not push on your own: suggest it, ideally once per version change.
- Commits use the maintainer's public identity. Set it in every new clone:

      git config user.name "Rodrigo Farías"
      git config user.email "57115850+rod-farias@users.noreply.github.com"
