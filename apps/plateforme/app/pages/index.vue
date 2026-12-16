<script setup lang="ts">
import { memberDestination } from '../utils/member-destination'

definePageMeta({ middleware: 'auth' })

await navigateTo(memberDestination(useRoute().fullPath), { replace: true })
</script>

<template>
  <p
    role="status"
    class="text-muted"
  >
    Ouverture de l’annuaire…
  </p>
</template>
