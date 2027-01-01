import { PortalHost } from "@rn-primitives/portal";
import type { PropsWithChildren } from "react";
import { type MeasureOnSuccessCallback, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

/** The jest preset's View never measures; a select opens only once its trigger has a position. */
export const measureSelectTrigger = () => {
  const hostView: { measure: (callback: MeasureOnSuccessCallback) => void } = View.prototype;
  return jest.spyOn(hostView, "measure").mockImplementation((callback) => callback(0, 0, 84, 32, 200, 120));
};

export const SelectHost = ({ children }: PropsWithChildren) => (
  <SafeAreaProvider
    initialMetrics={{
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 47, left: 0, right: 0, bottom: 34 },
    }}
  >
    {children}
    <PortalHost />
  </SafeAreaProvider>
);
