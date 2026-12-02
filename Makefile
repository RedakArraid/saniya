.PHONY: up dev down logs seed reset test e2e ps

up:
	docker compose up -d --build

dev:
	docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build

down:
	docker compose down

logs:
	docker compose logs -f --tail=100

ps:
	docker compose ps

seed:
	docker compose exec backend node dist/prisma/seed.js

reset:
	docker compose down -v
	docker compose up -d --build

test:
	docker compose exec backend npm test

e2e:
	cd e2e && npx playwright test
