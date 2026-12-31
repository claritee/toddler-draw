# Toddler Draw

A colouring app for toddlers: fifteen pictures, with a crayon, paint brush, paint bucket and eraser. It works on iPhone and in desktop browsers.

Pinch with two fingers, or on a trackpad, to zoom in and out.

Open it at https://claritee.github.io/toddler-draw/. On iPhone, use Safari's Share button, then **Add to Home Screen**.

There is no build step. `index.html` is the page, `app.js` makes it work, and `pages.js` holds the pictures, one entry each. To run it locally: `python3 -m http.server`, then open http://localhost:8000.

**Pictures** opens the chooser. *Add a photo* turns a photo or drawing into outlines on the device (`outline.js`); it is never uploaded, and added pictures are kept only in that browser. Or paste a picture's web address and tap *Get*; some websites do not allow this, and then the picture has to be saved and added as a photo.

Getting a link is the only thing that contacts another site.

The lettering is the Fredoka font, under the [SIL Open Font License](https://openfontlicense.org).
