/**
 * The keys that move a menu's focus, for every menu the site draws.
 *
 * Down and Up go over `items` and round the ends; Home and End go to the
 * ends. With the focus on none of them, Down starts at the first and Up at
 * the last. A key that moved the focus is taken (its own action is
 * prevented, so the page does not scroll under the menu), and the answer
 * says whether it was: a caller stops it going further, or handles another.
 */
export function moveMenuFocus(event: { key: string; preventDefault: () => void }, items: HTMLElement[]): boolean {
  if (items.length === 0) return false;
  const at = items.indexOf(document.activeElement as HTMLElement);
  const last = items.length - 1;
  let to: number;
  switch (event.key) {
    case "ArrowDown":
      to = at === last ? 0 : at + 1;
      break;
    case "ArrowUp":
      to = at <= 0 ? last : at - 1;
      break;
    case "Home":
      to = 0;
      break;
    case "End":
      to = last;
      break;
    default:
      return false;
  }
  event.preventDefault();
  items[to].focus();
  return true;
}
