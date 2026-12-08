import { usePendingPickStore } from "./pending-pick";

afterEach(() => usePendingPickStore.setState({ pending: null }));

describe("pending pick store", () => {
  it("starts empty", () => {
    expect(usePendingPickStore.getState().pending).toBeNull();
    expect(usePendingPickStore.getState().take("daily")).toBeNull();
  });

  it("hands an offered category to the picker of its kind once", () => {
    usePendingPickStore.getState().offer({ categoryId: "id-Farmácia", kind: "daily" });

    expect(usePendingPickStore.getState().take("daily")).toBe("id-Farmácia");
    expect(usePendingPickStore.getState().pending).toBeNull();
    expect(usePendingPickStore.getState().take("daily")).toBeNull();
  });

  it("keeps an offer of another kind for its own picker", () => {
    usePendingPickStore.getState().offer({ categoryId: "id-Salário", kind: "income" });

    expect(usePendingPickStore.getState().take("daily")).toBeNull();
    expect(usePendingPickStore.getState().pending).toEqual({ categoryId: "id-Salário", kind: "income" });
  });
});
