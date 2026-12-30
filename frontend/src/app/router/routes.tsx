import type { ComponentType, ReactNode } from "react"
import type { RouteObject } from "react-router"
import { Navigate, Outlet } from "react-router"
import { AppShell } from "@/components/layout/app-shell"
import { PageLoading } from "@/components/shared/page-loading"
import { RequireAuth } from "./require-auth"
import { RequireRole } from "./require-role"
import { RouteErrorPage } from "./route-error-page"

type RouteModule = Record<string, ComponentType>

interface LazyPageRoute {
  lazy: () => Promise<{ Component: ComponentType }>
  hydrateFallbackElement: ReactNode
}

function lazyPage(load: () => Promise<RouteModule>, exportName: string): LazyPageRoute {
  return {
    lazy: async () => {
      const mod = await load()
      const Component = mod[exportName]
      if (!Component) throw new Error(`Missing route component: ${exportName}`)
      return { Component }
    },
    hydrateFallbackElement: <PageLoading />,
  }
}

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Navigate to="/discover" replace />,
  },

  {
    path: "/login",
    ...lazyPage(() => import("@/features/auth/pages/login-page"), "LoginPage"),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/register",
    ...lazyPage(() => import("@/features/auth/pages/register-page"), "RegisterPage"),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/forgot-password",
    ...lazyPage(() => import("@/features/auth/pages/forgot-password-page"), "ForgotPasswordPage"),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/reset-password",
    ...lazyPage(() => import("@/features/auth/pages/reset-password-page"), "ResetPasswordPage"),
    errorElement: <RouteErrorPage />,
  },
  {
    path: "/verify-email",
    ...lazyPage(() => import("@/features/auth/pages/verify-email-page"), "VerifyEmailPage"),
    errorElement: <RouteErrorPage />,
  },

  {
    path: "/onboarding",
    element: (
      <RequireAuth>
        <Outlet />
      </RequireAuth>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      {
        index: true,
        ...lazyPage(() => import("@/features/onboarding/pages/onboarding-page"), "OnboardingPage"),
      },
    ],
  },

  {
    path: "/admin",
    element: (
      <RequireRole roles={["admin", "moderator"]}>
        <Outlet />
      </RequireRole>
    ),
    errorElement: <RouteErrorPage />,
    children: [
      {
        index: true,
        ...lazyPage(() => import("@/features/admin/pages/admin-page"), "AdminPage"),
      },
    ],
  },
  {
    element: <AppShell />,
    errorElement: <RouteErrorPage />,
    children: [
      {
        path: "/discover",
        ...lazyPage(() => import("@/features/places/pages/discover-page"), "DiscoverPage"),
      },
      {
        path: "/map",
        ...lazyPage(() => import("@/features/places/pages/map-page"), "MapPage"),
      },
      {
        path: "/social",
        ...lazyPage(() => import("@/features/social/pages/social-page"), "SocialPage"),
      },
      {
        path: "/post/:id",
        ...lazyPage(() => import("@/features/social/pages/post-detail-page"), "PostDetailPage"),
      },
      {
        path: "/notification",
        element: (
          <RequireAuth>
            <Outlet />
          </RequireAuth>
        ),
        children: [
          {
            index: true,
            ...lazyPage(
              () => import("@/features/notification/pages/notification-page"),
              "NotificationPage",
            ),
          },
        ],
      },
      {
        path: "/discover/:id",
        ...lazyPage(() => import("@/features/places/pages/place-detail-page"), "PlaceDetailPage"),
      },
      {
        path: "/search",
        ...lazyPage(() => import("@/features/search/pages/search-page"), "SearchPage"),
      },
      {
        path: "/saved",
        element: (
          <RequireAuth>
            <Outlet />
          </RequireAuth>
        ),
        children: [
          {
            index: true,
            ...lazyPage(() => import("@/features/saved/pages/saved-page"), "SavedPage"),
          },
        ],
      },
      {
        path: "/collections/:id",
        ...lazyPage(
          () => import("@/features/collections/pages/collection-detail-page"),
          "CollectionDetailPage",
        ),
      },
      {
        path: "/rooms",
        ...lazyPage(() => import("@/features/rooms/pages/rooms-lobby-page"), "RoomsLobbyPage"),
      },
      {
        path: "/rooms/:code",
        ...lazyPage(() => import("@/features/rooms/pages/room-page"), "RoomPage"),
      },
      {
        path: "/profile",
        element: (
          <RequireAuth>
            <Outlet />
          </RequireAuth>
        ),
        children: [
          {
            index: true,
            ...lazyPage(() => import("@/features/profile/pages/profile-page"), "ProfilePage"),
          },
        ],
      },
      {
        path: "/u/:handle",
        ...lazyPage(() => import("./user-profile-route"), "UserProfilePageRoute"),
      },
      {
        path: "/settings",
        element: (
          <RequireAuth>
            <Outlet />
          </RequireAuth>
        ),
        children: [
          {
            index: true,
            ...lazyPage(() => import("@/features/settings/pages/settings-page"), "SettingsPage"),
          },
        ],
      },
      {
        path: "*",
        ...lazyPage(() => import("@/features/not-found/pages/not-found-page"), "NotFoundPage"),
      },
    ],
  },
]
