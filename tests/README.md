# Tests
- `node --test tests/studio-engine.test.js tests/studio-brief.test.js` : decision engine + brief writer (no install needed, Node 22+).
- `tests/browser/*.py` : real-browser end-to-end checks (Python + Playwright + ffmpeg). They expect the `frontend/` folder served at http://127.0.0.1:8080 and test clips in /tmp/t (see the commands at the top of each run in the project history).
