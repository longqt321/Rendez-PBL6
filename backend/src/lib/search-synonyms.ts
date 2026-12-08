const SYNONYMS: Record<string, string[]> = {
  "quan ngon": ["quan an", "nha hang", "quan nhau"],
  "an dem": ["quan nhau", "nuong", "lau"],
  "ca phe": ["cafe", "coffee"],
  cafe: ["ca phe", "coffee"],
  coffee: ["ca phe", "cafe"],
  "tra sua": ["milk tea", "bubble tea", "boba"],
  "bubble tea": ["tra sua", "milk tea"],
  "ga ran": ["fried chicken", "chicken"],
  "fried chicken": ["ga ran", "chicken"],
  "an sang": ["pho", "banh mi", "bun", "chao"],
  "banh mi": ["banh my"],
  "banh my": ["banh mi"],
  "hai san": ["hai san", "seafood"],
  seafood: ["hai san"],
  chay: ["chay", "vegetarian"],
  vegetarian: ["chay", "vegan"],
  "mi quang": ["my quang"],
  "my quang": ["mi quang"],
}

/**
 * Chuẩn hoá chuỗi tìm kiếm y hệt `immutable_search_normalize()` của Postgres
 * (migration 20261111090000): NFD bỏ dấu, `đ` → `d`, lowercase, ký tự không
 * phải chữ/số thành khoảng trắng, gộp khoảng trắng, trim.
 *
 * Chỉ dùng để TRA MAP và tách token ở JS — mọi so khớp thật vẫn do SQL làm
 * bằng chính hàm đó, nên hai bên không thể lệch nhau.
 */
export function normalizeSearchText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/gu, "")
    .replaceAll("đ", "d")
    .replaceAll("Đ", "D")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
}

export function synonymVariants(normalizedPhrase: string): string[] {
  return SYNONYMS[normalizedPhrase] ?? []
}

export function allSynonyms(): Readonly<Record<string, string[]>> {
  return SYNONYMS
}
