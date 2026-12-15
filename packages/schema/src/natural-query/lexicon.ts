import type { PlaceCategory } from "../types/place";
import type { DanangDistrictName, RawToken } from "./constants";

export interface PhraseSpec {
  phrase: string;
  tokens: string[];
  kind:
    | "category"
    | "district"
    | "priceMax"
    | "priceMin"
    | "nearMe"
    | "alwaysOpen"
    | "openLate"
    | "tag"
    | "landmark";
  category?: PlaceCategory;
  district?: DanangDistrictName;
  priceMax?: 1 | 2 | 3;
  priceMin?: 1 | 2 | 3;
  tags?: string[];
  landmark?: string;

  maskFromResidual: boolean;

  guard?: (tokens: RawToken[], startIdx: number) => boolean;
}

function spec(
  phrases: string[],
  rest: Omit<PhraseSpec, "phrase" | "tokens">,
): PhraseSpec[] {
  return phrases.map((phrase) => ({
    phrase,
    tokens: phrase.split(" ").filter(Boolean),
    ...rest,
  }));
}

const PHRASE_SPECS: PhraseSpec[] = [
  ...spec(
    [
      "quan ca phe",
      "quan cafe",
      "tiem ca phe",
      "ca phe",
      "caphe",
      "coffee shop",
      "coffeehouse",
      "coffee",
      "cafe",
      "cf",
      "quan nuoc",
    ],
    { kind: "category", category: "cafe", maskFromResidual: true },
  ),

  ...spec(["tra sua"], {
    kind: "tag",
    tags: ["Tráng miệng", "Cà phê & Trà"],
    maskFromResidual: false,
  }),
  ...spec(["nha hang", "quan an"], {
    kind: "category",
    category: "restaurant",
    maskFromResidual: true,
  }),
  ...spec(
    [
      "quan an vat",
      "an vat",
      "duong pho",
      "street food",
      "quan via he",
      "via he",
      "ban hang rong",
    ],
    {
      kind: "category",
      category: "street-food",
      maskFromResidual: true,
    },
  ),
  ...spec(["tiem banh", "banh ngot", "bakery"], {
    kind: "category",
    category: "bakery",
    maskFromResidual: true,
  }),
  ...spec(["trang mieng", "quan che", "tiem che", "tiem kem"], {
    kind: "category",
    category: "dessert",
    maskFromResidual: true,
  }),

  ...spec(["che thai", "che sau", "che buoi", "gelato", "bingsu"], {
    kind: "category",
    category: "dessert",
    maskFromResidual: false,
  }),
  ...spec(
    [
      "quan bar",
      "cocktail bar",
      "sports bar",
      "wine bar",
      "dive bar",
      "quan bia",
      "quan nhau",
      "craft beer",
      "bar",
      "pub",
      "cocktail",
    ],
    {
      kind: "category",
      category: "bar",
      maskFromResidual: true,
    },
  ),
  ...spec(["vui choi", "giai tri"], {
    kind: "category",
    category: "entertainment",
    maskFromResidual: true,
  }),

  ...spec(
    [
      "karaoke",
      "music box",
      "bida",
      "billiards",
      "bowling",
      "rap chieu phim",
      "cinema",
      "to tuong",
      "board game",
      "workshop",
    ],
    {
      kind: "category",
      category: "entertainment",
      maskFromResidual: false,
    },
  ),

  ...spec(["hai chau"], {
    kind: "district",
    district: "Hải Châu",
    maskFromResidual: true,
  }),
  ...spec(["hoa cuong"], {
    kind: "district",
    district: "Hòa Cường",
    maskFromResidual: true,
  }),
  ...spec(["thanh khe"], {
    kind: "district",
    district: "Thanh Khê",
    maskFromResidual: true,
  }),
  ...spec(["an khe"], {
    kind: "district",
    district: "An Khê",
    maskFromResidual: true,
  }),
  ...spec(["an hai"], {
    kind: "district",
    district: "An Hải",
    maskFromResidual: true,
  }),
  ...spec(["ban dao son tra", "son tra"], {
    kind: "district",
    district: "Sơn Trà",
    maskFromResidual: true,
  }),
  ...spec(["ngu hanh son", "non nuoc"], {
    kind: "district",
    district: "Ngũ Hành Sơn",
    maskFromResidual: true,
  }),
  ...spec(["hoa khanh"], {
    kind: "district",
    district: "Hòa Khánh",
    maskFromResidual: true,
  }),
  ...spec(["lien chieu"], {
    kind: "district",
    district: "Liên Chiểu",
    maskFromResidual: true,
  }),
  ...spec(["hai van"], {
    kind: "district",
    district: "Hải Vân",
    maskFromResidual: true,
  }),
  ...spec(["cam le"], {
    kind: "district",
    district: "Cẩm Lệ",
    maskFromResidual: true,
  }),
  ...spec(["hoa xuan"], {
    kind: "district",
    district: "Hòa Xuân",
    maskFromResidual: true,
  }),

  ...spec(
    [
      "duoi 50k",
      "duoi 40k",
      "duoi 30k",
      "gia re",
      "binh dan",
      "gia sinh vien",
      "sinh vien",
    ],
    {
      kind: "priceMax",
      priceMax: 1,
      maskFromResidual: true,
    },
  ),
  ...spec(
    [
      "duoi 100k",
      "duoi 150k",
      "duoi 200k",
      "tam trung",
      "vua tui tien",
      "trung binh",
    ],
    {
      kind: "priceMax",
      priceMax: 2,
      maskFromResidual: true,
    },
  ),
  ...spec(["cao cap", "sang trong", "fine dining"], {
    kind: "priceMin",
    priceMin: 2,
    maskFromResidual: true,
  }),

  ...spec(["gan toi", "gan day", "quanh day", "xung quanh"], {
    kind: "nearMe",
    maskFromResidual: true,
  }),

  ...spec(["24 7", "24h", "mo cua 24", "mo cua ca ngay"], {
    kind: "alwaysOpen",
    maskFromResidual: true,
  }),
  ...spec(
    ["mo ca dem", "an khuya", "an dem", "mo khuya", "qua dem", "xuyen dem"],
    {
      kind: "openLate",
      maskFromResidual: true,
    },
  ),

  ...spec(["gan cau rong", "quanh cau rong", "cau rong"], {
    kind: "landmark",
    landmark: "Cầu Rồng",
    maskFromResidual: true,
  }),
  ...spec(["gan cau song han", "quanh cau song han", "cau song han"], {
    kind: "landmark",
    landmark: "Cầu Sông Hàn",
    maskFromResidual: true,
  }),
  ...spec(["gan bien my khe", "bai bien my khe", "bien my khe", "my khe"], {
    kind: "landmark",
    landmark: "Bãi biển Mỹ Khê",
    maskFromResidual: true,
  }),
  ...spec(["gan cho han", "cho han"], {
    kind: "landmark",
    landmark: "Chợ Hàn",
    maskFromResidual: true,
  }),
  ...spec(["gan cho con", "cho con"], {
    kind: "landmark",
    landmark: "Chợ Cồn",
    maskFromResidual: true,
  }),
  ...spec(
    ["gan san bay da nang", "gan san bay", "san bay da nang", "san bay"],
    {
      kind: "landmark",
      landmark: "Sân bay Đà Nẵng",
      maskFromResidual: true,
    },
  ),
  ...spec(["gan me nhu", "tuong dai me nhu", "me nhu"], {
    kind: "landmark",
    landmark: "Tượng đài Mẹ Nhu",
    maskFromResidual: true,
  }),

  ...spec(["o cam", "o dien", "cam dien", "sac laptop", "nhieu o cam"], {
    kind: "tag",
    tags: ["Ổ cắm"],
    maskFromResidual: false,
  }),
  ...spec(["may lanh", "dieu hoa", "phong lanh"], {
    kind: "tag",
    tags: ["Máy lạnh"],
    maskFromResidual: false,
  }),
  ...spec(
    [
      "cho dau oto",
      "do oto",
      "dau oto",
      "dau xe oto",
      "bai do xe oto",
      "bai do xe",
    ],
    {
      kind: "tag",
      tags: ["Chỗ đậu ô tô"],
      maskFromResidual: false,
    },
  ),
  ...spec(["hen ho", "date", "lang man"], {
    kind: "tag",
    tags: ["Hẹn hò"],
    maskFromResidual: false,
  }),
  ...spec(["thu cung", "pet", "cho meo", "pet friendly"], {
    kind: "tag",
    tags: ["Thú cưng"],
    maskFromResidual: false,
  }),
  ...spec(
    [
      "lam viec nhom",
      "lam viec",
      "hoc bai",
      "hoc tap",
      "study",
      "laptop",
      "yen tinh",
      "khong gian yen tinh",
    ],
    {
      kind: "tag",
      tags: ["Làm việc", "Yên tĩnh"],
      maskFromResidual: false,
    },
  ),
  ...spec(["mang internet", "mang wifi", "wifi", "internet"], {
    kind: "tag",
    tags: ["Wifi"],
    maskFromResidual: false,
  }),
  ...spec(["ngoai troi", "san vuon", "view dep", "view bien", "thoang mat"], {
    kind: "tag",
    tags: ["Ngoài trời"],
    maskFromResidual: false,
  }),
  ...spec(["mang di", "take away", "takeaway", "mua ve", "mang ve"], {
    kind: "tag",
    tags: ["Mang đi"],
    maskFromResidual: false,
  }),
  ...spec(["an chay", "vegan", "vegetarian"], {
    kind: "tag",
    tags: ["Chay"],
    maskFromResidual: false,
  }),
  ...spec(["chay"], {
    kind: "tag",
    tags: ["Chay"],
    maskFromResidual: false,

    guard: (tokens, startIdx) =>
      tokens[startIdx]!.original.toLowerCase() === "chay",
  }),
  ...spec(["nhau nhet", "nhau", "bia"], {
    kind: "tag",
    tags: ["Nhậu nhẹt"],
    maskFromResidual: false,
  }),
  ...spec(["tro choi", "game"], {
    kind: "tag",
    tags: ["Giải trí"],
    maskFromResidual: false,
  }),
  ...spec(["hai san tuoi", "hai san", "tom hum", "cua ghe", "seafood"], {
    kind: "tag",
    tags: ["Hải sản"],
    maskFromResidual: false,
  }),
  ...spec(["tom"], {
    kind: "tag",
    tags: ["Hải sản"],
    maskFromResidual: false,

    guard: (tokens, startIdx) => {
      const orig = tokens[startIdx]!.original.toLowerCase();
      if (orig !== "tôm" && orig !== "tom") return false;
      const prevFolded =
        startIdx > 0 ? tokens[startIdx - 1]?.folded : undefined;
      return prevFolded !== "mam";
    },
  }),
  ...spec(["oc"], {
    kind: "tag",
    tags: ["Hải sản"],
    maskFromResidual: false,
    guard: (tokens, startIdx) => {
      const orig = tokens[startIdx]!.original.toLowerCase();
      return orig === "ốc" || orig === "oc";
    },
  }),
  ...spec(["pizza"], { kind: "tag", tags: ["Pizza"], maskFromResidual: false }),
  ...spec(["bit tet", "steak", "bo ne"], {
    kind: "tag",
    tags: ["Bít tết"],
    maskFromResidual: false,
  }),
  ...spec(["hamburger", "burger"], {
    kind: "tag",
    tags: ["Burger"],
    maskFromResidual: false,
  }),
  ...spec(["ga ran", "fried chicken", "kfc"], {
    kind: "tag",
    tags: ["Gà rán"],
    maskFromResidual: false,
  }),
  ...spec(["mon nhat", "nhat ban", "sashimi", "sushi"], {
    kind: "tag",
    tags: ["Món Nhật"],
    maskFromResidual: false,
  }),
  ...spec(["mon han", "han quoc", "kim chi", "tokbokki"], {
    kind: "tag",
    tags: ["Món Hàn"],
    maskFromResidual: false,
  }),
  ...spec(["dac san", "mon dia phuong"], {
    kind: "tag",
    tags: ["Đặc sản địa phương"],
    maskFromResidual: false,
  }),
  ...spec(["mon viet", "viet nam", "com viet"], {
    kind: "tag",
    tags: ["Món Việt"],
    maskFromResidual: false,
  }),
  ...spec(["mon a", "mon thai"], {
    kind: "tag",
    tags: ["Món Á"],
    maskFromResidual: false,
  }),

  ...spec(["outdoor seating", "outside seating", "patio"], {
    kind: "tag",
    tags: ["Outdoor Seating"],
    maskFromResidual: false,
  }),
  ...spec(["takeout", "take out", "to go"], {
    kind: "tag",
    tags: ["Takeout"],
    maskFromResidual: false,
  }),
  ...spec(["good for groups", "group friendly"], {
    kind: "tag",
    tags: ["Good for Groups"],
    maskFromResidual: false,
  }),
  ...spec(["happy hour"], {
    kind: "tag",
    tags: ["Happy Hour"],
    maskFromResidual: false,
  }),
  ...spec(["reservations", "reservation", "book a table"], {
    kind: "tag",
    tags: ["Reservations"],
    maskFromResidual: false,
  }),
  ...spec(["table service", "waiter service"], {
    kind: "tag",
    tags: ["Waiter Service"],
    maskFromResidual: false,
  }),
  ...spec(["veggie"], {
    kind: "tag",
    tags: ["Vegetarian"],
    maskFromResidual: false,
  }),
  ...spec(["gluten free"], {
    kind: "tag",
    tags: ["Gluten-Free"],
    maskFromResidual: false,
  }),
  ...spec(["fish and chips"], {
    kind: "tag",
    tags: ["Seafood", "Hải sản"],
    maskFromResidual: false,
  }),
  ...spec(["steakhouse"], {
    kind: "tag",
    tags: ["Steakhouses", "Bít tết"],
    maskFromResidual: false,
  }),
  ...spec(["burgers"], {
    kind: "tag",
    tags: ["Burgers", "Burger"],
    maskFromResidual: false,
  }),
  ...spec(["barbecue", "bbq", "ribs"], {
    kind: "tag",
    tags: ["Barbeque"],
    maskFromResidual: false,
  }),
  ...spec(["chicken wings", "wings"], {
    kind: "tag",
    tags: ["Chicken Wings"],
    maskFromResidual: false,
  }),
  ...spec(["sandwiches", "sandwich"], {
    kind: "tag",
    tags: ["Sandwiches"],
    maskFromResidual: false,
  }),
  ...spec(["salad"], { kind: "tag", tags: ["Salad"], maskFromResidual: false }),
  ...spec(["delis", "deli"], {
    kind: "tag",
    tags: ["Delis"],
    maskFromResidual: false,
  }),
  ...spec(["ramen"], { kind: "tag", tags: ["Ramen"], maskFromResidual: false }),
  ...spec(["noodles", "noodle"], {
    kind: "tag",
    tags: ["Noodles"],
    maskFromResidual: false,
  }),
  ...spec(["bubble tea", "boba"], {
    kind: "tag",
    tags: ["Bubble Tea"],
    maskFromResidual: false,
  }),
  ...spec(["cheesesteak", "cheese steak"], {
    kind: "tag",
    tags: ["Cheesesteaks"],
    maskFromResidual: false,
  }),
  ...spec(["food truck"], {
    kind: "tag",
    tags: ["Food Trucks"],
    maskFromResidual: false,
  }),
  ...spec(["japanese"], {
    kind: "tag",
    tags: ["Japanese", "Món Nhật"],
    maskFromResidual: false,
  }),
  ...spec(["korean", "kimchi"], {
    kind: "tag",
    tags: ["Korean", "Món Hàn"],
    maskFromResidual: false,
  }),
  ...spec(["vietnamese", "pho"], {
    kind: "tag",
    tags: ["Vietnamese", "Món Việt"],
    maskFromResidual: false,
  }),
  ...spec(["thai"], {
    kind: "tag",
    tags: ["Thai", "Món Á"],
    maskFromResidual: false,
  }),
  ...spec(["indian", "curry"], {
    kind: "tag",
    tags: ["Indian"],
    maskFromResidual: false,
  }),
  ...spec(["chinese"], {
    kind: "tag",
    tags: ["Chinese"],
    maskFromResidual: false,
  }),
  ...spec(["italian"], {
    kind: "tag",
    tags: ["Italian"],
    maskFromResidual: false,
  }),
  ...spec(["mexican", "taco", "tacos", "burrito"], {
    kind: "tag",
    tags: ["Mexican"],
    maskFromResidual: false,
  }),
  ...spec(["breakfast", "brunch"], {
    kind: "tag",
    tags: ["Breakfast & Brunch"],
    maskFromResidual: false,
  }),
  ...spec(["diners", "diner"], {
    kind: "tag",
    tags: ["Diners"],
    maskFromResidual: false,
  }),
  ...spec(["soup"], { kind: "tag", tags: ["Soup"], maskFromResidual: false }),
  ...spec(["bagels", "bagel"], {
    kind: "tag",
    tags: ["Bagels"],
    maskFromResidual: false,
  }),
  ...spec(["hot dogs", "hot dog"], {
    kind: "tag",
    tags: ["Hot Dogs"],
    maskFromResidual: false,
  }),
  ...spec(["fast food"], {
    kind: "tag",
    tags: ["Fast Food"],
    maskFromResidual: false,
  }),
  ...spec(["desserts", "dessert", "sweets"], {
    kind: "tag",
    tags: ["Desserts"],
    maskFromResidual: false,
  }),
  ...spec(["donuts", "donut", "doughnut"], {
    kind: "tag",
    tags: ["Donuts"],
    maskFromResidual: false,
  }),
  ...spec(["ice cream", "frozen yogurt"], {
    kind: "tag",
    tags: ["Ice Cream & Frozen Yogurt"],
    maskFromResidual: false,
  }),
  ...spec(["smoothie", "juice bar"], {
    kind: "tag",
    tags: ["Juice Bars & Smoothies"],
    maskFromResidual: false,
  }),
  ...spec(["cocktails"], {
    kind: "tag",
    tags: ["Cocktail Bars"],
    maskFromResidual: false,
  }),
  ...spec(["pubs"], { kind: "tag", tags: ["Pubs"], maskFromResidual: false }),
  ...spec(["breweries", "brewery"], {
    kind: "tag",
    tags: ["Breweries"],
    maskFromResidual: false,
  }),
  ...spec(["wine bars"], {
    kind: "tag",
    tags: ["Wine Bars"],
    maskFromResidual: false,
  }),
].sort(
  (a, b) =>
    b.tokens.length - a.tokens.length || b.phrase.length - a.phrase.length,
);

