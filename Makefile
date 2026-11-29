PORT ?= 8000
DEST ?= ../$(NAME)
VISIBILITY ?= public

.PHONY: dev clone

# Vite dev server with live reload for public/ and src/; opens the dev start page, http://localhost:$(PORT)/start.html
dev: node_modules
	bunx vite --port $(PORT) --open /start.html

node_modules: package.json
	bun install
	@touch node_modules

# make clone NAME=my-paper [DEST=../my-paper] [VISIBILITY=private]
# Copies this starter into a fresh git repo; creates + pushes to GitHub
# with Pages (built by .github/workflows/pages.yml) if gh is logged in.
clone:
	@test -n "$(NAME)" || { echo "usage: make clone NAME=my-paper"; exit 1; }
	@test ! -e "$(DEST)" || { echo "$(DEST) already exists"; exit 1; }
	rsync -a --exclude node_modules --exclude .claude --exclude '*.map' --exclude package-lock.json --exclude dist ./ "$(DEST)/"
	cd "$(DEST)" && git init -q -b main && git add -A && git commit -qm "Newspaper starter"
	@if gh auth status >/dev/null 2>&1; then \
		cd "$(DEST)" && gh repo create "$(NAME)" --$(VISIBILITY) --source=. --push && \
		gh api -X POST "repos/{owner}/{repo}/pages" -f build_type=workflow >/dev/null && \
		echo "Pages enabled; first deploy is running: gh run watch"; \
	else \
		echo "Local repo at $(DEST). gh not logged in, so push it yourself and set Settings > Pages > Source to GitHub Actions."; \
	fi
