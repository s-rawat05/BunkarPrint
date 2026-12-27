# BunkarPrint web (used by docker-compose; production deploys to Vercel).
# Build context: repository root (so eval/ results can be copied into the app).
FROM node:22-alpine AS build
WORKDIR /repo
COPY apps/web/package.json apps/web/package-lock.json apps/web/
RUN cd apps/web && npm ci --no-audit --no-fund
COPY apps/web apps/web
COPY eval eval
ARG NEXT_PUBLIC_API_URL=http://localhost:8000
ARG NEXT_PUBLIC_SIGNING_PUBLIC_KEY=
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_SIGNING_PUBLIC_KEY=$NEXT_PUBLIC_SIGNING_PUBLIC_KEY \
    NEXT_TELEMETRY_DISABLED=1
RUN cd apps/web && npm run build

FROM node:22-alpine
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo/apps/web
COPY --from=build /repo/apps/web ./
EXPOSE 3000
CMD ["npx", "next", "start", "-p", "3000"]
