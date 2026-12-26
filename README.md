# DUCK HUB

A responsive, static browser arcade. The six included games are self-contained and run locally in the browser; no game downloads, game API, build step, or runtime dependencies are required.

## Run locally

Open `index.html` in a browser, or start a local server:

```sh
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Free hosting on GitHub Pages

Push this project to a GitHub repository on the `main` branch and enable GitHub Pages with **GitHub Actions** as the build and deployment source. The workflow in `.github/workflows/pages.yml` publishes the static site on each push to `main`.

## Included games

Duck Dash (action), Hoop Flock (arcade), Turbo Treads (racing), Penalty Panic (sports), Tile Tumble (puzzle), and Maze of Mallard (adventure). Search, category filters, keyboard/touch controls, restart, and fullscreen are built in.

The project does not bundle third-party game embeds. A catalog of hundreds of externally hosted games requires a licensed provider/catalog and its permitted embed URLs or credentials; none were supplied, so the site does not invent entries or imply those games are playable.
