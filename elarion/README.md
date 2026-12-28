# ELARION

## Try the prototype
Open `web/elarion.html` in a WebGL2 browser. Touch: drag left half to move, right half to look.
Keys: WASD, Q/E down/up, Shift fast.

## Open the Godot project
1. Install Godot 4.8 (the desktop or Android editor).
2. Import `godot/project.godot` and press Play. It has not been run yet: send me any errors from the Output panel.

## Build an APK
1. Project > Export > add an Android preset, and follow the editor's Android SDK setup.
2. In the preset's Resources tab, add `*.json` to "Filters to export non-resource files".
3. Export Project. On the Android editor, Gradle builds also need the GABE companion app.

## Rebuild the web version (needs Python, Node, sharp, playwright)
    python3 tools/make_world.py
    python3 tools/build_web.py
    node tools/preview.js
    node tools/test_web.js
