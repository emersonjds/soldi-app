import { plain } from "@/shared/lib/text";

export type Bank = {
  key: string;
  /** Accepted names, already plain: lowercase, no accents, words split by one space. */
  names: string[];
  initial?: string;
  face: string;
  /** Text and icons on the face. */
  ink: string;
  /** The initial's circle: the face's two colors swapped. */
  disc: string;
  discInk: string;
  /** The tint over the face, from none to its full strength. */
  depth: string;
};

const DARKER = "from-black/0 to-black/25";
const LIGHTER = "from-white/0 to-white/20";

const NEUTRAL: Bank = {
  key: "neutral",
  names: [],
  face: "bg-bank-neutral",
  ink: "text-bank-neutral-foreground",
  disc: "bg-bank-neutral-foreground",
  discInk: "text-bank-neutral",
  depth: DARKER,
};

const NAMED: Bank[] = [
  {
    key: "nubank",
    names: ["nubank", "nu"],
    initial: "N",
    face: "bg-bank-nubank",
    ink: "text-bank-nubank-foreground",
    disc: "bg-bank-nubank-foreground",
    discInk: "text-bank-nubank",
    depth: DARKER,
  },
  {
    key: "inter",
    names: ["inter", "banco inter"],
    initial: "I",
    face: "bg-bank-inter",
    ink: "text-bank-inter-foreground",
    disc: "bg-bank-inter-foreground",
    discInk: "text-bank-inter",
    depth: LIGHTER,
  },
  {
    key: "itau",
    names: ["itau", "itaucard"],
    initial: "I",
    face: "bg-bank-itau",
    ink: "text-bank-itau-foreground",
    disc: "bg-bank-itau-foreground",
    discInk: "text-bank-itau",
    depth: LIGHTER,
  },
  {
    key: "bradesco",
    names: ["bradesco", "bradescard"],
    initial: "B",
    face: "bg-bank-bradesco",
    ink: "text-bank-bradesco-foreground",
    disc: "bg-bank-bradesco-foreground",
    discInk: "text-bank-bradesco",
    depth: DARKER,
  },
  {
    key: "santander",
    names: ["santander"],
    initial: "S",
    face: "bg-bank-santander",
    ink: "text-bank-santander-foreground",
    disc: "bg-bank-santander-foreground",
    discInk: "text-bank-santander",
    depth: DARKER,
  },
  {
    key: "bb",
    names: ["banco do brasil", "bb", "ourocard"],
    initial: "B",
    face: "bg-bank-bb",
    ink: "text-bank-bb-foreground",
    disc: "bg-bank-bb-foreground",
    discInk: "text-bank-bb",
    depth: LIGHTER,
  },
  {
    key: "caixa",
    names: ["caixa"],
    initial: "C",
    face: "bg-bank-caixa",
    ink: "text-bank-caixa-foreground",
    disc: "bg-bank-caixa-foreground",
    discInk: "text-bank-caixa",
    depth: DARKER,
  },
  {
    key: "porto",
    names: ["porto", "porto seguro", "porto bank"],
    initial: "P",
    face: "bg-bank-porto",
    ink: "text-bank-porto-foreground",
    disc: "bg-bank-porto-foreground",
    discInk: "text-bank-porto",
    depth: DARKER,
  },
  {
    key: "c6",
    names: ["c6"],
    initial: "C",
    face: "bg-bank-c6",
    ink: "text-bank-c6-foreground",
    disc: "bg-bank-c6-foreground",
    discInk: "text-bank-c6",
    depth: LIGHTER,
  },
  {
    key: "btg",
    names: ["btg"],
    initial: "B",
    face: "bg-bank-btg",
    ink: "text-bank-btg-foreground",
    disc: "bg-bank-btg-foreground",
    discInk: "text-bank-btg",
    depth: LIGHTER,
  },
  {
    key: "xp",
    names: ["xp"],
    initial: "X",
    face: "bg-bank-xp",
    ink: "text-bank-xp-foreground",
    disc: "bg-bank-xp-foreground",
    discInk: "text-bank-xp",
    depth: LIGHTER,
  },
  {
    key: "picpay",
    names: ["picpay", "pic pay"],
    initial: "P",
    face: "bg-bank-picpay",
    ink: "text-bank-picpay-foreground",
    disc: "bg-bank-picpay-foreground",
    discInk: "text-bank-picpay",
    depth: LIGHTER,
  },
  {
    key: "mercado-pago",
    names: ["mercado pago", "mercadopago"],
    initial: "M",
    face: "bg-bank-mercado-pago",
    ink: "text-bank-mercado-pago-foreground",
    disc: "bg-bank-mercado-pago-foreground",
    discInk: "text-bank-mercado-pago",
    depth: LIGHTER,
  },
  {
    key: "neon",
    names: ["neon"],
    initial: "N",
    face: "bg-bank-neon",
    ink: "text-bank-neon-foreground",
    disc: "bg-bank-neon-foreground",
    discInk: "text-bank-neon",
    depth: LIGHTER,
  },
  {
    key: "will",
    names: ["will", "will bank"],
    initial: "W",
    face: "bg-bank-will",
    ink: "text-bank-will-foreground",
    disc: "bg-bank-will-foreground",
    discInk: "text-bank-will",
    depth: LIGHTER,
  },
  {
    key: "pagbank",
    names: ["pagbank", "pag bank", "pagseguro"],
    initial: "P",
    face: "bg-bank-pagbank",
    ink: "text-bank-pagbank-foreground",
    disc: "bg-bank-pagbank-foreground",
    discInk: "text-bank-pagbank",
    depth: DARKER,
  },
  {
    key: "sicredi",
    names: ["sicredi"],
    initial: "S",
    face: "bg-bank-sicredi",
    ink: "text-bank-sicredi-foreground",
    disc: "bg-bank-sicredi-foreground",
    discInk: "text-bank-sicredi",
    depth: DARKER,
  },
  {
    key: "sicoob",
    names: ["sicoob"],
    initial: "S",
    face: "bg-bank-sicoob",
    ink: "text-bank-sicoob-foreground",
    disc: "bg-bank-sicoob-foreground",
    discInk: "text-bank-sicoob",
    depth: DARKER,
  },
  {
    key: "pan",
    names: ["pan", "banco pan"],
    initial: "P",
    face: "bg-bank-pan",
    ink: "text-bank-pan-foreground",
    disc: "bg-bank-pan-foreground",
    discInk: "text-bank-pan",
    depth: DARKER,
  },
  {
    key: "digio",
    names: ["digio"],
    initial: "D",
    face: "bg-bank-digio",
    ink: "text-bank-digio-foreground",
    disc: "bg-bank-digio-foreground",
    discInk: "text-bank-digio",
    depth: DARKER,
  },
];

/** SOL-311 §2. The colors are the `--bank-*` tokens of global.css, copied from the web's. */
export const BANKS = [...NAMED, NEUTRAL];

/** The bank a card's stored name mentions first, by whole words, or the neutral one. */
export const bankOf = (name: string): Bank => {
  const words = ` ${plain(name)
    .split(/[^\p{L}\p{N}]+/u)
    .join(" ")} `;
  const positionOf = ({ names }: Bank) =>
    Math.min(...names.map((accepted) => words.indexOf(` ${accepted} `)).filter((position) => position >= 0));
  const [first] = NAMED.map((bank) => ({ bank, position: positionOf(bank) }))
    .filter(({ position }) => Number.isFinite(position))
    .sort((one, other) => one.position - other.position);
  return first?.bank ?? NEUTRAL;
};
