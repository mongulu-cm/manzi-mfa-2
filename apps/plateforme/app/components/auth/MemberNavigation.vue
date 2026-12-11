<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

const props = defineProps<{ active: '/offres' | '/mes-offres' | '/profil' | null }>()

const destinations = [
  { label: 'Accueil', icon: 'i-lucide-house', to: '/offres' },
  { label: 'Mes offres', icon: 'i-lucide-briefcase-business', to: '/mes-offres' },
  { label: 'Mon profil', icon: 'i-lucide-user-round', to: '/profil' },
] as const

const items = computed<NavigationMenuItem[]>(() => destinations.map(item => ({
  ...item,
  active: props.active === item.to,
})))
</script>

<template>
  <UNavigationMenu
    as="nav"
    aria-label="Navigation principale"
    orientation="vertical"
    :items="items"
    :ui="{
      list: 'grid grid-cols-3 gap-2 lg:flex lg:flex-col',
      link: 'min-h-12 flex-col justify-center px-2 text-center focus-visible:before:outline-primary lg:flex-row lg:justify-start lg:px-3 lg:text-start',
      linkLeadingIcon: 'size-5',
      linkLabel: 'whitespace-normal',
    }"
  />
</template>
