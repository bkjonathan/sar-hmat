// Each document stays within the Firestore rules expression budget.
export const planPartSize = 6;
export const maxPlanParts = 5;
export function partId(parent, index) {
  return `part~${parent}~${index}`;
}
export function assemblePlan(record, parts) {
  if (!record.partCount) return record.value;
  const items = [...record.value.items];
  for (let index = 1; index <= record.partCount; index++) {
    const part = parts.get(partId(`${record.kind}~${record.id}`, index));
    if (!part || part.writeId !== record.writeId) return null;
    items.push(...part.items);
  }
  return { ...record.value, items };
}
