export function resolveAppUrl(baseUrl: string | undefined | null, path: string = '/'): string | null {
  if (!baseUrl || typeof baseUrl !== 'string' || !baseUrl.trim()) {
    return null
  }
  try {
    const url = new URL(path, baseUrl)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null
    }
    return url.href
  }
  catch {
    return null
  }
}

function customAppBase(host: string, branch: string | undefined): string | undefined {
  const domain = 'manzi-mfa-2.mongulu.cm'
  if (host === domain) return `https://app.${domain}`
  const preview = /^([a-z0-9-]+)\.manzi-mfa-2\.mongulu\.cm$/.exec(host)?.[1]
  if (!preview) return undefined

  // Les identifiants de déploiement diffèrent entre les deux Workers.
  // Seul le nom stable de la branche est commun à la vitrine et à la plateforme.
  const slug = branch?.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  const deployment = preview === slug ? null : /^[a-f0-9]{8}(?:-(.+))?$/.exec(preview)
  const name = deployment ? deployment[1] || slug : preview
  if (!name || name.length > 63) return ''
  return `https://${name}.app.${domain}`
}

export function useAppNavigation() {
  const config = useRuntimeConfig()
  const supportEmail = 'collectif@mongulu.cm'
  const { hostname } = useRequestURL()
  const customAppUrl = customAppBase(hostname, config.public.previewBranch)
  const workersName = /^((?:[a-z0-9-]+-)?manzi-mfa-2)\.mongulu\.workers\.dev$/.exec(hostname)?.[1]
  const workersAppUrl = workersName ? `https://${workersName}-app.mongulu.workers.dev` : undefined
  const appBaseUrl = customAppUrl ?? workersAppUrl ?? config.public.appUrl

  const isAppConfigured = computed(() => {
    return resolveAppUrl(appBaseUrl, '/') !== null
  })

  function getLoginUrl(): string {
    const resolved = resolveAppUrl(appBaseUrl, '/login')
    if (resolved) {
      return resolved
    }
    return `mailto:${supportEmail}?subject=Contact%20Manzi-mfa`
  }

  return {
    getLoginUrl,
    isAppConfigured,
    supportEmail,
  }
}
