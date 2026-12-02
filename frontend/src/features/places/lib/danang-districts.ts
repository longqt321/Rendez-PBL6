import { DANANG_DISTRICTS_CANONICAL } from "@rendez/schema"
import distance from "@turf/distance"
import { point } from "@turf/helpers"

export const DANANG_DISTRICTS = DANANG_DISTRICTS_CANONICAL

export const DANANG_DISTRICT_CENTERS: Readonly<Record<string, [number, number]>> = {
  "Hải Châu": [16.0797, 108.214],
  "Hòa Cường": [16.043, 108.2124],
  "Thanh Khê": [16.0666, 108.1892],
  "An Khê": [16.0402, 108.1793],
  "An Hải": [16.07, 108.2372],
  "Sơn Trà": [16.1172, 108.2738],
  "Ngũ Hành Sơn": [16.0064, 108.2532],
  "Hòa Khánh": [16.0553, 108.1313],
  "Liên Chiểu": [16.0885, 108.0978],
  "Hải Vân": [16.1296, 108.0146],
  "Cẩm Lệ": [16.0157, 108.1895],
  "Hòa Xuân": [15.9859, 108.2106],
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  return distance(point([lng1, lat1]), point([lng2, lat2]), { units: "kilometers" })
}
