<script setup lang="ts">
import * as Sentry from '@sentry/nuxt'
import { searchMembers, selectMentor, type DirectoryFilter, type DirectoryMember } from '../utils/directory'

definePageMeta({ middleware: 'auth' })
useSeoMeta({ title: 'Annuaire — Manzi-mfa' })

const auth = useAuth()
const { $supabase } = useNuxtApp()
const viewer = computed(() => auth.state.profile)
const members = ref<DirectoryMember[]>([])
const status = ref<'loading' | 'ready' | 'error'>('loading')
const page = ref(1)
const hasNext = ref(false)
const selection = ref({ pending: '', failed: '' })
let filter: DirectoryFilter = { query: '', role: null }
let request = 0

async function load(nextFilter: DirectoryFilter, nextPage = 1) {
  const current = ++request
  filter = nextFilter
  page.value = nextPage
  status.value = 'loading'
  members.value = []
  selection.value = { pending: '', failed: '' }
  try {
    const result = await searchMembers($supabase, filter, nextPage)
    if (request !== current) return
    members.value = result.members
    hasNext.value = result.hasNext
    status.value = 'ready'
  }
  catch {
    if (request !== current) return
    status.value = 'error'
    Sentry.captureMessage('member_directory_unavailable', { level: 'warning' })
  }
}

watch(viewer, (profile) => {
  if (profile?.is_active && profile.is_onboarded) void load({ query: '', role: null })
  else {
    request++
    members.value = []
  }
}, { immediate: true, flush: 'sync' })

async function choose(member: DirectoryMember) {
  const action = selection.value
  if (action.pending || member.selected) return
  action.pending = member.id
  action.failed = ''
  try {
    await selectMentor($supabase, member.id)
    member.selected = true
  }
  catch {
    action.failed = member.id
    Sentry.captureMessage('mentor_selection_unavailable', { level: 'warning' })
  }
  finally {
    action.pending = ''
  }
}
</script>

<template>
  <DirectoryList
    v-if="viewer?.role && viewer.is_active"
    :key="viewer.id"
    :viewer-role="viewer.role"
    :members="members"
    :status="status"
    :selecting="selection.pending"
    :failed="selection.failed"
    :page="page"
    :has-next="hasNext"
    @search="load"
    @paginate="load(filter, $event)"
    @select="choose"
  />
  <UAlert
    v-else
    title="Un profil actif et complet est nécessaire pour consulter l’annuaire."
  />
</template>
