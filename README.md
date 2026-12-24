# Type Rush

[Play Type Rush](https://typerush.30products30days.com/)

Remember the lettering, then pick its typeface from four cards. Ten rounds get progressively shorter. A correct answer earns 100 points plus up to 100 more for speed.

![Type Rush game artwork](assets/Type-Rush-Open-Graph.png)

## Build and test

Use Node.js 24 or later. The project uses built-in Node modules and needs no dependency installation.

```sh
npm run build
npm test
```

Open `dist/index.html` to play offline. Scores on this device use local storage. The shared leaderboard requires Cloudflare Pages and D1. Tests run simulations and an in-memory database without posting to the live leaderboard.

## Project files

- `src/game.html` contains the mobile UI, animated tutorial, game logic, metadata and analytics.
- `src/rush.json` contains the rendered lettering and card artwork. No system fonts are required for the samples.
- `src/more-fonts.json` holds the additional typefaces. They load after the page, so the first view stays quick.
- `scripts/add-fonts.py` renders new typefaces and the tutorial word from font files.
- `scripts/add-words.py` lays out extra words by reusing the letters already drawn, so they add very little to the page.
- `src/lofi.js` renders a looping soundtrack with Web Audio. Music and effects have separate switches.
- `src/type-rush.css` provides shared design tokens. To preview the style guide locally after building, run `node scripts/guide.cjs` and open `local/design-system.html`. Only `dist/` is deployed.
- `src/_worker.js` handles game sessions and leaderboard requests. It creates the tables on first use.
- `assets/` holds the Open Graph and X card images.
- `scripts/` builds the site and `test/` checks the game, tutorial, music, images, metadata and score handling.

## Deploy

Every push to `main` publishes the site. `.github/workflows/publish.yml` runs the tests, builds `dist/`, uploads it to the Cloudflare Pages project `typerush-30p30d`, then checks that the live site serves that commit and that the leaderboard responds. Pull requests run the tests only. `/version.txt` on the live site shows the published commit.

The workflow needs two repository secrets: `CLOUDFLARE_API_TOKEN` (Account, Cloudflare Pages, Edit) and `CLOUDFLARE_ACCOUNT_ID`. The D1 database is bound to the Pages project as `SCORES`, so publishing leaves its data alone. Use a separate database for any preview that needs shared scores.

To publish by hand, build and run `npx wrangler pages deploy dist --project-name typerush-30p30d --branch main`.

For a fork, replace the canonical host, analytics measurement ID and Stripe payment link in the templates and update the corresponding tests before publishing.
