APP := popup-diorama

.PHONY: dev build test

$(APP)/node_modules: $(APP)/package-lock.json
	cd $(APP) && npm ci
	touch $@

# Vite takes the first free port from 5173; `make dev PORT=3001` asks for one.
dev: $(APP)/node_modules
	cd $(APP) && npm run dev -- $(if $(PORT),--port $(PORT))

# Static site for GitHub Pages, in popup-diorama/dist-example
build: $(APP)/node_modules
	cd $(APP) && npm run build:example

test: $(APP)/node_modules
	cd $(APP) && npm test
