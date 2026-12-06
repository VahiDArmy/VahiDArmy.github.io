# Running AI Key Lab locally

Because AI Key Lab uses ES modules (`import` / `export`), you must serve it over HTTP. Opening `index.html` via `file://` will fail.

## Option A — Python (preinstalled on macOS/Linux)

```bash
cd ai-key-lab
python3 -m http.server 8080
