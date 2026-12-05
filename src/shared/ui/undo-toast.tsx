import { CircleAlert, CircleCheck } from "lucide-react-native";
import { useEffect } from "react";
import { View } from "react-native";
import { create } from "zustand";

import { Alert } from "./alert";
import { Button } from "./button";
import { Text } from "./text";

export const TOAST_MS = 5_000;

/** `onExpire` is the deferred action (a delete fires only here); `onUndo` adds Desfazer. */
type Toast = { message: string; tone?: "error"; onUndo?: () => void; onExpire?: () => void };

/** `pendingIds`: rows a deferred delete hides from every list until the server answers. */
type ToastState = { toast: Toast | null; pendingIds: ReadonlySet<string>; show: (toast: Toast) => void };

export const useToastStore = create<ToastState>()((set, get) => ({
  toast: null,
  pendingIds: new Set(),
  show: (toast) => {
    get().toast?.onExpire?.();
    set({ toast });
  },
}));

/** Hides (`pending`) or shows again rows of every list that filters by `pendingIds`. */
export const setPending = (ids: string[], pending: boolean) =>
  useToastStore.setState(({ pendingIds }) => {
    const next = new Set(pendingIds);
    for (const id of ids) {
      if (pending) next.add(id);
      else next.delete(id);
    }
    return { pendingIds: next };
  });

/** Pinned above the tab bar on the root screen; it outlives the form sheet that asked for it. */
export const ToastHost = () => {
  const toast = useToastStore((state) => state.toast);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      useToastStore.setState({ toast: null });
      toast.onExpire?.();
    }, TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!toast) return null;
  const undo = () => {
    useToastStore.setState({ toast: null });
    toast.onUndo?.();
  };
  return (
    <View pointerEvents="box-none" className="absolute inset-x-4 bottom-24">
      <Alert
        testID={toast.tone === "error" ? "toast-error" : undefined}
        icon={toast.tone === "error" ? CircleAlert : CircleCheck}
        iconClassName={toast.tone === "error" ? "text-destructive" : "text-brand"}
        className="rounded-xl shadow-lg"
      >
        <View className="min-h-11 flex-row items-center gap-2 pl-6">
          <Text className="flex-1 text-body-md text-foreground">{toast.message}</Text>
          {toast.onUndo ? (
            <Button variant="ghost" className="h-11 px-3" onPress={undo}>
              <Text className="font-semibold text-brand">Desfazer</Text>
            </Button>
          ) : null}
        </View>
      </Alert>
    </View>
  );
};
