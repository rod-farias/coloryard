# Speed of the eyedropper (Wayland)

Disposable code. It answers one question: when the magnifier takes long to open, above
all in GNOME, how much of it is the desktop and how much is Coloryard?

It runs a temporary copy of the app, with marks of time added by `patch.py`; the app
itself does not change. The copy uses the same permission and the same saved palettes
as the app, so close Coloryard before.

## Run it

In the real session, from a normal terminal, **not** one inside a Snap or Flatpak app:

    experiments/eyedropper-speed/run.sh

1. Click the eyedropper button and, when the magnifier appears, click to pick a color.
   Keep the mouse still between both clicks. Repeat it **six times** in a row.
2. Wait **70 seconds**, for the hidden window of the magnifier to close, and pick two
   more colors.
3. Repeat it twice **moving the mouse** while the magnifier opens.
4. Close Coloryard. The table appears in the terminal, and is saved in `out/`.

It keeps only times, sizes and messages of the app, never the image. Running it in Plasma too gives a
comparison.

## What we learned

In GNOME, about 70 % of the time is the screenshot of the desktop. The wait for the
pointer only ran out in the first opening, and was then lowered from 500 to 250 ms. The
figures are in PLAN.md, under 0.15.3.
