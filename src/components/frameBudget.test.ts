import { FrameBudget } from "./frameBudget";

function clock() {
  const budget = new FrameBudget();
  let now = 0;
  function run(frames: number, ms: number) {
    let changes = 0;
    for (let i = 0; i < frames; i++) {
      now += ms;
      if (budget.sample(now)) changes++;
    }
    return changes;
  }
  return { budget, run };
}

test("the HDR budget respects native density and large displays", () => {
  const { budget } = clock();
  expect(budget.density(1440, 900, 2)).toBeCloseTo(1.6);
  expect(budget.density(1920, 1080, 1)).toBe(1);
  expect(budget.density(390, 844, 3)).toBe(2);
  expect(budget.density(3840, 2160, 1) ** 2 * 3840 * 2160).toBeCloseTo(2304 * 1440);
});

test("stable display cadence, background pauses and a single miss do not reduce quality", () => {
  const { run } = clock();
  expect(run(480, 1000 / 60)).toBe(0);
  expect(run(1, 4000)).toBe(0);
  expect(run(47, 1000 / 120)).toBe(0);
  expect(run(1, 17)).toBe(0);
});

test("sustained missed refreshes reduce HDR cost in bounded steps and recover slowly", () => {
  const { budget, run } = clock();
  expect(run(48, 8.33)).toBe(0);
  expect(run(48 * 5, 16.67)).toBe(3);
  expect(budget.density(1440, 900, 2)).toBe(1);
  expect(run(48 * 15, 8.33)).toBe(0);
  expect(run(48, 8.33)).toBe(1);
  expect(run(48 * 32, 8.33)).toBe(2);
  expect(budget.density(1440, 900, 2)).toBeCloseTo(1.6);
});
