# Plan: Cutter 1D + 2D — kolejny etap

> **Status (2026-12-19):** A–F i G wdrożone (z jednostkami mm/cm/m/cale, cięciami pod kątem i wersją EN).
> Odłożone: DXF dla CNC, import z woodworks przez API, kalkulator materiału i integracje z hurtowniami (H).

Stan wyjściowy: 1D działa (Angular 21 + Spring Boot 3.5, k3s, Postgres). Repo: `1DCutter-Angular` (FE), `1DCutter-Back` (BE).
Każdy etap kończy się zielonymi testami i deployem na `main`. Etapy A–F to rdzeń (Twoja lista), G–H to ficzery
na później; w środku oznaczam ★ rzeczy, które moim zdaniem najbardziej podnoszą wartość aplikacji.

Docelowo: narzędzie, które stolarz/ślusarz otwiera na komputerze w biurze (planowanie, wycena) i na tablecie
przy pile (lista cięć, odhaczanie). Wszystko po polsku, z myślą o udostępnieniu ludziom.

---

## A. Porządki w 1D

1. **Główny widok wyników = wizualizacja.** Zostaje linia z metodą/optimum, kafelki i pręty.
   Tabele (surowiec, odcinki, lista cięć) → dialog **„Szczegóły i lista cięć”** z drukiem.
2. **Metody 1D:** w UI zostają **Szybki**, **Minimalny odpad** (domyślny dla zalogowanych), **Najmniej rozkrojów**.
   „Best Fit” i „Historyczny” chowam z UI (kod zostaje, historyczny jako pamiątka).
3. ★ **Minimalna użyteczna resztka** (opcja): resztki krótsze niż X to odpad, dłuższe — „do magazynu”
   (osobno w podsumowaniu; podstawa pod magazyn resztek w G).
4. ★ **Cięcia pod kątem** (profile aluminiowe/listwy): kąt na każdym końcu odcinka (np. 45°/45°),
   wliczany w zużycie przy podanej szerokości profilu. Opcjonalne, domyślnie wyłączone.

## B. Profil i bezpieczeństwo kont

W modalu profilu widać było **e-mail**, a u kont sprzed 19.12 w kolumnie `email` leży jawne hasło (stary bug
`email = password`). Hasła są hashowane bcryptem już teraz — trzeba posprzątać dane i widok.

1. **Migracja przy starcie BE:** `email` pasuje do hasha hasła (`bcrypt.matches`) albo nie wygląda na e-mail
   → `email = null`. Log liczby poprawionych kont.
2. **bcrypt cost 12** (stare hashe działają dalej, przehashowanie przy logowaniu).
3. **Nowy profil:** login (odczyt), e-mail (edycja + unikalność), telefon, strona; **zmiana hasła**
   (obecne + nowe ×2); **usunięcie konta** z potwierdzeniem hasłem; brak e-maila → prośba o uzupełnienie.
4. ★ **Ustawienia domyślne użytkownika:** jednostka (mm/cm), domyślny rzaz, obrzeże, waluta — wypełniają nowe projekty.
5. Limity prób logowania/rejestracji (nginx `limit_req`), nagłówki bezpieczeństwa.

## C. Nawigacja i projekty

- W pasku górnym przełącznik **1D | 2D**; trasy `/1d` i `/2d` (`/` → ostatnio używany tryb).
- Osobne projekty 1D i 2D (do 5 każdy), wspólne konto.
- ★ **Duplikuj projekt** i **Nowy z szablonu** (np. „Szafka kuchenna 60”, „Regał” — kilka gotowych list).
- ★ **Cofnij / ponów** (Ctrl+Z / Ctrl+Y) w edytorze list.
- ★ **Szybkie wprowadzanie:** Enter = nowy wiersz, strzałki między komórkami, **wklejanie z Excela**
  (zaznaczasz kolumny w arkuszu, Ctrl+V w tabeli → wiersze).

## D. Rozkrój 2D (rdzeń)

