import { useCallback, useEffect, useRef, useState } from "react"
import { parseAsString, useQueryState } from "nuqs"
import { useLocation, useNavigate } from "react-router"
import { useDebounce } from "@uidotdev/usehooks"
import { stripSearchQuery } from "@rendez/schema"
import { FILTER_SHARED_PATHS } from "@/components/layout/nav-items"

export function useSearchQuerySync() {
  const navigate = useNavigate()
  const location = useLocation()
  const [qParam, setQParam] = useQueryState(
    "q",
    parseAsString.withDefault("").withOptions({ history: "replace", shallow: false }),
  )

  const isSearchPage = location.pathname === "/search"
  const isFilterPage = FILTER_SHARED_PATHS.includes(location.pathname)
  const urlQuery = isSearchPage || isFilterPage ? stripSearchQuery(qParam) : ""

  const [draft, setDraft] = useState(urlQuery)
  const debouncedDraft = useDebounce(draft, 280)
  const lastWritten = useRef(urlQuery)
  const urlQueryRef = useRef(urlQuery)

  useEffect(() => {
    urlQueryRef.current = urlQuery
    if (urlQuery === lastWritten.current) return
    lastWritten.current = urlQuery
    setDraft(urlQuery)
  }, [urlQuery])

  useEffect(() => {
    if (!isSearchPage && !isFilterPage) return
    if (debouncedDraft !== draft) return

    const trimmed = stripSearchQuery(debouncedDraft)
    if (trimmed === urlQueryRef.current) {
      lastWritten.current = trimmed
      return
    }

    lastWritten.current = trimmed
    if (isFilterPage) {
      void setQParam(trimmed || null)
      return
    }

    if (trimmed.length === 0) {
      return
    }

    void setQParam(trimmed)
  }, [debouncedDraft, draft, isSearchPage, isFilterPage, setQParam])

  const submit = useCallback(
    (overrideTerm?: string) => {
      const nextRaw = overrideTerm ?? draft
      const trimmed = stripSearchQuery(nextRaw)
      lastWritten.current = trimmed
      if (overrideTerm !== undefined) {
        setDraft(trimmed)
      }
      if (isSearchPage) {
        void setQParam(trimmed || null)
        return
      }
      if (isFilterPage) {
        void setQParam(trimmed || null)
        return
      }
      void navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search")
    },
    [draft, isFilterPage, isSearchPage, navigate, setQParam],
  )

  const goToUnifiedSearch = useCallback(
    (overrideTerm?: string) => {
      const trimmed = stripSearchQuery(overrideTerm ?? draft)
      lastWritten.current = trimmed
      if (overrideTerm !== undefined) setDraft(trimmed)
      void navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : "/search")
    },
    [draft, navigate],
  )

  const clear = useCallback(() => {
    lastWritten.current = ""
    setDraft("")
    if (isFilterPage || isSearchPage) {
      void setQParam(null)
    }
  }, [isFilterPage, isSearchPage, setQParam])

  return { draft, setDraft, submit, goToUnifiedSearch, clear, isFilterPage, isSearchPage }
}
