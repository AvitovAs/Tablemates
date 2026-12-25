/** Puts the cursor in the message box, after the button that was pressed is gone. */
export function focusMessage(): void {
  requestAnimationFrame(() => document.getElementById('team-message')?.focus());
}
