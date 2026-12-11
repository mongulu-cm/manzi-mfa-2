<script setup lang="ts">
import type { DropdownMenuItem } from '@nuxt/ui'
import { safeAvatarUrl } from '../../utils/auth'

const props = defineProps<{
  name?: string | null
  avatarUrl?: string | null
  profileAvailable?: boolean
  signingOut?: boolean
}>()
const emit = defineEmits<{ 'sign-out': [] }>()

const items = computed<DropdownMenuItem[][]>(() => [
  [
    ...(props.profileAvailable ? [{ label: 'Mon profil', icon: 'i-lucide-user-round', to: '/profil' }] : []),
    { label: 'Contacter Mongulu', icon: 'i-lucide-mail', to: 'mailto:collectif@mongulu.cm' },
  ],
  [{ label: 'Se déconnecter', icon: 'i-lucide-log-out', onSelect: () => emit('sign-out') }],
])
</script>

<template>
  <UDropdownMenu
    :items="items"
    :modal="false"
    :content="{ align: 'end', sideOffset: 8 }"
    :ui="{ content: 'min-w-48 bg-white', item: 'min-h-11' }"
  >
    <UButton
      aria-label="Menu du compte"
      color="neutral"
      variant="ghost"
      class="min-w-11 gap-2 p-1 sm:pr-3"
      :loading="signingOut"
    >
      <UAvatar
        :src="safeAvatarUrl(avatarUrl)"
        :alt="name || 'Compte'"
        size="md"
        referrerpolicy="no-referrer"
        aria-hidden="true"
      />
      <span
        v-if="name"
        class="hidden max-w-40 truncate text-sm sm:block"
      >{{ name }}</span>
      <UIcon
        name="i-lucide-chevron-down"
        class="hidden size-4 shrink-0 text-muted sm:block"
        aria-hidden="true"
      />
    </UButton>
  </UDropdownMenu>
</template>
