import { SafeAreaView as SafeAreaViewBase } from "react-native-safe-area-context";
import { withUniwind } from "uniwind";

/** Safe-area container that takes Uniwind `className`. */
export const SafeAreaView = withUniwind(SafeAreaViewBase);
