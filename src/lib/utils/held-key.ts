// A held key repeats. Each repeat of Enter clicks the button that has focus, and
// each repeat of a character, Space among them, types into the field that has it.
function stopRepeats(event: KeyboardEvent): void {
  if (event.repeat && (event.key === "Enter" || event.key.length === 1)) {
    event.preventDefault();
    event.stopImmediatePropagation();
  } else {
    document.removeEventListener("keydown", stopRepeats, true);
  }
}

/**
 * Ends the current key press, so that a held Enter or character key does nothing
 * more until it is pressed again. Call it when a picker opens or takes a choice.
 *
 * Both move focus, and the repeats would act on whatever has it next: the first
 * entry of the list that opened, the button that opened it, or the field that
 * the app went on to. Repeats that no picker acted on, such as line breaks in a
 * text area, are left alone.
 */
export function endKeyPress(): void {
  document.addEventListener("keydown", stopRepeats, true);
}
