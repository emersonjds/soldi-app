import type { Schemas } from "@/shared/api/client";

export const CARD_NETWORKS: { value: Schemas["CardNetwork"]; label: string }[] = [
  { value: "mastercard", label: "Mastercard" },
  { value: "visa", label: "Visa" },
  { value: "elo", label: "Elo" },
  { value: "amex", label: "American Express" },
  { value: "hipercard", label: "Hipercard" },
];

export const networkLabel = (network?: Schemas["CardNetwork"] | null) =>
  CARD_NETWORKS.find(({ value }) => value === network)?.label;
