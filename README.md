# 1D Cutting Optimizer — frontend

Optymalizator rozkroju prętów/listew: rozkłada odcinki na dostępnym surowcu z minimalnym odpadem.
Angular 21 (standalone, signals, zoneless) + Angular Material 3. Backend: [1DCutter-Back](https://github.com/jsikora-org/1DCutter-Back).

Live: https://cutter.jsikora.uk/

## Dev

```
npm install
npm start          # ng serve, /api proxy'owane na backend localhost:8080 (proxy.conf.json)
```

## Struktura

- `core/project.store.ts` — jedyne źródło stanu projektu (edycja, zapis z debounce, liczenie, projekty)
- `core/auth.service.ts` + `auth.interceptor.ts` — token JWT, wylogowanie po wygaśnięciu / 401
- `cutter/` — ekran główny i widok wyników
- `projects/`, `auth/` — dialog projektów, logowanie, rejestracja, profil

Deploy: push na `main` → `.github/workflows/deploy-prod-k3s.yml` (obraz nginx, `/api` → backend w klastrze).
