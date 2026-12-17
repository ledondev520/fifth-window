# Fifth Window

A pre-match Fearless Draft rehearsal desk for League of Legends coaches. Cloud9 × JetBrains, Category 2 (LoL), Macro Scouting & Draft Management System.

**Which single ban would take away our last workable five?** Load the Game 3 practice against LYON. Look at Mid. The six-name Cloud9 shortlist has only Orianna left. Click her in the warning, attempt the ban, then keep her. Ban Rell instead and try LYON's predicted answer. A click widens the pool to the minimum depth that survives any single ban.

## Run in under a minute

Use Node.js 24.3+ with built-in type stripping enabled. Tested on Node 26.14. No install, account, network request, build dependency or API key is needed.

~~~sh
npm test
npm start
~~~

Open [the local desk](http://127.0.0.1:4377/play/fifth-window/). For another port run `PORT=4400 node serve.mjs`. Node may print an experimental type-stripping notice. The application does not load remote scripts, fonts, telemetry or data.

* **Draft desk** starts at a generated 1–1 practice. Open any role or use the slash key to search legal actions. Select a line to preview it and lock to play. An orange self-pinch asks for confirmation. Undo can reopen a scored game.
* **New series** starts empty. Select opponent and first pick. Draft all twenty moves, record the actual winner and choose who opens next. A third win ends the best of five. The opponent selector on an existing board re-scores the same moves.
* **Scout file** compares pick shares in games 1–2 and 3–5, the last 30 games and a separate recent ban window. A trend opens its evidence and any legal preview.
* **Series** explains both teams' permanent locks and temporary bans. The practice menu jumps to games 1, 3 or 5, replacing the board after confirmation.
* **Export brief** saves Markdown for the room or JSON for reproducible analysis. The current board is stored in this browser only. Clear it with New series. Drills use generated scorelines and legal play sequences, never represented as past match logs.

## Architecture

The single source for client and server is [series.ts](src/series.ts) plus [strategy.ts](src/strategy.ts). The server is a loopback-only HTTP reference implementation. It independently validates every transition for POST requests to `/api/brief`, returning a report and Markdown. A browser can compute everything offline from the static release after loading it. Hosting only the static directory omits the optional HTTP endpoint and retains the full user experience.

~~~sh
curl -fsS http://127.0.0.1:4377/api/brief -H 'Content-Type: application/json' \
  -d '{"series":{"enemy":"LYON","games":[{"first":0,"moves":[]}],"depth":6,"drill":false}}'
~~~

An exported JSON file can be sent as the request body. For a custom line, set `selected` to a legal champion name. The score is always from Cloud9's perspective. The server accepts JSON up to 16 KiB and writes no board to disk.

## Static delivery

Run `npm run build` from the repo root and mount the **contents** of `dist/` in a directory such as `/play/fifth-window/`. Serve JavaScript as `application/javascript`. All paths are relative. The build replaces its own generated `dist/` directory. A single version fingerprint is in `version.json`. Do not serve the repository, evidence directory or source data. No application server is needed for the demo.

See [methodology and data rights](DATA.md) and [the Junie workflow](AI_SHOWCASE.md). All artwork and role symbols are geometric originals. This is a preparation tool. It never reads a game client or instructs a player during a match.

The original software is released under the [MIT License](LICENSE). It grants no rights to third-party trademarks or source data. Fifth Window isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
