import { z } from 'zod'
import { weekday } from './date'
export const nickname=z.string().trim().min(1).max(24).regex(/^[\p{L}\p{M}\d _.-]+$/u)
export const resultSchema=z.object({
  group:nickname, alias:nickname, id:z.uuid(), week:z.iso.date().refine(d=>weekday(d)===1),
  metres:z.int().min(1).max(2000000), five:z.int().min(1).max(86400).nullable(),
  ten:z.int().min(1).max(86400).nullable(), demo:z.boolean()
}).strict()
export type Result=z.infer<typeof resultSchema>
export const boardSchema=z.object({
  id:z.uuid(),alias:nickname,group:nickname, friends:z.array(resultSchema).max(500)
})
