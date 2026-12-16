<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import { memberHome } from '../../utils/member-destination'

const props = defineProps<{ active: '/offres' | '/mes-offres' | '/annuaire' | '/profil' | null }>()
const orientation = ref<'horizontal' | 'vertical'>('horizontal')
let desktop: MediaQueryList | undefined

function updateOrientation(event: Pick<MediaQueryList, 'matches'>) {
  orientation.value = event.matches ? 'vertical' : 'horizontal'
}

onMounted(() => {
  // Même seuil que la disposition Tailwind lg.
  desktop = window.matchMedia('(min-width: 64rem)')
  updateOrientation(desktop)
  desktop.addEventListener('change', updateOrientation)
})
onUnmounted(() => desktop?.removeEventListener('change', updateOrientation))

const destinations = [
  { label: 'Annuaire', icon: 'i-lucide-users', to: memberHome },
  { label: 'Offres', icon: 'i-lucide-briefcase-business', to: '/offres' },
  { label: 'Mes offres', icon: 'i-lucide-folder-open', to: '/mes-offres' },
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
    :orientation="orientation"
    :items="items"
    :ui="{
      list: 'grid w-full grid-cols-4 gap-1 lg:flex lg:flex-col',
      item: 'py-0',
      link: 'min-h-12 flex-col justify-center px-0 text-center text-xs sm:text-sm focus-visible:before:outline-primary lg:flex-row lg:justify-start lg:px-3 lg:text-start',
      linkLeadingIcon: 'size-5',
      linkLabel: 'whitespace-normal',
    }"
  />
</template>
