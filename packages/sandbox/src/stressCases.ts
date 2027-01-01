export type StressCase = {
  title: string;
  hint: string;
  maxRows?: number;
  maxHeight?: number;
  gap: number;
  rtl?: boolean;
  chip: (index: number) => { width: number | string; height: number };
  label: (hidden: number) => string;
  labelHeight: number;
};

const count = (n: number) => `+${n}`;
const more = (n: number) => `Show ${n} more`;
const long = (n: number) => `Show all ${n} remaining locations`;

export const stressCases: StressCase[] = [
  {
    title: "Growing label",
    hint: "The label gets longer at 10 and 100 hidden items.",
    maxRows: 1,
    gap: 6,
    chip: () => ({ width: 72, height: 28 }),
    label: (n) => n < 10 ? count(n) : n < 100 ? more(n) : long(n),
    labelHeight: 28,
  },
  {
    title: "Uneven heights",
    hint: "Chips from 20 to 64px tall must fit within 96px.",
    maxHeight: 96,
    gap: 4,
    chip: (i) => ({ width: [84, 42, 110, 56, 70][i % 5], height: [20, 64, 36, 52, 28][i % 5] }),
    label: count,
    labelHeight: 28,
  },
  {
    title: "Oversized first item",
    hint: "Below 480px, only the count can fit, even with two rows.",
    maxRows: 2,
    gap: 8,
    chip: (i) => ({ width: i === 0 ? 480 : 56, height: 32 }),
    label: count,
    labelHeight: 32,
  },
  {
    title: "Tall overflow control",
    hint: "A 48px control competes with three rows of 20px chips in 72px.",
    maxRows: 3,
    maxHeight: 72,
    gap: 4,
    chip: (i) => ({ width: i % 2 ? 124 : 108, height: 20 }),
    label: long,
    labelHeight: 48,
  },
  {
    title: "Right to left",
    hint: "Fractional widths and 5.5px gaps put the cutoff between pixels.",
    rtl: true,
    maxRows: 2,
    gap: 5.5,
    chip: (i) => ({ width: [38.25, 114.5, 64.75][i % 3], height: 32 }),
    label: more,
    labelHeight: 32,
  },
  {
    title: "Full-width items",
    hint: "The control needs a row of its own within 100px.",
    maxHeight: 100,
    gap: 4,
    chip: (i) => ({ width: "100%", height: i % 2 ? 36 : 28 }),
    label: more,
    labelHeight: 28,
  },
];
