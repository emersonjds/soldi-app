import { act, renderHook, waitFor } from "@testing-library/react-native";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";

import { useSelectedMonth } from "@/entities/month/selected-month";
import { ApiError, api, type Schemas } from "@/shared/api/client";
import { createTestQueryClient, createWrapper } from "@/shared/testing/providers";
import { useToastStore } from "@/shared/ui/undo-toast";

import { useLockStore } from "./lock";
import {
  homeFor,
  leaveWhenSessionEnds,
  useAdmin,
  useChangePassword,
  useCompleteOnboarding,
  useDeleteAccount,
  useFeature,
  useMarkTourSeen,
  useRequestPasswordReset,
  useSession,
  useSignIn,
  useSignOut,
  useSignUp,
  useUpdateName,
} from "./model";

jest.mock("expo-router", () => ({ router: { replace: jest.fn(), dismissAll: jest.fn(), canDismiss: () => true } }));
jest.mock("expo-notifications", () => ({
  cancelAllScheduledNotificationsAsync: jest.fn(async () => undefined),
  dismissAllNotificationsAsync: jest.fn(async () => undefined),
}));
jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockedStore = jest.mocked(SecureStore);

const user: Schemas["User"] = {
  id: "7f1c2b8e-0000-4000-8000-000000000001",
  email: "ana@example.com",
  name: "Ana",
  email_verified: true,
  onboarded: true,
  tour_seen: true,
  admin: false,
  features: [],
};

const responseOf = (status: number) => new Response(null, { status });

describe("a session read still on its way", () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [
      "signing in",
      () => {
        const signIn = useSignIn();
        return () => signIn.mutateAsync({ email: "bia@example.com", password: "a long password" });
      },
    ],
    [
      "changing the name",
      () => {
        const updateName = useUpdateName();
        return () => updateName.mutateAsync("Bia");
      },
    ],
  ])("does not undo %s when it answers late", async (_case, useChange) => {
    const changed = { ...user, id: "7f1c2b8e-0000-4000-8000-000000000002", name: "Bia" };
    let answerRead: () => void = () => undefined;
    mockedStore.getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    jest.spyOn(api, "GET").mockReturnValue(
      new Promise((resolve) => {
        answerRead = () => resolve({ data: user, error: undefined, response: responseOf(200) });
      }),
    );
    const answer = { data: changed, error: undefined, response: responseOf(200) };
    jest.spyOn(api, "POST").mockResolvedValue(answer);
    jest.spyOn(api, "PATCH").mockResolvedValue(answer);
    const queryClient = createTestQueryClient();
    const { result } = await renderHook(() => ({ session: useSession(), change: useChange() }), {
      wrapper: createWrapper(queryClient),
    });
    await waitFor(() => expect(api.GET).toHaveBeenCalled());

    await act(async () => {
      await result.current.change();
    });
    await act(async () => answerRead());

    await waitFor(() => expect(result.current.session.data).toEqual(changed));
    expect(queryClient.getQueryData(["session"])).toEqual(changed);
  });
});

