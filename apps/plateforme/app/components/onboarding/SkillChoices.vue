<script setup lang="ts">
interface SkillChoice {
  value: string
  label: string
}

const props = defineProps<{
  groups: readonly { value: string, label: string, items: SkillChoice[] }[]
  searchLabel: string
  saving: boolean
  maxSelections?: number
}>()
const selected = defineModel<string[]>({ required: true })
const query = ref('')
const expanded = ref<string[]>([])

function searchable(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').trim().toLocaleLowerCase('fr')
}

const filter = computed(() => searchable(query.value))
const limit = computed(() => props.maxSelections ?? Infinity)
const selectionFull = computed(() => selected.value.length >= limit.value)
const visible = computed(() => props.groups.map(group => ({
  ...group,
  items: group.items.filter(skill => searchable(skill.label).includes(filter.value)),
})).filter(group => group.items.length > 0))

watch(filter, (value) => {
  expanded.value = value ? visible.value.map(group => group.value) : []
})

function selectedIn(choices: readonly SkillChoice[]) {
  return choices.filter(choice => selected.value.includes(choice.value)).map(choice => choice.value)
}

function availableChoices(choices: SkillChoice[]) {
  if (!selectionFull.value) return choices
  return choices.map(choice => ({ ...choice, disabled: !selected.value.includes(choice.value) }))
}

function updateSelection(choices: readonly SkillChoice[], values: string[]) {
  const visibleValues = new Set(choices.map(choice => choice.value))
  const next = [...selected.value.filter(value => !visibleValues.has(value)), ...values]
  if (next.length <= limit.value || next.length < selected.value.length) selected.value = next
}
</script>

<template>
  <div class="space-y-2">
    <UFormField
      name="skills"
      :label="searchLabel"
    >
      <UInput
        v-model="query"
        type="search"
        icon="i-lucide-search"
        :disabled="saving"
        class="w-full"
        @keydown.enter.prevent
      />
    </UFormField>
    <p
      v-if="!visible.length"
      role="status"
      class="text-sm text-muted"
    >
      Aucun résultat. Essayez un autre nom.
    </p>
    <div
      v-else
      role="region"
      aria-label="Catégories de compétences"
      tabindex="0"
      class="max-h-60 overflow-y-auto overscroll-contain rounded-md focus-visible:outline-2 focus-visible:outline-primary"
    >
      <UAccordion
        v-model="expanded"
        type="multiple"
        :items="visible"
        :disabled="saving"
        :ui="{ trigger: 'min-h-11 px-1', body: 'p-1' }"
      >
        <template #body="{ item }">
          <UCheckboxGroup
            :items="availableChoices(item.items)"
            :legend="item.label"
            :model-value="selectedIn(item.items)"
            :disabled="saving"
            variant="card"
            :ui="{ legend: 'sr-only', item: 'min-h-11 px-3 py-2', label: 'wrap-anywhere' }"
            @update:model-value="updateSelection(item.items, $event)"
          />
        </template>
      </UAccordion>
    </div>
  </div>
</template>
