import { describe, expect, test } from "bun:test"
import { isOpenNow } from "../src/lib/opening-hours"

const THU_10AM = new Date("2026-11-12T03:00:00Z")

const THU_1130PM = new Date("2026-11-12T16:30:00Z")

const FRI_0030AM = new Date("2026-11-12T17:30:00Z")

describe("isOpenNow", () => {
  test("thiếu dữ liệu → null (không suy diễn)", () => {
    expect(isOpenNow(null, THU_10AM)).toBeNull()
    expect(isOpenNow("", THU_10AM)).toBeNull()
    expect(isOpenNow("   ", THU_10AM)).toBeNull()
  })

  test("24/7 luôn mở", () => {
    expect(isOpenNow("24/7", THU_10AM)).toBe(true)
    expect(isOpenNow("24/7", FRI_0030AM)).toBe(true)
  })

  test("khung đơn Mo-Su: trong giờ → true, ngoài giờ → false", () => {
    const hours = "Mo-Su 08:00-22:00"
    expect(isOpenNow(hours, THU_10AM)).toBe(true)

    expect(isOpenNow(hours, THU_1130PM)).toBe(false)
  })

  test("khung không có ngày áp dụng mọi ngày", () => {
    expect(isOpenNow("07:00-22:00", THU_10AM)).toBe(true)
  })

  test("nhiều khung theo nhóm ngày (Mo-Fr / Sa-Su)", () => {
    const hours = "Mo-Fr 07:00-17:30; Sa-Su 08:00-20:00"
    expect(isOpenNow(hours, THU_10AM)).toBe(true)

    expect(isOpenNow(hours, THU_1130PM)).toBe(false)
  })

  test("khung qua nửa đêm (22:00-02:00) tính là mở sang hôm sau", () => {
    const hours = "Mo-Su 22:00-02:00"
    expect(isOpenNow(hours, THU_1130PM)).toBe(true)

    expect(isOpenNow(hours, FRI_0030AM)).toBe(true)

    expect(isOpenNow(hours, THU_10AM)).toBe(false)
  })

  test("format lạ → null thay vì đoán", () => {
    expect(isOpenNow("mo-tu", THU_10AM)).toBeNull()
    expect(isOpenNow("08:00", THU_10AM)).toBeNull()
  })

  test("khung chỉ áp dụng đúng ngày trong tuần (Sa-Su)", () => {
    expect(isOpenNow("Sa-Su 08:00-20:00", THU_10AM)).toBe(false)
  })

  test("ca qua nửa đêm theo ngày cụ thể (Thu 18:00-02:00) vẫn mở lúc 00:30 sáng Thứ 6 và đóng lúc 00:30 sáng Thứ 5", () => {
    const hours = "Th 18:00-02:00"
    expect(isOpenNow(hours, THU_1130PM)).toBe(true)
    expect(isOpenNow(hours, FRI_0030AM)).toBe(true)

    const THU_0030AM = new Date("2026-11-11T17:30:00Z")
    expect(isOpenNow(hours, THU_0030AM)).toBe(false)
  })

  test("quy tắc off ghi đè ngày nghỉ trong tuần (Mo-Su 08:00-22:00; Th off)", () => {
    const hours = "Mo-Su 08:00-22:00; Th off"
    expect(isOpenNow(hours, THU_10AM)).toBe(false)
  })
})
