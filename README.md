# Ainfinity Technologies website

Static site for https://ainfinitytechnologies.github.io/. There is no build step: edit the files and push to `main`.

- `index.html`: all page content
- `css/style.css`: design tokens (top of file), layout and breakpoints
- `js/world.js`: 3D infinity ribbon, pixels and wave (Three.js)
- `js/main.js`: scroll effects, technology sphere, contact form
- `assets/`: logo files, technology logos, project screenshots, font
- `vendor/`: local copies of Three.js (trimmed), GSAP and ScrollTrigger

Preview locally with any static server, for example `npx serve .`. Opening `index.html` directly will not load the JavaScript modules.

To add a technology, put its SVG in `assets/tech/` and add an `<li>` to a group in `index.html`; the sphere picks it up.

Technology logos come from Devicon and LobeHub Icons and remain trademarks of their owners.
