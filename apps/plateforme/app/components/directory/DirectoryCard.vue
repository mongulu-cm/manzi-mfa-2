<script setup lang="ts">
import type { DirectoryMember, MemberRole } from '../../utils/directory'
import { safeAvatarUrl } from '../../utils/auth'
import { profileExperienceLabel } from '../../utils/profile'

const props = defineProps<{
  viewerRole: MemberRole
  member: DirectoryMember
  selecting: string
  failed: string
}>()
const emit = defineEmits<{ select: [member: DirectoryMember] }>()
const career = computed(() => [props.member.headline, props.member.company_or_school].filter(Boolean).join(' · '))
const confirmation = useTemplateRef('confirmation')

// Le bouton disparaît après la sélection. Respecter un déplacement du focus pendant la requête.
watch(() => props.member.selected, (selected) => {
  if (selected && document.activeElement === document.body) confirmation.value?.focus()
}, { flush: 'post' })
</script>

<template>
  <article class="min-w-0 space-y-3 rounded-2xl border border-(--mongulu-divider) bg-white p-4 wrap-anywhere focus-within:border-primary">
    <div class="flex items-center gap-3">
      <UAvatar
        :src="safeAvatarUrl(member.avatar_url)"
        :alt="member.display_name"
        size="2xl"
        referrerpolicy="no-referrer"
        aria-hidden="true"
      />
      <div class="min-w-0">
        <UBadge
          :label="member.role === 'mentor' ? 'Mentor' : 'Mentoré'"
          variant="soft"
          :color="member.role === 'mentor' ? 'primary' : 'neutral'"
        />
        <h2 class="m-0 font-display text-xl font-bold text-default">
          {{ member.display_name }}
        </h2>
      </div>
    </div>
    <p
      v-if="career"
      class="m-0"
    >
      {{ career }}
    </p>
    <p
      v-if="member.years_of_experience != null"
      class="m-0 text-sm text-muted"
    >
      {{ profileExperienceLabel(member) }} d’expérience
    </p>
    <p
      v-if="member.bio"
      class="m-0 whitespace-pre-line"
    >
      {{ member.bio }}
    </p>
    <div
      v-if="member.skills.length"
      class="flex flex-wrap gap-2"
    >
      <UBadge
        v-for="(skill, index) in member.skills"
        :key="index"
        :label="skill"
        color="neutral"
        variant="soft"
        class="max-w-full"
        :ui="{ label: 'wrap-anywhere whitespace-normal' }"
      />
    </div>
    <template v-if="viewerRole === 'mentee' && member.role === 'mentor'">
      <p
        v-if="member.selected"
        ref="confirmation"
        tabindex="-1"
        role="status"
        class="m-0 font-semibold text-primary"
      >
        Mentor sélectionné
      </p>
      <UButton
        v-else
        label="Choisir ce mentor"
        :aria-label="`Choisir ce mentor, ${member.display_name}`"
        :loading="selecting === member.id"
        :disabled="!!selecting"
        size="lg"
        block
        @click="emit('select', member)"
      />
      <UAlert
        v-if="failed === member.id"
        role="alert"
        title="Sélection impossible. Réessayez ou actualisez la recherche."
        color="error"
        variant="soft"
      />
    </template>
  </article>
</template>
