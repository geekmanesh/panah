.PHONY: up down logs test smoke ps

up:
	docker compose up --build -d

down:
	docker compose down

logs:
	docker compose logs -f

ps:
	docker compose ps

test:
	docker compose --profile test run --rm --build test

smoke:
	./scripts/smoke.sh
