import type { SupabaseClient } from '@supabase/supabase-js'
import { expect, it, vi } from 'vitest'
import { searchMembers } from '../../apps/plateforme/app/utils/directory'

const filter = { query: '  C++ ', role: 'mentor' } as const

function directoryClient(data: unknown, error: unknown = null) {
  const range = vi.fn(() => ({ returns: () => ({ data, error }) }))
  const rpc = vi.fn(() => ({ range }))
  return { client: { rpc } as unknown as SupabaseClient, rpc, range }
}

it('transmet une recherche littérale et pagine sans perdre le premier profil suivant', async () => {
  const rows = Array.from({ length: 13 }, (_, id) => ({ id }))
  const { client, rpc, range } = directoryClient(rows)
  expect(await searchMembers(client, filter, 2)).toEqual({ members: rows.slice(0, 12), hasNext: true })
  expect(rpc).toHaveBeenCalledWith('search_members', { p_query: 'C++', p_role: 'mentor' })
  expect(range).toHaveBeenCalledWith(12, 24)
  expect(await searchMembers(directoryClient([]).client, filter, 1)).toEqual({ members: [], hasNext: false })
})

it('masque le détail des erreurs de la base et gère le client absent', async () => {
  for (const client of [null, directoryClient([], { message: 'private' }).client]) {
    await expect(searchMembers(client, filter, 1)).rejects.toThrow('member_directory_unavailable')
  }
})
