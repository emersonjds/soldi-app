import { Redirect } from "expo-router";

// ponytail: the tab bar shows TabAddButton in its place; only a deep link lands here.
export default function AddTab() {
  return <Redirect href="/add-transaction" />;
}