### Model (wzorowany na liście formatek z woodworks: name, width, height, thickness, count, material)
- **Płyta:** nazwa, długość × szerokość, grubość, materiał, ilość (lub „bez limitu”), cena/szt., kierunek słojów.
- **Formatka:** nazwa, długość × szerokość, grubość, materiał, ilość, **słój** (blokuje obrót),
  ★ **okleina** na każdej z 4 krawędzi (z grubością — opcjonalnie odejmowana od wymiaru formatki).
- **Opcje:** rzaz, obrzeże płyty, **cięcia gilotynowe** (piła formatowa, domyślnie) / swobodne (CNC),
  ★ **kierunek pierwszego cięcia** (wzdłuż/w poprzek — jak tniesz pasy na pile), liczenie kosztów.
- Formatki trafiają tylko na płyty o tym samym materiale i grubości; optymalizacja per grupa, wyniki razem.

### Algorytm — jeden, możliwie najlepszy
- Płyta po płycie: dla każdej kolejnej płyty pakowanie wieloma strategiami (kolejności formatek × reguły
  wyboru miejsca/podziału), zostaje ułożenie z największym wykorzystaniem płyty; przy kilku rozmiarach
  sprawdzany każdy (lub najtańszy na m² przy kosztach).
- Gilotynowy: packer gilotynowy (każde cięcie przez cały kawałek — wykonalne na pile formatowej),
  preferencja pasów zgodnie z „kierunkiem pierwszego cięcia”. Swobodny: MaxRects.
- Rzaz i obrzeże liczone dokładnie (jak w 1D: wymiar + rzaz, pole płyty pomniejszone o obrzeże).
- Do końca budżetu czasu (~3 s): losowe zaburzenia i ponowne pakowanie, zostaje najlepsze.
- Ostatnią płytę próbujemy przenieść na mniejszy dostępny rozmiar; identyczne płyty grupowane („3×”).
- ★ **Kolejność cięć na pile** (tryb gilotynowy): numerowane cięcia od pierwszego pasa do ostatniej formatki,
  liczba i łączna długość cięć.

### Widok 2D — struktura jak 1D
- Lewa kolumna: płyty, formatki, ustawienia, import/eksport. Prawa: kafelki + **podgląd płyt w SVG** w skali.
- Formatki bez napisów (czytelnie); **po najechaniu**: podświetlenie + wymiary, nazwa, obrót, okleina.
  Kliknięcie formatki podświetla jej wiersz na liście (i odwrotnie).
- ★ Kolor formatki wg pozycji z listy (te same formatki = ten sam kolor), słój jako delikatne kreskowanie.
- ★ Resztki ≥ minimalnego rozmiaru zaznaczone jako „użyteczne” (z wymiarami po najechaniu).
- Szczegóły (formatki per płyta, zestawienie płyt, okleina w mb) w dialogu z drukiem.
- Projekty 2D: autosave jak w 1D; bez konta — w przeglądarce z limitem (1 rodzaj płyty, 10 pozycji formatek).

### Backend
- Projekty 2D jako dokument JSON (`sheet_project`: id, user_id, nazwa, daty, dane, wynik).
- Endpointy: `/user/sheet-projects` (lista, aktywny, CRUD, duplikacja), `/cut2d`, `/cut2dfree`.
- Limity wejścia (liczba formatek/płyt, czas obliczeń) przeciw przeciążeniu.

## E. Import / eksport

Kontraktu z woodworks jeszcze nie ma → import **elastyczny**, eksport w **domyślnym formacie**, który zaproponujemy.

- **Import CSV/TXT** (i wklejka z Excela): wykrywa separator, nagłówek, cudzysłowy, przecinek dziesiętny.
  Dialog z podglądem i **mapowaniem kolumn** (auto-zgadywanie PL/EN: nazwa/name, długość/height/length,
  szerokość/width, grubość/thickness, ilość/count/qty, materiał/material, słój/grain/obrót).
  ★ Zapamiętane mapowanie jako „profil importu” (np. „woodworks”) — przy kolejnym pliku zero klikania.
  Tryb: zastąp / dopisz. Działa w 1D i 2D.