describe("useSession", () => {
  afterEach(() => jest.restoreAllMocks());

  it("has no session when no cookie is stored, without calling the API", async () => {
    mockedStore.getItemAsync.mockResolvedValue(null);
    const getSpy = jest.spyOn(api, "GET");

    const { result } = await renderHook(() => useSession(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
    expect(getSpy).not.toHaveBeenCalled();
  });

  it("returns the signed-in user when the stored cookie is valid", async () => {
    mockedStore.getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    const { result } = await renderHook(() => useSession(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.data).toEqual(user));
  });

  it("has no session when the stored cookie has expired", async () => {
    mockedStore.getItemAsync.mockResolvedValue("__Host-soldi_session=old");
    jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: undefined, error: { detail: "Unauthorized" }, response: responseOf(401) });

    const { result } = await renderHook(() => useSession(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toBeNull();
  });

  it("fails when the server errors while checking the session", async () => {
    mockedStore.getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    jest.spyOn(api, "GET").mockResolvedValue({ data: undefined, error: { detail: "Boom" }, response: responseOf(500) });

    const { result } = await renderHook(() => useSession(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBeInstanceOf(ApiError);
  });
});

describe("useFeature and useAdmin", () => {
  afterEach(() => jest.restoreAllMocks());

  const readAccess = async (session: Partial<Schemas["User"]>) => {
    mockedStore.getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    const get = jest
      .spyOn(api, "GET")
      .mockResolvedValue({ data: session, error: undefined, response: responseOf(200) });
    const { result } = await renderHook(
      () => ({
        session: useSession(),
        failed: useSession().isError,
        cards: useFeature("cards"),
        admin: useAdmin(),
      }),
      { wrapper: createWrapper() },
    );
    return { get, result };
  };

  it("follow the account once the session is read", async () => {
    const { result } = await readAccess({ ...user, admin: true, features: ["cards"] });

    await waitFor(() => expect(result.current).toMatchObject({ cards: true, admin: true }));
  });

  it("are off while the session loads", async () => {
    mockedStore.getItemAsync.mockReturnValue(new Promise(() => undefined));
    const { result } = await renderHook(() => ({ cards: useFeature("cards"), admin: useAdmin() }), {
      wrapper: createWrapper(),
    });

    expect(result.current).toEqual({ cards: false, admin: false });
  });

  it.each([
    ["for an account without them", user],
    ["when an older API leaves the fields out", { ...user, admin: undefined, features: undefined }],
  ])("are off %s", async (_case, session) => {
    const { result } = await readAccess(session);

    await waitFor(() => expect(result.current.session.isSuccess).toBe(true));
    expect(result.current).toMatchObject({ cards: false, admin: false });
  });

  it("keep the last known answer after a failed refetch, and follow the next good one", async () => {
    const { get, result } = await readAccess({ ...user, features: ["cards"] });
    await waitFor(() => expect(result.current.cards).toBe(true));

    get.mockRejectedValueOnce(new TypeError("Network request failed"));
    await act(async () => void (await result.current.session.refetch()));
    await waitFor(() => expect(result.current.failed).toBe(true));
    expect(result.current.cards).toBe(true);

    get.mockResolvedValueOnce({ data: undefined, error: undefined, response: responseOf(401) });
    await act(async () => void (await result.current.session.refetch()));
    await waitFor(() => expect(result.current.session.data).toBeNull());
    expect(result.current.cards).toBe(false);
  });
});

describe("a session the server ended", () => {
  afterEach(() => jest.restoreAllMocks());

  beforeEach(() => leaveWhenSessionEnds(createTestQueryClient()));

  it("cancels the bill reminders, whichever request reads the 401", async () => {
    mockedStore.getItemAsync.mockResolvedValue("soldi_session=old");
    jest.spyOn(globalThis, "fetch").mockResolvedValue(responseOf(401));

    await api.GET("/api/bills");

    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalledTimes(1);
  });

  it("keeps the reminders when a late 401 answers an older session", async () => {
    let storedCookie = "soldi_session=old";
    mockedStore.getItemAsync.mockImplementation(async () => storedCookie);
    jest.spyOn(globalThis, "fetch").mockImplementation(async () => {
      storedCookie = "soldi_session=fresh";
      return responseOf(401);
    });

    await api.GET("/api/bills");

    expect(Notifications.cancelAllScheduledNotificationsAsync).not.toHaveBeenCalled();
  });
});

describe("homeFor", () => {
  it("sends a new account to onboarding, then the tour once, then Mês", () => {
    expect(homeFor({ ...user, onboarded: false, tour_seen: false })).toBe("/onboarding");
    expect(homeFor({ ...user, tour_seen: false })).toBe("/tour");
    expect(homeFor(user)).toBe("/(tabs)/month");
  });
});

describe("useCompleteOnboarding", () => {
  afterEach(() => jest.restoreAllMocks());

  const onboarding: Schemas["Onboarding"] = { opening_balance: "1842.10", opening_date: "2026-12-04", bills: [] };

  it("keeps the onboarded user as the session", async () => {
    const queryClient = createTestQueryClient();
    const onboarded = { ...user, tour_seen: false };
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: onboarded, error: undefined, response: responseOf(200) });

    const { result } = await renderHook(() => useCompleteOnboarding(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync(onboarding);
    });

    expect(postSpy).toHaveBeenCalledWith("/api/onboarding", { body: onboarding });
    expect(queryClient.getQueryData(["session"])).toEqual(onboarded);
  });

  it("rereads the session when onboarding was already done on another device", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], { ...user, onboarded: false });
    mockedStore.getItemAsync.mockResolvedValue("__Host-soldi_session=abc");
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { detail: "Onboarding is already done.", type: "urn:soldi:error:already-onboarded" },
      response: responseOf(409),
    });
    jest.spyOn(api, "GET").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });
    await renderHook(() => useSession(), { wrapper: createWrapper(queryClient) });

    const { result } = await renderHook(() => useCompleteOnboarding(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync(onboarding).catch(() => undefined);
    });

    await waitFor(() => expect(queryClient.getQueryData(["session"])).toEqual(user));
  });

  it("keeps the session as it was on any other failure", async () => {
    const queryClient = createTestQueryClient();
    const newAccount = { ...user, onboarded: false };
    queryClient.setQueryData(["session"], newAccount);
    const getSpy = jest.spyOn(api, "GET");
    jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: undefined, error: { detail: "Boom" }, response: responseOf(500) });

    const { result } = await renderHook(() => useCompleteOnboarding(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync(onboarding).catch(() => undefined);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(getSpy).not.toHaveBeenCalled();
    expect(queryClient.getQueryData(["session"])).toEqual(newAccount);
  });
});

