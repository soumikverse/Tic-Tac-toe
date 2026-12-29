# Tic-Tac-Toe

A clean, responsive Tic-Tac-Toe web game built with **pure HTML, CSS, and JavaScript** — featuring an **unbeatable Minimax computer opponent** (with alpha-beta pruning), multiple difficulty levels, local 2-player mode, scoreboard, match history, light/dark themes, and smooth animations.

## Features

- **Unbeatable Computer (Minimax + Alpha-Beta Pruning)** — Mathematically impossible to beat, verified by an exhaustive unit test suite.
- **3 Difficulty Levels**
  - **Easy:** Picks valid random moves.
  - **Medium:** Always wins or blocks immediate threats, otherwise mixes optimal and random moves.
  - **Unbeatable:** Optimal depth-scored Minimax search (wins as fast as possible, delays losses as long as possible).
- **Play as `X` or `O`** — Choose whether you want to go first or let the computer open.
- **Local 2-Player Mode** — Pass-and-play on the same device.
- **Scoreboard & Match History** — Persisted in `localStorage` across reloads.
- **Light / Dark Theme Toggle** — Respects system preference and saves your choice.
- **Smooth Animations & Optional Sound** — SVG stroke drawing, animated winning strike-through line, confetti burst on win, and subtle Web Audio chimes.
- **Keyboard Accessible** — Navigate cells with arrow keys, place marks with `Enter`/`Space`, and press `R` for a new round.

## Project Structure

```text
tic-tac-toe/
├── index.html          # Semantic HTML layout
├── style.css           # Responsive styling, light/dark themes, animations
├── js/
│   ├── engine.js       # Pure rules engine + Easy / Medium / Minimax opponent
│   └── app.js          # Game state, UI rendering, audio, persistence
├── tests/
│   └── test-engine.js  # Zero-dependency Node.js test suite
├── LICENSE             # MIT License
└── README.md
```

## How the Unbeatable Mode Works

The computer evaluates future game states recursively using the **Minimax algorithm** with **alpha-beta pruning**:

1. **Terminal scoring** includes recursion depth:
   - Computer win: `+(10 - depth)` (prefers faster victories)
   - Player win: `-(10 - depth)` (delays defeat as long as possible)
   - Draw: `0`
2. **Alpha-beta pruning** skips branches that cannot influence the final decision, making the search noticeably faster.
3. When multiple moves tie for the optimal score, one is chosen randomly so repeated matches stay varied while remaining unbeaten.

## Run Locally

No build tools or dependencies are required.

1. Clone the repository:
   ```bash
   git clone https://github.com/<your-username>/tic-tac-toe.git
   cd tic-tac-toe
   ```
2. Open `index.html` directly in your browser (or serve it with VS Code Live Server / `npx serve`).

## Run the Tests

Requires Node.js (no `npm install` needed):

```bash
node tests/test-engine.js
```

The test suite verifies win/draw detection, immediate win/block logic, and **exhaustively checks** that the unbeatable computer never loses as either `X` or `O`.

## Deploy to GitHub Pages

1. Push this folder to a public GitHub repository named `tic-tac-toe`.
2. Go to **Settings → Pages**.
3. Under **Source**, choose **Deploy from a branch**, select `main` and `/ (root)`, then click **Save**.
4. Your live game will be available at `https://<your-username>.github.io/tic-tac-toe/`.

## License

Released under the [MIT License](LICENSE).
