export type Role = 'admin' | 'user'

export interface Profile {
  id: string
  display_name: string
  role: Role
  created_at: string
}