describe("useSignIn", () => {
  afterEach(() => jest.restoreAllMocks());

  it("stores the signed-in user as the session", async () => {
    const queryClient = createTestQueryClient();
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    const { result } = await renderHook(() => useSignIn(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync({ email: "ana@example.com", password: "secret" });
    });

    expect(postSpy).toHaveBeenCalledWith("/api/auth/sign-in", {
      body: { email: "ana@example.com", password: "secret" },
    });
    expect(queryClient.getQueryData(["session"])).toEqual(user);
    expect(router.replace).toHaveBeenCalledWith("/(tabs)/month");
  });

  it("unlocks the app before opening the tabs, so a password sign-in skips the biometric gate", async () => {
    useLockStore.getState().lock();
    let lockedWhenRouted: boolean | undefined;
    jest.mocked(router.replace).mockImplementation(() => {
      lockedWhenRouted = useLockStore.getState().locked;
    });
    jest.spyOn(api, "POST").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    const { result } = await renderHook(() => useSignIn(), { wrapper: createWrapper() });
    await act(async () => {
      await result.current.mutateAsync({ email: "ana@example.com", password: "secret" });
    });

    expect(lockedWhenRouted).toBe(false);
  });
  it("drops the previous account's cached data and picked month before keeping the new session", async () => {
    jest.useFakeTimers({ now: new Date("2026-12-04T12:00:00-03:00"), advanceTimers: true });
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], { ...user, name: "Bia" });
    queryClient.setQueryData(["month", "2026-11"], { balance_today: "1234.56" });
    useSelectedMonth.getState().setMonth("2020-01");
    jest.spyOn(api, "POST").mockResolvedValue({ data: user, error: undefined, response: responseOf(200) });

    const { result } = await renderHook(() => useSignIn(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync({ email: "ana@example.com", password: "secret" });
    });
    jest.useRealTimers();

    expect(queryClient.getQueryData(["month", "2026-11"])).toBeUndefined();
    expect(queryClient.getQueryData(["session"])).toEqual(user);
    expect(useSelectedMonth.getState().month).toBe("2026-12");
  });
});

