import { api } from "@/lib/axios"
import type { TasteResponse } from "../types/taste"

export async function getTaste(): Promise<TasteResponse> {
  const { data } = await api.get<TasteResponse>("/me/taste")
  return data
}
