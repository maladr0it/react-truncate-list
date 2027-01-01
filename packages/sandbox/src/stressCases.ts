// Each pair of table rows uses identical inputs in opposite directions.
const count = (n: number) => `+${n}`;
const more = (n: number) => `Show ${n} more`;
const long = (n: number) => `Show all ${n} remaining locations`;
const variable = (n: number) => n < 10 ? count(n) : n < 100 ? more(n) : long(n);

export const mixedCases = [
  { maxRows: 1, maxHeight: undefined, gap: 5.5, labelHeight: 24, label: count },
  { maxRows: 2, maxHeight: undefined, gap: 8, labelHeight: 32, label: variable },
  { maxRows: undefined, maxHeight: 92, gap: 0, labelHeight: 28, label: long },
  { maxRows: 3, maxHeight: 108, gap: 4.25, labelHeight: 56, label: variable },
];
