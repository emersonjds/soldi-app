// React Native ships requestIdleCallback; jest's environment does not.
globalThis.requestIdleCallback ??= (callback) =>
  setTimeout(() => callback({ didTimeout: false, timeRemaining: () => 0 }), 0);
