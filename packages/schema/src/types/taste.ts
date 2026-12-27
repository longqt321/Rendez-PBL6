export type TasteVibe =
  | "cafe"
  | "restaurant"
  | "street-food"
  | "bakery"
  | "bar"
  | "dessert"
  | "entertainment";

export type TastePriceLevel = 1 | 2 | 3;

export interface TasteProfile {
  vibes: TasteVibe[];
  priceLevel: TastePriceLevel | null;
  districts: string[];
  updatedAt: string | null;
}
