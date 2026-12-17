<script setup lang="ts">
import type { DirectoryMember } from '../../utils/directory'
import DirectoryProfile from './DirectoryProfile.vue'

defineProps<{ member: DirectoryMember }>()
</script>

<template>
  <article class="relative min-w-0 space-y-3 rounded-2xl border border-(--mongulu-divider) bg-white p-4 wrap-anywhere transition-colors focus-within:border-primary hover:border-primary">
    <DirectoryProfile :member="member" />
    <USlideover
      :close="{ size: 'lg' }"
      :ui="{ content: 'bg-white divide-(--mongulu-divider)', close: 'size-11 justify-center' }"
    >
      <template #title>
        Profil du membre<span class="sr-only">, {{ member.display_name }}</span>
      </template>
      <!-- Étendre la cible du bouton à la carte. -->
      <UButton
        :aria-label="`Voir le profil, ${member.display_name}`"
        label="Voir le profil"
        trailing-icon="i-lucide-arrow-right"
        variant="outline"
        size="lg"
        block
        class="after:absolute after:inset-0 after:rounded-2xl"
      />
      <template #body>
        <DirectoryProfile
          :member="member"
          detailed
        />
      </template>
    </USlideover>
  </article>
</template>
