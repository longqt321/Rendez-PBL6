import { GeoJSON } from "react-leaflet"
import type { FeatureCollection, Geometry } from "geojson"
import districtsGeo from "../../lib/danang-districts.geo.json"

interface DistrictProperties {
  name: string
  code: string
}

const BOUNDARIES = districtsGeo as FeatureCollection<Geometry, DistrictProperties>

export function DistrictBoundariesLayer({ isDark }: Readonly<{ isDark: boolean }>) {
  return (
    <GeoJSON
      key={isDark ? "dark" : "light"}
      data={BOUNDARIES}
      interactive={false}
      style={{
        color: isDark ? "#94a3b8" : "#64748b",
        weight: 1,
        opacity: 0.55,
        fillOpacity: 0,
        lineCap: "round",
      }}
    />
  )
}
