.PHONY: up dev down logs seed reset test e2e ps ssh deploy-staging deploy-prod deploy-all vps-status vps-logs-staging vps-logs-prod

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

ssh:
	ssh vps-saniya

deploy-staging:
	./deploy/deploy.sh staging

deploy-prod:
	./deploy/deploy.sh prod

deploy-all:
	./deploy/deploy.sh all

vps-status:
	ssh vps-saniya "docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'"

vps-logs-staging:
	ssh vps-saniya "cd /opt/saniya/staging && docker compose -p saniya-staging -f docker-compose.yml -f docker-compose.vps.yml -f docker-compose.staging.yml logs -f --tail=100"

vps-logs-prod:
	ssh vps-saniya "cd /opt/saniya/prod && docker compose -p saniya-prod -f docker-compose.yml -f docker-compose.vps.yml logs -f --tail=100"