const NEGATION_TRIGGERS: readonly string[][] = [
  ["khong", "an"],
  ["khong", "uong"],
  ["khong", "di"],
  ["khong", "muon"],
  ["khong", "chon"],
  ["khong", "thich"],
  ["ngoai", "tru"],
  ["loai", "tru"],
  ["loai", "bo"],
  ["bo", "qua"],
  ["khong"],
  ["tranh"],
];

const ACCENTED_SINGLE_NEGATIONS = new Set(["né", "trừ"]);

export const FILLER_CONNECTORS = new Set([
  "o",
  "tai",
  "quan",
  "khu",
  "vuc",
  "va",
  "hoac",
  "voi",
  "muc",
  "gia",
  "tam",
  "duoi",
]);

export function matchPhraseAt(
  tokens: RawToken[],
  startIdx: number,
): PhraseSpec | null {
  for (const entry of PHRASE_SPECS) {
    const len = entry.tokens.length;
    if (startIdx + len > tokens.length) continue;
    let ok = true;
    for (let k = 0; k < len; k += 1) {
      const tok = tokens[startIdx + k]!;
      if (tok.isSeparator || tok.folded !== entry.tokens[k]) {
        ok = false;
        break;
      }
    }
    if (ok && (!entry.guard || entry.guard(tokens, startIdx))) return entry;
  }
  return null;
}

const NON_NEGATION_AFTER_KHONG = new Set(["gian", "khi"]);

export function matchNegationAt(tokens: RawToken[], startIdx: number): number {
  for (const neg of NEGATION_TRIGGERS) {
    if (startIdx + neg.length > tokens.length) continue;
    let ok = true;
    for (let k = 0; k < neg.length; k += 1) {
      const tok = tokens[startIdx + k]!;
      if (tok.isSeparator || tok.folded !== neg[k]) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;

    if (neg.length === 1 && neg[0] === "khong") {
      const next = tokens[startIdx + 1];
      if (
        next &&
        !next.isSeparator &&
        NON_NEGATION_AFTER_KHONG.has(next.folded)
      ) {
        continue;
      }
    }
    return neg.length;
  }
  const cur = tokens[startIdx];
  if (cur && !cur.isSeparator) {
    const lowerOrig = cur.original.toLowerCase();
    if (ACCENTED_SINGLE_NEGATIONS.has(lowerOrig)) {
      const prevFolded =
        startIdx > 0 ? tokens[startIdx - 1]?.folded : undefined;
      if (lowerOrig === "né" && prevFolded === "bo") return 0;
      return 1;
    }
  }
  return 0;
}
