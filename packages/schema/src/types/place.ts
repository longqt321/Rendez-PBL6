import type { RecommendedDishCount, ReviewTierSummary } from "./review";

export type PlaceCategory =
  | "cafe"
  | "restaurant"
  | "street-food"
  | "bakery"
  | "dessert"
  | "bar"
  | "entertainment";

export type PlaceStatus = "open" | "closed" | "unknown";

export type PlaceMediaKind = "venue" | "dish_real" | "menu_price";

export interface PlaceMediaItem {
  id: string;
  url: string;
  kind: PlaceMediaKind;
  capturedAt: string;
  sourceType: "place" | "post";
  authorName?: string;
  postId?: string;
}

export interface PlaceExplainFactor {
  label: string;
  pct: number;
}

export interface PlaceExplain {
  model: string;
  summary: string;
  factors: PlaceExplainFactor[];
}

export interface Place {
  id: string;
  name: string;
  address: string;
  city: string;

  district?: string;
  category: PlaceCategory;
  tags: string[];
  positiveRatio: number;
  mustTryCount?: number;
  reviewCount: number;
  tierSummary?: ReviewTierSummary;
  topRecommendedDishes?: RecommendedDishCount[];
  priceLevel: (1 | 2 | 3) | null;

  imageUrl?: string;

  imageHeight: number;

  lat?: number;

  lng?: number;

  status?: PlaceStatus;

  description?: string;

  openingHours?: string;

  phone?: string;

  publishedAt: string | null;

  note?: string | null;

  explain?: PlaceExplain;
}

export interface PlaceSummary {
  id: string;
  name: string;
  address: string;
  district?: string;
  category: PlaceCategory;

  imageUrl?: string;
  isPublished: boolean;
  lat?: number;
  lng?: number;
}

export interface PlaceSuggestion {
  place: PlaceSummary;

  reason: string;
}

export interface DailyPickWhy {
  matchPercent: number;

  district?: string;

  distanceKm: number | null;

  openNow: boolean | null;

  signals: string[];
}

export interface DailyPick {
  place: Place;
  reason: string;

  why?: DailyPickWhy;
}

export interface DailyPicks {
  date: string;

  items: DailyPick[];
}
