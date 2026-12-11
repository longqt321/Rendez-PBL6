export const SEARCH_MAX_LENGTH = 100

/**
 * Danh sách ký tự HỢP LỆ trong truy vấn tìm kiếm (dùng chung 1 nguồn giữa FE và BE):
 * - Chữ cái Unicode (\p{L} — gồm đầy đủ tiếng Việt có dấu)
 * - Chữ số Unicode (\p{N} — vd: 24/7, 4P's, 50k)
 * - Khoảng trắng và dấu câu tự nhiên: / . , ' ’ & ( ) - + % ₫
 *
 * Mọi ký tự khác (<, >, ;, =, *, ?, !, @, #, $, ^, _, ~, `, {, }, [, ], \, |, :, ", emoji, zero-width)
 * đều bị coi là ký tự lạ và bị lọc/chặn đồng nhất.
 */
export const SEARCH_DISALLOWED_CHARS_RE = /[^\p{L}\p{N}\s/.,'’&()\-+%₫]/gu

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g

export interface SanitizeSearchOptions {
  /** Giữ khoảng trắng đang gõ (khi user đang nhập trên input FE). Mặc định false (collapse + trim). */
  readonly preserveSpaces?: boolean
}

export interface SanitizeSearchResult {
  readonly value: string
  readonly removed: string[]
  readonly hadDisallowed: boolean
}

export function sanitizeSearchQuery(
  raw: string,
  options: SanitizeSearchOptions = {},
): SanitizeSearchResult {
  const nfc = raw.normalize("NFC")
  const withoutZeroWidth = nfc.replace(ZERO_WIDTH_RE, "")

  const removedSet = new Set<string>()
  const cleaned = withoutZeroWidth.replace(SEARCH_DISALLOWED_CHARS_RE, (ch) => {
    removedSet.add(ch)
    return ""
  })

  const normalized = options.preserveSpaces ? cleaned : cleaned.replace(/\s+/g, " ").trim()
  const value = normalized.slice(0, SEARCH_MAX_LENGTH)
  const removed = [...removedSet]

  return {
    value,
    removed,
    hadDisallowed: removed.length > 0,
  }
}

export function stripSearchQuery(raw: string | undefined): string {
  if (!raw) return ""
  return sanitizeSearchQuery(raw).value
}

export function formatDisallowedSearchWarning(removed: readonly string[]): string {
  if (removed.length === 0) return ""
  const preview = removed.slice(0, 5).join(" ")
  const suffix = removed.length > 5 ? "…" : ""
  return `Không hỗ trợ ký tự đặc biệt (${preview}${suffix}) trong ô tìm kiếm.`
}
