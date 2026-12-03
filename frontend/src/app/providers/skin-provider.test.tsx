import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it } from "vitest"
import { useSkin } from "./skin-context"
import { SkinProvider } from "./skin-provider"

function SkinProbe() {
  const { skin } = useSkin()
  return <span data-testid="skin-value">{skin}</span>
}

describe("SkinProvider", () => {
  beforeEach(() => {
    window.localStorage.clear()
    delete document.documentElement.dataset.skin
  })

  it("migrates legacy unquoted 'default' in localStorage without crashing", () => {
    window.localStorage.setItem("skin", "default")
    render(
      <SkinProvider>
        <SkinProbe />
      </SkinProvider>,
    )
    expect(screen.getByTestId("skin-value")).toHaveTextContent("default")
    expect(window.localStorage.getItem("skin")).toBe('"default"')
  })

  it("migrates legacy unquoted 'retro' in localStorage and applies data-skin", () => {
    window.localStorage.setItem("skin", "retro")
    render(
      <SkinProvider>
        <SkinProbe />
      </SkinProvider>,
    )
    expect(screen.getByTestId("skin-value")).toHaveTextContent("retro")
    expect(document.documentElement.dataset.skin).toBe("retro")
    expect(window.localStorage.getItem("skin")).toBe('"retro"')
  })

  it("recovers gracefully when localStorage contains malformed JSON", () => {
    window.localStorage.setItem("skin", "{invalid-json")
    render(
      <SkinProvider>
        <SkinProbe />
      </SkinProvider>,
    )
    expect(screen.getByTestId("skin-value")).toHaveTextContent("default")
  })
})
