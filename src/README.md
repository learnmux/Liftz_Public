# The Liftz landing page

`landing.html` in the folder above is built from the files here. Change these, not the page itself.

- `landing.src.html`: the words and sections
- `home.css`, `home.js`: how it looks and works
- `recovery.js`: the app's own recovery rule, so the page never promises something the app does not do
- `body3d.js`, `body-data.js`: the 3D body, loaded after the page is ready
- `parts/`: logo, store buttons, QR code
- `tools/`: pages that draw the link preview picture and the still bodies, and the script that shrinks the 3D shape

Build: `npm install`, then `npm run build`.

The exercise clips in `assets/home` are parts of finished Liftz clips and screens. Do not add raw exercise clips to this public repository.
