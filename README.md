# Chrono World

A browser-first open-world prototype for Chromebooks.

## Play

Open the GitHub Pages link after Pages is enabled, or run locally:

```bash
python3 -m http.server 8080
```

Then visit `http://localhost:8080`.

## Controls

- **WASD** — move
- **Shift** — sprint
- **Mouse drag** — rotate camera
- Two browser tabs on one device can discover each other using BroadcastChannel for local multiplayer testing

## Deploy

1. Open **Settings → Pages**.
2. Set **Source** to **Deploy from a branch**.
3. Select **main** and `/ (root)`.
4. Save.
