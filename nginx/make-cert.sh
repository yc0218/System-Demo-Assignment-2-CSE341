#!/bin/sh
# Uses the mkcert certificate from nginx/certs when there is one (see README).
# Otherwise makes a temporary one, which is enough to try the system on one PC.
set -e
[ -f /etc/nginx/certs/cert.pem ] && exit 0
mkdir -p /etc/nginx/certs
openssl req -x509 -newkey rsa:2048 -nodes -days 365 -subj "/CN=ppdk.local" \
  -addext "subjectAltName=DNS:ppdk.local,DNS:localhost,IP:127.0.0.1" \
  -keyout /etc/nginx/certs/key.pem -out /etc/nginx/certs/cert.pem 2>/dev/null
