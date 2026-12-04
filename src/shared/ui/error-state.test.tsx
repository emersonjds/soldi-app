import { fireEvent, render, screen } from "@testing-library/react-native";

import { ApiError } from "@/shared/api/client";
import { createWrapper } from "@/shared/testing/providers";

import { ErrorState } from "./error-state";

describe("ErrorState", () => {
  it("shows the generic copy for an API error, never the server text", async () => {
    const onRetry = jest.fn();
    await render(<ErrorState error={new ApiError(500, "Internal boom")} onRetry={onRetry} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText("Não deu para carregar")).toBeOnTheScreen();
    expect(screen.getByText("Confira a internet e tente de novo.")).toBeOnTheScreen();
    expect(screen.queryByText(/boom/)).toBeNull();
    await fireEvent.press(screen.getByRole("button", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("shows the offline copy when the request never got an HTTP status", async () => {
    await render(<ErrorState error={new TypeError("Network request failed")} onRetry={jest.fn()} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText("Sem internet")).toBeOnTheScreen();
    expect(screen.getByText("Quando a conexão voltar, toque em Tentar de novo.")).toBeOnTheScreen();
  });

  it("stays inside the card with a retry link", async () => {
    const onRetry = jest.fn();
    await render(<ErrorState variant="card-inline" error={new ApiError(503, "down")} onRetry={onRetry} />, {
      wrapper: createWrapper(),
    });
    expect(screen.getByText("Não deu para carregar esta parte.")).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole("link", { name: "Tentar de novo" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
