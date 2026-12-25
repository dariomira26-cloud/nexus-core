# NEXUS Core

NEXUS AI assistant web application starter. This dependency-free frontend uses plain HTML, CSS, and JavaScript so you can choose a framework or AI provider later.

## Run locally

Serve the repository root with any static web server. For example, with Python 3:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. You can also open `index.html` directly in a browser.

## Project structure

- `index.html` — application entry point
- `src/main.js` — prompt form and starter conversation behavior
- `src/styles.css` — responsive interface styles

The current interface is a UI scaffold; it does not send prompts to an AI service. Connect a provider before enabling model responses. Keep credentials on a trusted server and out of browser code.
