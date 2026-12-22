import type { ProfileTab, UserProfile as SchemaUserProfile } from "@rendez/schema"
import type { TasteProfile } from "@/features/taste/types/taste"

export type { ProfileTab }

export type UserProfile = Omit<SchemaUserProfile, "taste"> & {
  taste?: TasteProfile
}
