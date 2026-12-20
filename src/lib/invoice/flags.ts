// After an item is removed, flags for later items move up by one and flags for the removed item are dropped.
export function reindexFlags(flags: string[], removed: number): string[] {
  return flags.flatMap((f) => {
    const m = /^items\.(\d+)\.(.+)$/.exec(f);
    if (!m) return [f];
    const n = Number(m[1]);
    if (n === removed) return [];
    return [n > removed ? `items.${n - 1}.${m[2]}` : f];
  });
}
