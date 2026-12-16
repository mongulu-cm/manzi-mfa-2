import type { SupabaseClient } from '@supabase/supabase-js'
import type { ProfileRecord } from './profile'

export type MemberRole = NonNullable<ProfileRecord['role']>
export interface DirectoryMember extends Pick<ProfileRecord, 'id' | 'avatar_url' | 'headline' | 'company_or_school' | 'years_of_experience'> {
  display_name: string
  role: MemberRole
  skills: string[]
  bio: string | null
  selected: boolean
}

export interface DirectoryFilter {
  query: string
  role: MemberRole | null
}

export async function searchMembers(client: SupabaseClient | null, filter: DirectoryFilter, page: number) {
  const size = 12
  const start = (page - 1) * size
  // Une ligne supplémentaire indique la présence de la page suivante.
  const result = await client?.rpc('search_members', {
    p_query: filter.query.trim(),
    p_role: filter.role,
  }).range(start, start + size).returns<DirectoryMember[]>()
  if (!Array.isArray(result?.data) || result.error) throw new Error('member_directory_unavailable')
  return { members: result.data.slice(0, size), hasNext: result.data.length > size }
}

export async function selectMentor(client: SupabaseClient | null, id: string) {
  const result = await client?.rpc('select_mentor', { p_mentor_id: id })
  if (!result || result.error) throw new Error('mentor_selection_unavailable')
}
