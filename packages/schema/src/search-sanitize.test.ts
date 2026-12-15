import { describe, expect, test } from "bun:test";
import {
  SEARCH_MAX_LENGTH,
  formatDisallowedSearchWarning,
  sanitizeSearchQuery,
  stripSearchQuery,
} from "./search-sanitize";

describe("search-sanitize", () => {
  test("giữ nguyên tiếng Việt có dấu, số, khoảng trắng và dấu câu tự nhiên", () => {
    const res = sanitizeSearchQuery(
      "Cà phê 24/7 - Pizza 4P's (Hải Châu) & Trà sữa 50k",
    );
    expect(res.hadDisallowed).toBe(false);
    expect(res.removed).toEqual([]);
    expect(res.value).toBe("Cà phê 24/7 - Pizza 4P's (Hải Châu) & Trà sữa 50k");
  });

  test("chuẩn hóa NFD -> NFC và xóa ký tự zero-width", () => {
    const nfd = "ca\u0300 phe\u0302\u200B ha\u0309i cha\u0302u";
    expect(stripSearchQuery(nfd)).toBe("cà phê hải châu");
  });

  test("lọc ký tự lạ (SQLi, XSS, emoji, toán tử) và báo danh sách đã chặn", () => {
    const res = sanitizeSearchQuery(
      "cafe <script>alert(1)</script>; DROP * 🍜",
    );
    expect(res.hadDisallowed).toBe(true);
    expect(res.removed).toEqual(
      expect.arrayContaining(["<", ">", ";", "*", "🍜"]),
    );
    expect(res.value).toBe("cafe scriptalert(1)/script DROP");
    expect(formatDisallowedSearchWarning(res.removed)).toContain(
      "Không hỗ trợ ký tự đặc biệt",
    );
  });

  test("giữ khoảng trắng đang gõ khi preserveSpaces = true và giới hạn 100 ký tự", () => {
    const typing = sanitizeSearchQuery("cà phê ", { preserveSpaces: true });
    expect(typing.value).toBe("cà phê ");

    const long = stripSearchQuery("a".repeat(150));
    expect(long.length).toBe(SEARCH_MAX_LENGTH);
  });
});
