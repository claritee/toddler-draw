# Toddler Draw

A colouring app for toddlers: nine pictures, with a crayon, paint brush, paint bucket and eraser. It works on iPhone and in desktop browsers.

Pinch with two fingers, or on a trackpad, to zoom in and out.

Open it at https://claritee.github.io/toddler-draw/. On iPhone, use Safari's Share button, then **Add to Home Screen**.

There is no build step. `index.html` is the app, and `pages.js` holds the pictures, one entry each. To run it locally: `python3 -m http.server`, then open http://localhost:8000.

**Pictures** opens the chooser. *Add a photo* turns a photo or drawing into outlines on the device (`outline.js`); it is never uploaded, and added pictures are kept only in that browser. *Find* searches [ARASAAC](https://arasaac.org), a library of drawings made for children, and leaves out any that ARASAAC marks as sexual or violent.

Pressing Find is the only thing that contacts another site. Pictograms author: Sergio Palao. Origin: ARASAAC (arasaac.org). Licence: CC BY-NC-SA. Owner: Government of Aragon (Spain).

The lettering is the Fredoka font, under the [SIL Open Font License](https://openfontlicense.org).
