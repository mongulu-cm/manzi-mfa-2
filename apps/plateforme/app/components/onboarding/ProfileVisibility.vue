<script setup lang="ts">
import type { UserRole } from '../../../../../layers/mongulu/app/types/profile'

defineProps<{ role: UserRole | null }>()
</script>

<template>
  <div class="space-y-2 text-sm text-default">
    <p v-if="role === 'mentor'">
      Si votre profil de mentor est actif, les mentors et les mentorés peuvent le consulter dans l’annuaire.
    </p>
    <p v-else>
      Si votre profil de mentoré est actif, seuls les autres mentorés peuvent le consulter dans l’annuaire.
    </p>
    <p class="text-pretty">
      L’annuaire affiche votre nom, votre rôle, votre photo, votre métier, votre entreprise ou école, vos années d’expérience, vos compétences et votre présentation.
    </p>
    <p>Votre adresse e-mail et votre lien LinkedIn restent privés.</p>
  </div>
</template>
