<script setup lang="ts">
import type { DirectoryFilter, MemberRole } from '../../utils/directory'

defineProps<{ viewerRole: MemberRole, disabled: boolean }>()
const emit = defineEmits<{ search: [filter: DirectoryFilter] }>()
const query = ref('')
const role = ref<MemberRole | null>(null)
const roles = [
  { value: null, label: 'Tous' },
  { value: 'mentor', label: 'Mentors' },
  { value: 'mentee', label: 'Mentorés' },
] as const

function search(value: MemberRole | null) {
  role.value = value
  emit('search', { query: query.value, role: value })
}
</script>

<template>
  <form
    role="search"
    class="flex flex-col gap-2 sm:flex-row sm:items-end"
    @submit.prevent="search(role)"
  >
    <UFormField
      label="Nom, métier, entreprise, école ou technologie"
      class="min-w-0 flex-1"
    >
      <UInput
        v-model="query"
        type="search"
        placeholder="Ex. TypeScript"
        class="w-full"
        size="xl"
        :maxlength="120"
      />
    </UFormField>
    <UButton
      type="submit"
      size="lg"
      label="Rechercher"
      icon="i-lucide-search"
      class="justify-center"
      :disabled="disabled"
    />
  </form>
  <div
    v-if="viewerRole === 'mentee'"
    role="group"
    aria-label="Filtrer par rôle"
    class="flex flex-wrap gap-2"
  >
    <UButton
      v-for="option in roles"
      :key="option.label"
      :label="option.label"
      :aria-pressed="role === option.value"
      :variant="role === option.value ? 'solid' : 'outline'"
      size="lg"
      :disabled="disabled"
      @click="search(option.value)"
    />
  </div>
</template>
