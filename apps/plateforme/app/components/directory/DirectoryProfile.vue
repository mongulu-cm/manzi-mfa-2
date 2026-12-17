<script setup lang="ts">
import type { DirectoryMember } from '../../utils/directory'
import { safeAvatarUrl } from '../../utils/auth'
import { profileExperienceLabel } from '../../utils/profile'

const props = defineProps<{
  member: DirectoryMember
  detailed?: boolean
}>()
const role = computed(() => props.member.role === 'mentor'
  ? { label: 'Mentor', color: 'primary' } as const
  : { label: 'Mentoré', color: 'neutral' } as const)
const career = computed(() => [props.member.headline, props.member.company_or_school].filter(Boolean).join(' · '))
const skills = computed(() => props.detailed ? props.member.skills : props.member.skills.slice(0, 4))
</script>

<template>
  <div
    class="wrap-anywhere"
    :class="detailed ? 'space-y-6' : 'space-y-3'"
  >
    <div
      class="flex items-center gap-3"
      :class="{ 'flex-col text-center': detailed }"
    >
      <UAvatar
        :src="safeAvatarUrl(member.avatar_url)"
        :alt="member.display_name"
        size="2xl"
        :class="{ 'size-24 text-3xl': detailed }"
        referrerpolicy="no-referrer"
        aria-hidden="true"
      />
      <div class="min-w-0">
        <UBadge
          v-bind="role"
          variant="soft"
        />
        <h2
          class="m-0 font-display font-bold"
          :class="detailed ? 'text-2xl text-primary' : 'text-xl text-default'"
        >
          {{ member.display_name }}
        </h2>
      </div>
    </div>
    <p
      v-if="career"
      class="m-0"
      :class="{ 'text-center': detailed }"
    >
      {{ career }}
    </p>
    <p
      v-if="member.years_of_experience != null"
      class="m-0 text-sm text-muted"
      :class="{ 'text-center': detailed }"
    >
      {{ profileExperienceLabel(member) }} d’expérience
    </p>
    <div v-if="member.bio">
      <h3
        v-if="detailed"
        class="mb-2 font-semibold"
      >
        À propos
      </h3>
      <p
        class="m-0 whitespace-pre-line"
        :class="{ 'line-clamp-3': !detailed }"
      >
        {{ member.bio }}
      </p>
    </div>
    <div v-if="skills.length">
      <h3
        v-if="detailed"
        class="mb-2 font-semibold"
      >
        Compétences
      </h3>
      <div class="flex flex-wrap gap-2">
        <UBadge
          v-for="(skill, index) in skills"
          :key="index"
          :label="skill"
          color="neutral"
          variant="soft"
          class="max-w-full"
          :ui="{ label: 'wrap-anywhere whitespace-normal' }"
        />
        <UBadge
          v-if="skills.length < member.skills.length"
          :label="`+${member.skills.length - skills.length}`"
          variant="soft"
        />
      </div>
    </div>
  </div>
</template>
