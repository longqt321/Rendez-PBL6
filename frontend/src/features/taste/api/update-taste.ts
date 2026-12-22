import { api } from "@/lib/axios"
import type { TasteResponse, UpdateTasteInput } from "../types/taste"

export async function updateTaste(input: UpdateTasteInput): Promise<TasteResponse> {
  const { data } = await api.put<TasteResponse>("/me/taste", input)
  return data
}
