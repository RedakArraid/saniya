FROM node:22-alpine AS base
WORKDIR /app

FROM base AS deps
COPY package*.json ./
RUN npm install

FROM deps AS build
COPY . .
ARG NEXT_PUBLIC_API_URL=""
ARG COOKIE_SUFFIX=""
ENV NEXT_PUBLIC_API_URL=${NEXT_PUBLIC_API_URL}
ENV COOKIE_SUFFIX=${COOKIE_SUFFIX}
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM base AS runner
ARG COOKIE_SUFFIX=""
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV COOKIE_SUFFIX=${COOKIE_SUFFIX}
RUN mkdir -p public
COPY --from=build /app/public ./public
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static

EXPOSE 3000
CMD ["node", "server.js"]
