import {
  Baby,
  Bike,
  BookOpen,
  Brain,
  Briefcase,
  Building2,
  Bus,
  Calculator,
  Car,
  CarTaxiFront,
  CircleDashed,
  Coffee,
  CreditCard,
  Droplets,
  Dumbbell,
  FileText,
  Film,
  Flame,
  Fuel,
  Gamepad2,
  Gift,
  GraduationCap,
  Hammer,
  HandCoins,
  HeartPulse,
  House,
  KeyRound,
  Landmark,
  Languages,
  Laptop,
  type LucideIcon,
  Music,
  PawPrint,
  Pencil,
  PiggyBank,
  Pill,
  Plane,
  Receipt,
  Repeat,
  School,
  Scissors,
  Shield,
  ShieldPlus,
  Shirt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sofa,
  Sparkles,
  Stethoscope,
  Tv,
  Undo2,
  Users,
  Utensils,
  UtensilsCrossed,
  Wallet,
  Wifi,
  Zap,
} from "lucide-react-native";
import { View } from "react-native";

import { cn } from "@/shared/lib/utils";

import { Icon } from "./icon";

const ICONS: Partial<Record<string, LucideIcon>> = {
  baby: Baby,
  bike: Bike,
  "book-open": BookOpen,
  brain: Brain,
  briefcase: Briefcase,
  "building-2": Building2,
  bus: Bus,
  calculator: Calculator,
  "car-taxi-front": CarTaxiFront,
  car: Car,
  "circle-dashed": CircleDashed,
  coffee: Coffee,
  "credit-card": CreditCard,
  droplets: Droplets,
  dumbbell: Dumbbell,
  "file-text": FileText,
  film: Film,
  flame: Flame,
  fuel: Fuel,
  "gamepad-2": Gamepad2,
  gift: Gift,
  "graduation-cap": GraduationCap,
  hammer: Hammer,
  "hand-coins": HandCoins,
  "heart-pulse": HeartPulse,
  home: House,
  "key-round": KeyRound,
  landmark: Landmark,
  languages: Languages,
  laptop: Laptop,
  music: Music,
  "paw-print": PawPrint,
  pencil: Pencil,
  "piggy-bank": PiggyBank,
  pill: Pill,
  plane: Plane,
  receipt: Receipt,
  repeat: Repeat,
  school: School,
  scissors: Scissors,
  "shield-plus": ShieldPlus,
  shield: Shield,
  shirt: Shirt,
  "shopping-bag": ShoppingBag,
  "shopping-cart": ShoppingCart,
  smartphone: Smartphone,
  sofa: Sofa,
  sparkles: Sparkles,
  stethoscope: Stethoscope,
  tv: Tv,
  "undo-2": Undo2,
  users: Users,
  "utensils-crossed": UtensilsCrossed,
  utensils: Utensils,
  wallet: Wallet,
  wifi: Wifi,
  zap: Zap,
};

/** Literal class per API color (`cat-1`…`cat-24`) so Tailwind generates them; an unknown color falls back to muted. */
const CATEGORY_BG: Partial<Record<string, string>> = {
  "cat-1": "bg-cat-1",
  "cat-2": "bg-cat-2",
  "cat-3": "bg-cat-3",
  "cat-4": "bg-cat-4",
  "cat-5": "bg-cat-5",
  "cat-6": "bg-cat-6",
  "cat-7": "bg-cat-7",
  "cat-8": "bg-cat-8",
  "cat-9": "bg-cat-9",
  "cat-10": "bg-cat-10",
  "cat-11": "bg-cat-11",
  "cat-12": "bg-cat-12",
  "cat-13": "bg-cat-13",
  "cat-14": "bg-cat-14",
  "cat-15": "bg-cat-15",
  "cat-16": "bg-cat-16",
  "cat-17": "bg-cat-17",
  "cat-18": "bg-cat-18",
  "cat-19": "bg-cat-19",
  "cat-20": "bg-cat-20",
  "cat-21": "bg-cat-21",
  "cat-22": "bg-cat-22",
  "cat-23": "bg-cat-23",
  "cat-24": "bg-cat-24",
};

/** The icon names a category may take (soldi-api accepts any lucide name; this app draws these). */
export const CATEGORY_ICON_NAMES = Object.keys(ICONS);

export const CategoryIcon = ({ icon, color, size = 28 }: { icon: string; color: string; size?: number }) => {
  const glyph = ICONS[icon];
  const background = CATEGORY_BG[color];
  return (
    <View
      testID={glyph ? undefined : "category-dot"}
      aria-hidden
      style={{ width: size, height: size }}
      className={cn("items-center justify-center rounded-full", background ?? "bg-muted-foreground")}
    >
      {glyph ? (
        <Icon
          as={glyph}
          testID="category-glyph"
          size={Math.round(size * 0.57)}
          className={background ? "text-white" : "text-background"}
        />
      ) : null}
    </View>
  );
};
