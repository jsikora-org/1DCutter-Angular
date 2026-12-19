#!/usr/bin/env bash
# Web potrzebuje tylko ghcr-secret (pull obrazu). Sekrety backendu (DB) tworzy workflow w repo
# 1DCutter-Back. Wołane z CI po eksporcie GH_USER/GH_TOKEN.
set -euo pipefail

NAMESPACE="onedcutter-prod"

kubectl -n "$NAMESPACE" create secret docker-registry ghcr-secret \
  --docker-server=ghcr.io \
  --docker-username="$GH_USER" \
  --docker-password="$GH_TOKEN" \
  --dry-run=client -o yaml | kubectl apply -f -
