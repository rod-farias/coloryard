# SPDX-License-Identifier: GPL-3.0-or-later
#
# Adds the marks of time to a copy of the app: patch.py FOLDER. It stops if the code is
# not the expected one. The backend and the page share the clock of the computer.
import sys
from pathlib import Path

root = Path(sys.argv[1])


def patch(name, *changes):
    file = root / 'src' / name
    text = file.read_text()
    for old, new in changes:
        if text.count(old) != 1:
            sys.exit(f'{name} has changed, so it cannot be measured. Not found once: {old}')
        text = text.replace(old, new)
    file.write_text(text)


def after(line, name):
    return line, f"{line} mark('{name}');"


patch('backend/main.js', (
    '  eyedropperDone: (result) => eyedropper.done(result),\n',
    '  eyedropperDone: (result) => eyedropper.done(result),\n'
    "  eyedropperSpeed: (page) => console.log('SPEED ' + JSON.stringify({ ...globalThis.speed, ...page, marks: [...globalThis.speed.marks, ...page.marks] })),\n"))

BACKEND = "const mark = (name) => globalThis.speed?.marks.push([name, Date.now()]);\n"
patch('backend/eyedropper.js',
      ("const sleep = (ms)", BACKEND + "const sleep = (ms)"),
      ("    await prepare();\n    await page.promise;\n",
       "    globalThis.speed = { marks: [] }; mark('click');\n"
       "    await prepare();\n    await page.promise; mark('window');\n"),
      after("      await sleep(hideDelayMs);", 'hidden'),
      ("    failAfter(pick, FREEZE_TIMEOUT_MS);\n    const screens",
       "    mark('screenshot'); globalThis.speed.bytes = (await tjs.stat(pick.shot.path)).size;\n"
       "    failAfter(pick, FREEZE_TIMEOUT_MS);\n    const screens"))
patch('backend/portal.js',
      ("const APP_ID", BACKEND + "const APP_ID"),
      after("        const answer = await rememberedAnswer(bus);", 'permission'),
      ("        if (!answer && !plasma) {\n", "        globalThis.speed.asked = !answer;\n        if (!answer && !plasma) {\n"),
      ("        await hide();", "        mark('question'); await hide();"))
patch('frontend/eyedropper.js',
      ("const $ = (id)", "let marks = [];\nconst mark = (name) => marks.push([name, Date.now()]);\nconst $ = (id)"),
      ("  max = most;\n", "  marks = []; mark('message');\n  max = most;\n"),
      after("  const bitmap = await createImageBitmap(file, region.x, region.y, region.width, region.height);", 'decoded'),
      ("  if (!await tiny.api.call('eyedropperFrozen')) return clear();",
       "  mark('drawn');\n  if (!await tiny.api.call('eyedropperFrozen')) return clear();\n  mark('shown');"),
      ("  const pointer = await tiny.api.call('eyedropperPointer');",
       "  mark('fullscreen');\n  const pointer = await tiny.api.call('eyedropperPointer');"),
      ("  if (!active) return;\n  if (pointer)", "  const seen = pointerSeen; mark('pointer');\n  if (!active) return;\n  if (pointer)"),
      ("  if (active) $('lens').style.visibility = 'visible';",
       "  if (active) $('lens').style.visibility = 'visible';\n  mark('lens');\n"
       "  tiny.api.call('eyedropperSpeed', { marks, seen, width, height, dpr });"))
