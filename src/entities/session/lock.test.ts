import { RELOCK_AFTER_MS, shouldLockOnResume, useLockStore } from "./lock";

describe("lock store", () => {
  it("starts locked and toggles with unlock and lock", () => {
    expect(useLockStore.getState().locked).toBe(true);

    useLockStore.getState().unlock();
    expect(useLockStore.getState().locked).toBe(false);

    useLockStore.getState().lock();
    expect(useLockStore.getState().locked).toBe(true);
  });
});

describe("shouldLockOnResume", () => {
  const backgroundedAt = 1_000_000;

  it("does not lock when the app never went to the background", () => {
    expect(shouldLockOnResume(null, backgroundedAt)).toBe(false);
  });

  it("does not lock when the app comes back before the relock window", () => {
    expect(shouldLockOnResume(backgroundedAt, backgroundedAt + RELOCK_AFTER_MS - 1)).toBe(false);
  });

  it("locks when the app comes back at or after the relock window", () => {
    expect(RELOCK_AFTER_MS).toBe(5 * 60 * 1000);
    expect(shouldLockOnResume(backgroundedAt, backgroundedAt + RELOCK_AFTER_MS)).toBe(true);
    expect(shouldLockOnResume(backgroundedAt, backgroundedAt + RELOCK_AFTER_MS * 2)).toBe(true);
  });
});