- **Eksport CSV** (UTF-8 z BOM, `;`, przecinek dziesiętny — otwiera się w Excelu):
  `nazwa;dlugosc;szerokosc;grubosc;ilosc;material;sloj` — propozycja kontraktu także dla eksportu z woodworks.
- ★ **Eksport PDF:** plan rozkroju (płyty/pręty w skali, lista cięć, zestawienie materiału) — do wydruku lub wysłania klientowi.
- ★ **Etykiety na formatki** (PDF, arkusz naklejek A4): nazwa, wymiar, okleina, nr płyty, kod QR projektu.
- Później: **DXF** dla CNC (tryb swobodny), import bezpośrednio z woodworks przez API.

## F. Jakość i „produkcyjność”

- **Testy BE:** walidator 2D (w granicach płyty, bez nakładania z rzazem, obrót tylko gdy wolno, liczności,
  **własność gilotynowa sprawdzana rekurencyjnie**), testy jakości na znanych instancjach (wykorzystanie ≥ progu),
  API projektów 2D, profil/hasło, migracja e-maili, limity, import danych brzegowych.
- **Testy FE (Vitest):** parser CSV + mapowanie, round-trip eksport → import, store (autosave, flush przed
  przełączeniem, cofnij/ponów), helpery wyników 1D/2D, wklejanie z Excela.
- **CI:** testy w buildzie obrazów (czerwone testy = brak deployu). Healthchecki już są.
- nginx: limity na endpointy liczące i logowanie; nagłówki bezpieczeństwa; kompresja.
- Obsługa błędów i stanów pustych wszędzie; dostępność (klawiatura, kontrast, aria).
- README w obu repo (architektura, dev, deploy, format CSV), krótka strona „Jak to działa” w aplikacji.

---

## G. Ficzery na kolejny etap (po wdrożeniu A–F)

- ★★ **Magazyn resztek (1D i 2D):** po cięciu jednym kliknięciem „zapisz resztki do magazynu”; przy kolejnym
  projekcie optymalizator **najpierw zużywa resztki**, dopiero potem nowy materiał. Duża realna oszczędność.
- ★★ **Tryb warsztatowy (tablet przy pile):** duży widok „następne cięcie”, odhaczanie wyciętych formatek,
  postęp; działa offline (PWA), stan zapisuje się na koncie.
- ★ **Wycena dla klienta:** materiał + okleina (zł/mb) + cięcie (zł/mb cięcia lub /szt.) + marża → PDF
  z logo; świetne dla małego zakładu stolarskiego.
- ★ **Porównanie wariantów:** dwa ustawienia obok siebie (np. gilotyna vs swobodne, płyta 2800 vs 2070),
  różnica w płytach/koszcie/cięciach.
- **Udostępnianie projektu linkiem** (tylko do odczytu) — klient/pracownik widzi plan bez konta.
- **Historia obliczeń** w projekcie (ostatnie wyniki, przywróć).
- **Wielojęzyczność** (EN), jednostki calowe.

## H. Pomysły luźne

- Kalkulator materiału przed projektem („ile płyt kupić na tę listę?”) — szybkie oszacowanie bez rozkroju.
- Integracja z hurtowniami (cenniki płyt) — import cennika CSV.
- Raport „ile zaoszczędziłeś” względem cięcia naiwnego.

---

## Decyzje (moje propozycje — potwierdź lub zmień)

1. Punkt „jeden najlepszy algorytm” dotyczy 2D; w 1D zostają 3 metody, „Historyczny” i „Best Fit” znikają z UI. **→ tak**
2. 2D bez konta: tak, z limitem (1 rodzaj płyty, 10 pozycji formatek). **→ tak**
3. Okleina: w modelu i eksporcie od razu (etap D), odejmowanie grubości okleiny od wymiaru — opcja. **→ tak**
4. Format CSV `nazwa;dlugosc;szerokosc;grubosc;ilosc;material;sloj` jako propozycja dla woodworks. **→ tak**
5. Kolejność prac: A → B → C → D → E → F (F przeplatane z każdym etapem — testy piszę na bieżąco), potem G.
