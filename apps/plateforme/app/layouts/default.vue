<script setup lang="ts">
// Pas de navigation pendant la création du profil (F-003).
const route = useRoute()
</script>

<template>
  <MonguluShell>
    <template #header>
      <nav
        v-if="route.path !== '/onboarding'"
        aria-label="Navigation principale"
      >
        <ul class="m-0 flex list-none flex-wrap gap-2 p-0">
          <li>
            <UButton
              to="/"
              label="Votre espace"
              variant="ghost"
              class="min-h-11"
              active-variant="solid"
              exact
            />
          </li>
          <li>
            <UButton
              to="/offres"
              label="Offres"
              variant="ghost"
              class="min-h-11"
              active-variant="solid"
            />
          </li>
        </ul>
      </nav>
    </template>
    <slot />
    <PwaInstallCard
      v-bind="$pwaInstall.state"
      class="mt-8 max-w-xl"
      @install="$pwaInstall.install"
    />
  </MonguluShell>
</template>
