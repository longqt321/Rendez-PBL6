import { lazy, Suspense } from "react"
import type { RouteObject } from "react-router"
import { Navigate } from "react-router"
import { AppShell } from "@/components/layout/app-shell"
import { PageLoading } from "@/components/shared/page-loading"
import { RequireAuth } from "./require-auth"
import { RequireRole } from "./require-role"
import { RouteErrorPage } from "./route-error-page"

const DiscoverPage = lazy(() =>
  import("@/features/places/pages/discover-page").then((m) => ({ default: m.DiscoverPage })),
)
const MapPage = lazy(() =>
  import("@/features/places/pages/map-page").then((m) => ({ default: m.MapPage })),
)
const PlaceDetailPage = lazy(() =>
  import("@/features/places/pages/place-detail-page").then((m) => ({ default: m.PlaceDetailPage })),
)
const SocialPage = lazy(() =>
  import("@/features/social/pages/social-page").then((m) => ({ default: m.SocialPage })),
)
const PostDetailPage = lazy(() =>
  import("@/features/social/pages/post-detail-page").then((m) => ({ default: m.PostDetailPage })),
)
const NotificationPage = lazy(() =>
  import("@/features/notification/pages/notification-page").then((m) => ({
    default: m.NotificationPage,
  })),
)
const ProfilePage = lazy(() =>
  import("@/features/profile/pages/profile-page").then((m) => ({ default: m.ProfilePage })),
)
const UserProfilePageRoute = lazy(() =>
  import("./user-profile-route").then((m) => ({ default: m.UserProfilePageRoute })),
)
const SearchPage = lazy(() =>
  import("@/features/search/pages/search-page").then((m) => ({ default: m.SearchPage })),
)
const SavedPage = lazy(() =>
  import("@/features/saved/pages/saved-page").then((m) => ({ default: m.SavedPage })),
)
const MessagesPage = lazy(() =>
  import("@/features/messages/pages/messages-page").then((m) => ({ default: m.MessagesPage })),
)
const CollectionDetailPage = lazy(() =>
  import("@/features/collections/pages/collection-detail-page").then((m) => ({
    default: m.CollectionDetailPage,
  })),
)
const RoomsLobbyPage = lazy(() =>
  import("@/features/rooms/pages/rooms-lobby-page").then((m) => ({ default: m.RoomsLobbyPage })),
)
const RoomPage = lazy(() =>
  import("@/features/rooms/pages/room-page").then((m) => ({ default: m.RoomPage })),
)
const SettingsPage = lazy(() =>
  import("@/features/settings/pages/settings-page").then((m) => ({ default: m.SettingsPage })),
)
const AdminPage = lazy(() =>
  import("@/features/admin/pages/admin-page").then((m) => ({ default: m.AdminPage })),
)
const NotFoundPage = lazy(() =>
  import("@/features/not-found/pages/not-found-page").then((m) => ({ default: m.NotFoundPage })),
)
const TermsPage = lazy(() =>
  import("@/features/static/pages/terms-page").then((m) => ({ default: m.TermsPage })),
)
const PrivacyPage = lazy(() =>
  import("@/features/static/pages/privacy-page").then((m) => ({ default: m.PrivacyPage })),
)
const LoginPage = lazy(() =>
  import("@/features/auth/pages/login-page").then((m) => ({ default: m.LoginPage })),
)
const RegisterPage = lazy(() =>
  import("@/features/auth/pages/register-page").then((m) => ({ default: m.RegisterPage })),
)
const ForgotPasswordPage = lazy(() =>
  import("@/features/auth/pages/forgot-password-page").then((m) => ({
    default: m.ForgotPasswordPage,
  })),
)
const ResetPasswordPage = lazy(() =>
  import("@/features/auth/pages/reset-password-page").then((m) => ({
    default: m.ResetPasswordPage,
  })),
)
const VerifyEmailPage = lazy(() =>
  import("@/features/auth/pages/verify-email-page").then((m) => ({ default: m.VerifyEmailPage })),
)

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Navigate to="/discover" replace />,
  },
  /*
   * Trang xác thực đứng NGOÀI `AppShell`: người dùng chưa đăng nhập không cần
   * thanh điều hướng, và layout riêng giữ form gọn trên một cột.
   */
  {
    path: "/login",
    element: (
      <Suspense fallback={<PageLoading />}>
        <LoginPage />
      </Suspense>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/register",
    element: (
      <Suspense fallback={<PageLoading />}>
        <RegisterPage />
      </Suspense>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/forgot-password",
    element: (
      <Suspense fallback={<PageLoading />}>
        <ForgotPasswordPage />
      </Suspense>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/reset-password",
    element: (
      <Suspense fallback={<PageLoading />}>
        <ResetPasswordPage />
      </Suspense>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/verify-email",
    element: (
      <Suspense fallback={<PageLoading />}>
        <VerifyEmailPage />
      </Suspense>
    ),
    errorElement: <RouteErrorPage />,
  },
  /*
   * Trung tâm điều hành `/admin` đứng NGOÀI `AppShell` consumer:
   * sử dụng `AdminShell` độc lập (sidebar quản trị + phân biệt môi trường Dev/Prod)
   * và được lazy-load riêng để không làm tăng bundle cho người dùng cuối.
   */
  {
    path: "/admin",
    element: (
      <RequireRole roles={["admin", "moderator"]}>
        <Suspense fallback={<PageLoading />}>
          <AdminPage />
        </Suspense>
      </RequireRole>
    ),
    errorElement: <RouteErrorPage />,
  },
  {
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      { path: "/discover", element: <DiscoverPage /> },
      { path: "/map", element: <MapPage /> },
      { path: "/social", element: <SocialPage /> },
      { path: "/post/:id", element: <PostDetailPage /> },
      { path: "/notification", element: <NotificationPage /> },
      { path: "/discover/:id", element: <PlaceDetailPage /> },
      { path: "/search", element: <SearchPage /> },
      {
        path: "/saved",
        element: (
          <RequireAuth>
            <SavedPage />
          </RequireAuth>
        ),
      },
      {
        path: "/messages",
        element: (
          <RequireAuth>
            <MessagesPage />
          </RequireAuth>
        ),
      },
      {
        path: "/messages/:handle",
        element: (
          <RequireAuth>
            <MessagesPage />
          </RequireAuth>
        ),
      },
      { path: "/collections/:id", element: <CollectionDetailPage /> },
      { path: "/rooms", element: <RoomsLobbyPage /> },
      { path: "/rooms/:code", element: <RoomPage /> },
      {
        path: "/profile",
        element: (
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        ),
      },
      { path: "/u/:handle", element: <UserProfilePageRoute /> },
      {
        path: "/settings",
        element: (
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        ),
      },
      { path: "/terms", element: <TermsPage /> },
      { path: "/privacy", element: <PrivacyPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]
