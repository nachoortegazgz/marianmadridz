/** Resolve only the timestamp already persisted on the native TPV record.
 * Never substitute worker time: that could misstate occurrence provenance.
 */
export function resolveTpvSaleOccurredAt(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }
  if (typeof value !== "string" || !value.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}
