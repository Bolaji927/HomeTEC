# The hosted walkthrough: build.mjs splits the page into packs, already squeezed for sending, and a small web server hands them out
FROM docker.io/library/node:22-alpine AS pack
WORKDIR /site
COPY build.mjs ./
COPY src ./src
COPY film ./film
RUN node build.mjs web

FROM docker.io/library/caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=pack /site/web /srv
