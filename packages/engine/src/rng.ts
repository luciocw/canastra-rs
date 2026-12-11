/** Gerador mulberry32: determinístico a partir de uma semente, para testes reproduzíveis. */
export const nextRandom = (state: number): { readonly value: number; readonly state: number } => {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, state: next };
};

/** Embaralha com Fisher-Yates e devolve o novo estado do gerador. */
export const shuffle = <T>(
  items: readonly T[],
  state: number,
): { readonly items: T[]; readonly state: number } => {
  const result = [...items];
  let current = state;
  for (let index = result.length - 1; index > 0; index -= 1) {
    const random = nextRandom(current);
    current = random.state;
    const swapIndex = Math.floor(random.value * (index + 1));
    const a = result[index];
    const b = result[swapIndex];
    if (a === undefined || b === undefined) continue;
    result[index] = b;
    result[swapIndex] = a;
  }
  return { items: result, state: current };
};
