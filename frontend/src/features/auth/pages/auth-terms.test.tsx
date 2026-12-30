import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { NuqsAdapter } from "nuqs/adapters/react-router/v8"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { LoginPage } from "./login-page"
import { RegisterPage } from "./register-page"

const registerMutate = vi.fn()
const loginMutate = vi.fn()

vi.mock("@/features/profile/hooks/use-me", () => ({
  useMe: () => ({ data: undefined, isPending: false, isError: true }),
}))

vi.mock("../hooks/use-auth-providers", () => ({
  useAuthProviders: () => ({ data: { providers: [] } }),
}))

vi.mock("../hooks/use-register", () => ({
  useRegister: () => ({ mutate: registerMutate, isPending: false, isError: false }),
}))

vi.mock("../hooks/use-login", () => ({
  useLogin: () => ({ mutate: loginMutate, isPending: false, isError: false }),
}))

vi.mock("../hooks/use-send-verification-email", () => ({
  useSendVerificationEmail: () => ({ mutate: vi.fn(), isPending: false, isSuccess: false }),
}))

function renderWithProviders(ui: React.ReactElement, path = "/register") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <NuqsAdapter>{ui}</NuqsAdapter>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe("Terms visibility and registration enforcement", () => {
  beforeEach(() => {
    window.localStorage.clear()
    registerMutate.mockReset()
    loginMutate.mockReset()
  })

  it("chặn đăng ký nếu chưa đồng ý Điều khoản sử dụng và cho mở xem điều khoản ngay tại form", async () => {
    const user = userEvent.setup()
    renderWithProviders(<RegisterPage />, "/register")

    await user.type(screen.getByLabelText("Tên hiển thị"), "Minh Anh")
    await user.type(screen.getByLabelText("Email"), "minhanh@rendez.local")
    await user.type(screen.getByLabelText("Mật khẩu"), "password123")
    await user.type(screen.getByLabelText("Nhập lại mật khẩu"), "password123")

    await user.click(screen.getByRole("button", { name: "Đăng ký" }))
    expect(registerMutate).not.toHaveBeenCalled()
    expect(
      screen.getByText(/Bạn cần đồng ý Điều khoản sử dụng để đăng ký tài khoản/u),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Điều khoản sử dụng" }))
    expect(screen.getByText(/Điều khoản sử dụng Rendez/u)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Tôi đồng ý điều khoản" }))
    await user.click(screen.getByRole("button", { name: "Đăng ký" }))

    expect(registerMutate).toHaveBeenCalledWith(
      expect.objectContaining({ acceptTerms: true }),
      expect.any(Object),
    )
  })

  it("không hiển thị Điều khoản sử dụng trên trang Đăng nhập", () => {
    renderWithProviders(<LoginPage />, "/login")

    expect(screen.queryByText(/Điều khoản sử dụng/u)).not.toBeInTheDocument()
  })

  it("mở Chính sách bảo mật trong dialog ngay tại form đăng ký mà không làm mất dữ liệu đã nhập", async () => {
    const user = userEvent.setup()
    renderWithProviders(<RegisterPage />, "/register")

    await user.type(screen.getByLabelText("Tên hiển thị"), "Minh Anh")
    await user.type(screen.getByLabelText("Email"), "minhanh@rendez.local")
    await user.type(screen.getByLabelText("Mật khẩu"), "password123")
    await user.type(screen.getByLabelText("Nhập lại mật khẩu"), "password123")

    await user.click(screen.getByRole("button", { name: "Chính sách bảo mật" }))
    expect(screen.getByText(/Chính sách bảo mật Rendez/u)).toBeInTheDocument()
    expect(screen.getByText(/1\. Loại dữ liệu cá nhân được thu thập/u)).toBeInTheDocument()

    await user.click(screen.getByRole("tab", { name: "Điều khoản sử dụng" }))
    expect(screen.getByText(/1\. Chấp nhận điều khoản và điều kiện tài khoản/u)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Đóng" }))
    expect(screen.getByLabelText("Tên hiển thị")).toHaveValue("Minh Anh")
    expect(screen.getByLabelText("Email")).toHaveValue("minhanh@rendez.local")
    expect(screen.getByLabelText("Mật khẩu")).toHaveValue("password123")
    expect(screen.getByLabelText("Nhập lại mật khẩu")).toHaveValue("password123")
  })
})
