import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import { ToastHost, useToastStore } from "./undo-toast";

describe("ToastHost", () => {
  let changeAppState: (status: AppStateStatus) => void = () => undefined;
  beforeEach(() => {
    jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
      changeAppState = listener;
      return { remove: jest.fn() };
    });
    useToastStore.setState({ toast: null });
    jest.useFakeTimers();
  });
  afterEach(() => jest.useRealTimers());

  it("shows nothing until a toast is asked for", async () => {
    await render(<ToastHost />);
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  it("runs the deferred action once the 5 s are up and hides the toast", async () => {
    const onExpire = jest.fn();
    const onUndo = jest.fn();
    await render(<ToastHost />);

    await act(() => useToastStore.getState().show({ message: "Lançamento excluído", onUndo, onExpire }));
    expect(screen.getByText("Lançamento excluído")).toBeOnTheScreen();
    await act(() => jest.advanceTimersByTime(4_999));
    expect(onExpire).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTime(1));

    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(onUndo).not.toHaveBeenCalled();
    expect(screen.queryByText("Lançamento excluído")).not.toBeOnTheScreen();
  });

  it("undoes instead of running the action when Desfazer is pressed in time", async () => {
    const onExpire = jest.fn();
    const onUndo = jest.fn();
    await render(<ToastHost />);
    await act(() => useToastStore.getState().show({ message: "Lançamento excluído", onUndo, onExpire }));

    await fireEvent.press(screen.getByRole("button", { name: "Desfazer" }));
    await act(() => jest.advanceTimersByTime(5_000));

    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onExpire).not.toHaveBeenCalled();
    expect(screen.queryByText("Lançamento excluído")).not.toBeOnTheScreen();
  });

  it("runs the deferred action once when the app goes to the background, even if the timer is also up", async () => {
    const onExpire = jest.fn();
    await render(<ToastHost />);
    await act(() => useToastStore.getState().show({ message: "Lançamento excluído", onUndo: jest.fn(), onExpire }));

    await act(() => {
      changeAppState("background");
      expect(onExpire).toHaveBeenCalledTimes(1);
      jest.advanceTimersByTime(5_000);
    });
    await act(() => changeAppState("active"));

    expect(onExpire).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Lançamento excluído")).not.toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeOnTheScreen();
  });

  it("does not run again in the background what Desfazer or the timer already settled", async () => {
    const undone = jest.fn();
    const expired = jest.fn();
    await render(<ToastHost />);

    await act(() => useToastStore.getState().show({ message: "Primeiro", onUndo: jest.fn(), onExpire: undone }));
    await fireEvent.press(screen.getByRole("button", { name: "Desfazer" }));
    await act(() => changeAppState("background"));
    await act(() => useToastStore.getState().show({ message: "Segundo", onUndo: jest.fn(), onExpire: expired }));
    await act(() => {
      jest.advanceTimersByTime(5_000);
      changeAppState("background");
    });

    expect(undone).not.toHaveBeenCalled();
    expect(expired).toHaveBeenCalledTimes(1);
  });

  it("keeps Desfazer through a brief inactive, and through the background when nothing waits to be sent", async () => {
    const onExpire = jest.fn();
    await render(<ToastHost />);

    await act(() => useToastStore.getState().show({ message: "Lançamento excluído", onUndo: jest.fn(), onExpire }));
    await act(() => changeAppState("inactive"));
    expect(onExpire).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Desfazer" })).toBeOnTheScreen();

    await act(() => useToastStore.getState().show({ message: "Pagamento desfeito", onUndo: jest.fn() }));
    await act(() => changeAppState("background"));
    expect(screen.getByRole("button", { name: "Desfazer" })).toBeOnTheScreen();
  });

  it("shows a failure with the alert icon and no Desfazer", async () => {
    await render(<ToastHost />);

    await act(() => useToastStore.getState().show({ message: "O cofrinho ficaria negativo.", tone: "error" }));

    expect(screen.getByText("O cofrinho ficaria negativo.")).toBeOnTheScreen();
    expect(screen.getByTestId("toast-error")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeOnTheScreen();
  });

  it("runs the pending action right away when a second toast replaces it", async () => {
    const firstExpire = jest.fn();
    await render(<ToastHost />);
    await act(() => useToastStore.getState().show({ message: "Primeiro", onUndo: jest.fn(), onExpire: firstExpire }));

    await act(() => useToastStore.getState().show({ message: "Lançamento salvo" }));

    expect(firstExpire).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Lançamento salvo")).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Desfazer" })).not.toBeOnTheScreen();
  });
});
