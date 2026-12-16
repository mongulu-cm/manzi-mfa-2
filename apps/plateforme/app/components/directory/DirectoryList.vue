<script setup lang="ts">
import type { DirectoryFilter, DirectoryMember, MemberRole } from '../../utils/directory'
import DirectorySearch from './DirectorySearch.vue'
import DirectoryCard from './DirectoryCard.vue'

const props = defineProps<{
  viewerRole: MemberRole
  members: DirectoryMember[]
  status: 'loading' | 'ready' | 'error'
  page: number
  hasNext: boolean
  selecting: string
  failed: string
}>()
const emit = defineEmits<{
  search: [filter: DirectoryFilter]
  paginate: [page: number]
  select: [member: DirectoryMember]
}>()
const showPages = computed(() => props.status === 'ready' && (props.page > 1 || props.hasNext))
const results = useTemplateRef('results')

function paginate(page: number) {
  results.value?.focus()
  emit('paginate', page)
}
</script>

<template>
  <section class="space-y-5">
    <header>
      <h1>Annuaire</h1>
      <p class="m-0 text-pretty">
        {{ viewerRole === 'mentee' ? 'Trouvez un mentor ou découvrez les autres mentorés.' : 'Découvrez les autres mentors du collectif.' }}
      </p>
    </header>
    <DirectorySearch
      :viewer-role="viewerRole"
      :disabled="!!selecting"
      @search="emit('search', $event)"
    />

    <div
      ref="results"
      role="region"
      aria-label="Résultats de la recherche"
      tabindex="-1"
      class="space-y-4"
    >
      <p
        v-if="status === 'loading'"
        role="status"
      >
        Chargement des profils…
      </p>
      <div
        v-else-if="status === 'error'"
        class="space-y-3"
      >
        <UAlert
          role="alert"
          title="Impossible de charger les profils."
          color="error"
          variant="soft"
        />
        <UButton
          label="Réessayer"
          @click="paginate(page)"
        />
      </div>
      <p
        v-else-if="!members.length"
        role="status"
      >
        Aucun profil trouvé. Essayez une autre recherche.
      </p>
      <ul
        v-else
        class="m-0 grid list-none grid-cols-1 items-start gap-5 p-0 sm:grid-cols-2"
      >
        <li
          v-for="member in members"
          :key="member.id"
          class="min-w-0"
        >
          <DirectoryCard
            :member="member"
            :viewer-role="viewerRole"
            :selecting="selecting"
            :failed="failed"
            @select="emit('select', $event)"
          />
        </li>
      </ul>
      <div
        v-if="showPages"
        class="flex flex-wrap items-center justify-between gap-2"
      >
        <UButton
          v-if="page > 1"
          label="Précédente"
          variant="outline"
          size="lg"
          :disabled="!!selecting"
          @click="paginate(page - 1)"
        />
        <span>Page {{ page }}</span>
        <UButton
          v-if="hasNext"
          label="Suivante"
          size="lg"
          :disabled="!!selecting"
          @click="paginate(page + 1)"
        />
      </div>
    </div>
  </section>
</template>
