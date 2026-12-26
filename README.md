# Toddler Draw

A colouring app for toddlers: nine pictures, with a crayon, paint brush, paint bucket and eraser. It works on iPhone and in desktop browsers.

Pinch with two fingers, or on a trackpad, to zoom in and out.

Open it at https://claritee.github.io/toddler-draw/. On iPhone, use Safari's Share button, then **Add to Home Screen**.

There is no build step. `index.html` is the whole app, and `pages.js` holds the pictures, one entry each. To run it locally: `python3 -m http.server`, then open http://localhost:8000.

The app makes no requests to other sites. The lettering is the Fredoka font, under the [SIL Open Font License](https://openfontlicense.org).
