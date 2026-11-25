import { useCallback, useLayoutEffect, useMemo, type ReactNode } from "react"
import { useLocalStorage } from "@uidotdev/usehooks"
import { SkinContext, type Skin } from "./skin-context"

const STORAGE_KEY = "skin"

export function SkinProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [rawSkin, setRawSkin] = useLocalStorage<Skin>(STORAGE_KEY, "default")
  const skin: Skin = rawSkin === "retro" ? "retro" : "default"

  // useLayoutEffect chạy trước khi trình duyệt vẽ khung hình đầu tiên,
  // nên không thấy nháy skin mặc định khi tải lại trang.
  useLayoutEffect(() => {
    const root = document.documentElement
    if (skin === "retro") {
      root.dataset.skin = "retro"
    } else {
      delete root.dataset.skin
    }
  }, [skin])

  const setSkin = useCallback(
    (next: Skin) => {
      setRawSkin(next === "retro" ? "retro" : "default")
    },
    [setRawSkin],
  )

  const value = useMemo(() => ({ skin, setSkin }), [skin, setSkin])

  return <SkinContext.Provider value={value}>{children}</SkinContext.Provider>
}
