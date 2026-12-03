// Shared by the server and the browser, so it must not import Firebase.
// A slot stores one item as before, or a list when it holds two or more, so
// menus saved before multi-item slots need no migration.
export const maxSlotItems = 4;

/** Every item in a stored slot, oldest first. */
export function slotItems(value) {
  return Array.isArray(value) ? value : value ? [value] : [];
}

/** The stored form of a slot's items, or undefined for an empty slot. */
export function packSlot(items) {
  return items.length === 0 ? undefined : items.length === 1 ? items[0] : items;
}