describe("useSignUp", () => {
  afterEach(() => jest.restoreAllMocks());

  it("creates the account, keeps it as the unlocked session and opens the month screen", async () => {
    useLockStore.getState().lock();
    const queryClient = createTestQueryClient();
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: user, error: undefined, response: responseOf(201) });

    const { result } = await renderHook(() => useSignUp(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync({ name: "Ana", email: "ana@example.com", password: "secret12" });
    });

    expect(postSpy).toHaveBeenCalledWith("/api/auth/sign-up", {
      body: { name: "Ana", email: "ana@example.com", password: "secret12" },
    });
    expect(queryClient.getQueryData(["session"])).toEqual(user);
    expect(useLockStore.getState().locked).toBe(false);
    expect(router.replace).toHaveBeenCalledWith("/(tabs)/month");
  });

  it("opens onboarding for a brand-new account", async () => {
    const newAccount = { ...user, onboarded: false, tour_seen: false };
    jest.spyOn(api, "POST").mockResolvedValue({ data: newAccount, error: undefined, response: responseOf(201) });

    const { result } = await renderHook(() => useSignUp(), { wrapper: createWrapper() });
    await act(async () => {
      await result.current.mutateAsync({ name: "Ana", email: "ana@example.com", password: "secret12" });
    });

    expect(router.replace).toHaveBeenCalledWith("/onboarding");
  });
});

describe("useMarkTourSeen", () => {
  afterEach(() => jest.restoreAllMocks());

  it("records the tour as seen, so a relaunch goes straight to Mês", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], { ...user, tour_seen: false });
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });

    const { result } = await renderHook(() => useMarkTourSeen(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(postSpy).toHaveBeenCalledWith("/api/me/tour-seen");
    expect(queryClient.getQueryData(["session"])).toEqual(user);
  });
});

describe("useRequestPasswordReset", () => {
  afterEach(() => jest.restoreAllMocks());

  it("asks for the link and succeeds on the 202", async () => {
    const postSpy = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: undefined, error: undefined, response: responseOf(202) });

    const { result } = await renderHook(() => useRequestPasswordReset(), { wrapper: createWrapper() });
    await act(async () => {
      await result.current.mutateAsync("ana@example.com");
    });

    expect(postSpy).toHaveBeenCalledWith("/api/auth/password-reset", { body: { email: "ana@example.com" } });
  });

  it("fails with the problem when the server throttles", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { type: "urn:soldi:error:rate-limited" },
      response: responseOf(429),
    });

    const { result } = await renderHook(() => useRequestPasswordReset(), { wrapper: createWrapper() });
    await act(async () => {
      await expect(result.current.mutateAsync("ana@example.com")).rejects.toBeInstanceOf(ApiError);
    });
  });
});

describe("useSignOut", () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it("puts the month back on the current São Paulo month for the next account", async () => {
    jest.useFakeTimers({ now: new Date("2026-12-04T12:00:00-03:00"), advanceTimers: true });
    useSelectedMonth.getState().setMonth("2020-01");
    jest.spyOn(api, "POST").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });

    const { result } = await renderHook(() => useSignOut(), { wrapper: createWrapper(createTestQueryClient()) });
    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(useSelectedMonth.getState().month).toBe("2026-12");
  });

  it("cancels every scheduled bill reminder", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });

    const { result } = await renderHook(() => useSignOut(), { wrapper: createWrapper(createTestQueryClient()) });
    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });

  it("clears the stored cookie and every cached query, then returns to sign-in", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], user);
    queryClient.setQueryData(["month", "2026-11"], { balance_today: "1234.56" });
    jest.spyOn(api, "POST").mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });

    const { result } = await renderHook(() => useSignOut(), { wrapper: createWrapper(queryClient) });
    await act(async () => {
      await result.current.mutateAsync();
    });

    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(queryClient.getQueryData(["session"])).toBeUndefined();
    expect(queryClient.getQueryData(["month", "2026-11"])).toBeUndefined();
    expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in");
  });

  it("still signs out locally when the server cannot be reached", async () => {
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], user);
    jest.spyOn(api, "POST").mockRejectedValue(new TypeError("Network request failed"));

    const { result } = await renderHook(() => useSignOut(), { wrapper: createWrapper(queryClient) });
    await act(async () => result.current.mutate());

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in"));
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(queryClient.getQueryData(["session"])).toBeUndefined();
  });
});

