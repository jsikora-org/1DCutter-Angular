/**
 * Szybkie wprowadzanie w tabelach: Enter w ostatnim wierszu dodaje nowy i przenosi tam kursor, Enter wyżej
 * przechodzi do tej samej kolumny w wierszu niżej. Wiersze oznaczone [data-row], pola w kolejności DOM.
 */
export function enterToNextRow(event: Event, row: number, rows: number, add: () => void): void {
  const input = event.target as HTMLElement;
  const rowEl = input.closest('[data-row]');
  const table = rowEl?.parentElement;
  if (!rowEl || !table) return;
  event.preventDefault();
  const col = [...rowEl.querySelectorAll('input')].indexOf(input as HTMLInputElement);
  if (row === rows - 1) add();
  // po dodaniu wiersza Angular musi go wyrenderować
  setTimeout(() => {
    const next = table.querySelector(`[data-row="${row + 1}"]`);
    const inputs = next ? [...next.querySelectorAll('input')] : [];
    (inputs[Math.max(0, col)] ?? inputs[0])?.focus();
    (inputs[Math.max(0, col)] ?? inputs[0])?.select?.();
  });
}

/** Wklejka wielowierszowa/z tabulatorami (Excel) — zwraca tekst albo null, gdy to zwykła wklejka do pola. */
export function tabularPaste(event: ClipboardEvent): string | null {
  const text = event.clipboardData?.getData('text/plain') ?? '';
  if (!/[\t\n]/.test(text.trim())) return null;
  event.preventDefault();
  return text;
}
