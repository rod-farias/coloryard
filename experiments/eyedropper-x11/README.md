# Eyedropper experiment (X11)

Disposable code. It answers one question: can tinyjs provide a smooth and exact
frozen-screen eyedropper on X11?

- `tinyjs dev`: run it by hand.
- `measure/run.sh`: automated accuracy and speed check. It opens windows on the
  current screen for a few seconds and leaves the results in `measure/out/`.

Screenshots are deleted as soon as the overlay has loaded them.