describe("useUpdateName", () => {
  afterEach(() => jest.restoreAllMocks());

  it("saves the name and puts the answer in the session cache", async () => {
    const renamed = { ...user, name: "Ana Paula" };
    const patch = jest
      .spyOn(api, "PATCH")
      .mockResolvedValue({ data: renamed, error: undefined, response: responseOf(200) });
    const queryClient = createTestQueryClient();
    const { result } = await renderHook(() => useUpdateName(), { wrapper: createWrapper(queryClient) });

    await act(() => result.current.mutateAsync("Ana Paula"));

    expect(patch).toHaveBeenCalledWith("/api/me", { body: { name: "Ana Paula" } });
    expect(queryClient.getQueryData(["session"])).toEqual(renamed);
  });
});

describe("useChangePassword", () => {
  afterEach(() => jest.restoreAllMocks());

  it("sends the current and the new password", async () => {
    const post = jest
      .spyOn(api, "POST")
      .mockResolvedValue({ data: undefined, error: undefined, response: responseOf(204) });
    const { result } = await renderHook(() => useChangePassword(), { wrapper: createWrapper() });

    await act(() => result.current.mutateAsync({ current_password: "old-secret", new_password: "new-secret" }));

    expect(post).toHaveBeenCalledWith("/api/me/password", {
      body: { current_password: "old-secret", new_password: "new-secret" },
    });
  });

  it("fails with the problem when the current password is wrong", async () => {
    jest.spyOn(api, "POST").mockResolvedValue({
      data: undefined,
      error: { type: "urn:soldi:error:wrong-password", detail: "The current password is wrong." },
      response: responseOf(422),
    });
    const { result } = await renderHook(() => useChangePassword(), { wrapper: createWrapper() });

    await expect(
      result.current.mutateAsync({ current_password: "x", new_password: "new-secret" }),
    ).rejects.toBeInstanceOf(ApiError);
  });
});

describe("useDeleteAccount", () => {
  afterEach(() => jest.restoreAllMocks());

  const deleteAnswers = (status: number, type?: string) =>
    jest.spyOn(api, "DELETE").mockResolvedValue({
      data: undefined,
      error: status === 204 ? undefined : { type, detail: "The server's own words" },
      response: responseOf(status),
    });

  beforeEach(() => useToastStore.setState({ toast: null }));

  it("forgets both cookies and the cache, drops the stack and lands on sign-in saying Conta excluída after a 204", async () => {
    const remove = deleteAnswers(204);
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], user);
    const { result } = await renderHook(() => useDeleteAccount(), { wrapper: createWrapper(queryClient) });

    await act(() => result.current.mutateAsync("my-password"));

    expect(remove).toHaveBeenCalledWith("/api/me", { body: { password: "my-password" } });
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-device-cookie");
    expect(queryClient.getQueryData(["session"])).toBeUndefined();
    expect(router.dismissAll).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in");
    expect(useToastStore.getState().toast?.message).toBe("Conta excluída");
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
  });

  it("signs out without reporting the account deleted when the session is already gone (401)", async () => {
    deleteAnswers(401);
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(["session"], user);
    const { result } = await renderHook(() => useDeleteAccount(), { wrapper: createWrapper(queryClient) });

    await act(() => result.current.mutateAsync("my-password"));

    expect(mockedStore.deleteItemAsync).toHaveBeenCalledWith("soldi-session-cookie");
    expect(mockedStore.deleteItemAsync).not.toHaveBeenCalledWith("soldi-device-cookie");
    expect(queryClient.getQueryData(["session"])).toBeUndefined();
    expect(router.replace).toHaveBeenCalledWith("/(auth)/sign-in");
    expect(useToastStore.getState().toast).toEqual({
      message: "Sua sessão expirou. Entre de novo para excluir a conta.",
      tone: "error",
    });
  });

  it("keeps the account and the session when the password is wrong", async () => {
    deleteAnswers(422, "urn:soldi:error:wrong-password");
    const { result } = await renderHook(() => useDeleteAccount(), { wrapper: createWrapper() });

    await expect(result.current.mutateAsync("not-mine")).rejects.toBeInstanceOf(ApiError);

    expect(mockedStore.deleteItemAsync).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
