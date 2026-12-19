# Cutting Optimizer — frontend

Optymalizator rozkroju **1D** (pręty, listwy, profile) i **2D** (płyty, formatki). Angular 21 (standalone, signals,
zoneless) + Angular Material 3. Backend: [1DCutter-Back](https://github.com/jsikora-org/1DCutter-Back).

Live: https://cutter.jsikora.uk/

## Funkcje

- **1D:** metody *Szybki*, *Minimalny odpad* (LP, z potwierdzeniem optimum), *Najmniej rozkrojów*; minimalna
  użyteczna resztka; szczegóły i lista cięć do druku.
- **2D:** cięcia gilotynowe (piła formatowa, kierunek pierwszych cięć) lub swobodne (CNC), rzaz, obrzeże,
  materiał/grubość, słój (blokada obrotu), okleina (z odejmowaniem grubości), kolejność cięć, resztki użyteczne,
  podgląd w skali z wymiarami po najechaniu, szczegóły do druku, etykiety z kodem QR.
- Projekty (do 5 na tryb) z autosave, szablony, duplikowanie, cofnij/ponów (Ctrl+Z/Ctrl+Y).
- Szybkie wprowadzanie: Enter = następny wiersz, wklejanie kolumn z Excela.
- Import CSV/TXT z mapowaniem kolumn (zapamiętywanym), eksport CSV.
- Bez konta: projekt w przeglądarce, z limitami.

## Format CSV (eksport, propozycja kontraktu dla woodworks)

UTF-8 z BOM, separator `;`, przecinek dziesiętny:

```
nazwa;dlugosc;szerokosc;grubosc;ilosc;material;sloj
Bok;720;560;18;2;Biała;tak
```

Import przyjmuje też inne układy (`,`/tab, nagłówki PL/EN jak `width;height;thickness;count;material`,
pliki bez nagłówka) — kolumny mapuje się w dialogu, mapowanie jest zapamiętywane dla danego nagłówka.

## Dev

```
npm install
npm start          # ng serve; /api -> backend localhost:8080 (proxy.conf.json)
npm test           # Vitest
```

## Struktura

- `core/` — auth (JWT, interceptor), API 1D, `ProjectStore` (stan projektu 1D), pole liczbowe
- `cutter/` — ekran 1D, wyniki, zestawienia (`summary.ts`), szczegóły/druk
- `sheet/` — ekran 2D, `SheetStore`, podgląd SVG, wyniki, szczegóły, etykiety
- `shared/` — CSV, import, historia zmian, druk, szablony, nagłówek edytora, dialog projektów

Deploy: push na `main` → `.github/workflows/deploy-prod-k3s.yml`. Testy uruchamiają się w buildzie obrazu
(czerwone testy = brak deployu). nginx: proxy `/api` do backendu w klastrze, limity na logowanie i liczenie.
