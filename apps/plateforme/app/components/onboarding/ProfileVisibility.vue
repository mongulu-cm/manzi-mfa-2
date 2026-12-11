<script setup lang="ts">
import type { UserRole } from '../../../../../layers/mongulu/app/types/profile'

defineProps<{ role: UserRole | null }>()
</script>

<template>
  <div class="space-y-2 text-sm text-default">
    <p
      v-if="role === 'mentor'"
      class="text-pretty"
    >
      Si votre profil de mentor est actif, les membres connectés peuvent voir votre nom, votre photo, votre métier, votre entreprise ou école, vos années d’expérience et vos compétences.
    </p>
    <p
      v-else
      class="text-pretty"
    >
      Votre profil de mentoré est privé et consultable dans votre espace.
    </p>
    <p>Votre adresse e-mail et votre lien LinkedIn restent privés.</p>
  </div>
</template>
