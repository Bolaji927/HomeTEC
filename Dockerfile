# The hosted walkthrough: a small web server with index.html, packed once ahead of time, and the film
FROM docker.io/library/alpine:3.22 AS pack
RUN apk add --no-cache brotli
COPY index.html /srv/index.html
COPY film /srv/film
RUN brotli -k -q 9 /srv/index.html; gzip -k -6 /srv/index.html

FROM docker.io/library/caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=pack /srv /srv
