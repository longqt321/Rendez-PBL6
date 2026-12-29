import { DANANG_DISTRICTS_CANONICAL } from "@rendez/schema"
import distance from "@turf/distance"
import { point } from "@turf/helpers"

export const DANANG_DISTRICTS = DANANG_DISTRICTS_CANONICAL

export const DANANG_DISTRICT_CENTERS: Readonly<Record<string, [number, number]>> = {
  "Hải Châu": [16.068, 108.2203],
  "Hòa Cường": [16.0445, 108.22],
  "Thanh Khê": [16.0667, 108.2015],
  "An Khê": [16.0488, 108.1818],
  "An Hải": [16.0675, 108.2418],
  "Sơn Trà": [16.0954, 108.2488],
  "Ngũ Hành Sơn": [16.0488, 108.2451],
  "Hòa Khánh": [16.0679, 108.1582],
  "Liên Chiểu": [16.0712, 108.1476],
  "Hải Vân": [16.1168, 108.1237],
  "Cẩm Lệ": [16.0172, 108.207],
  "Hòa Xuân": [16.0149, 108.2235],
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  return distance(point([lng1, lat1]), point([lng2, lat2]), { units: "kilometers" })
}
