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
import { type ColorTokens, getTokens, View } from "tamagui";

const ICONS: Partial<Record<string, typeof Wallet>> = {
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

const CATEGORY_COLOR = /^cat-([1-9]|1\d|2[0-4])$/;

/** `cat-3` → the `cat3` token; an unknown color falls back to muted. */
const colorToken = (color: string): ColorTokens =>
  CATEGORY_COLOR.test(color) ? (color.replace("-", "") as ColorTokens) : "mutedForeground";

export const CategoryIcon = ({ icon, color, size = 28 }: { icon: string; color: string; size?: number }) => {
  const Icon = ICONS[icon];
  return (
    <View
      testID={Icon ? undefined : "category-dot"}
      aria-hidden
      w={size}
      h={size}
      rounded="full"
      bg={colorToken(color)}
      items="center"
      justify="center"
    >
      {Icon ? (
        <Icon testID="category-glyph" size={Math.round(size * 0.57)} color={getTokens().color.brandForeground.val} />
      ) : null}
    </View>
  );
};
