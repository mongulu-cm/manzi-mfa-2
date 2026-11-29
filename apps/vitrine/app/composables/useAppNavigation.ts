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

export function useAppNavigation() {
  const config = useRuntimeConfig()
  const supportEmail = 'collectif@mongulu.cm'
  const { hostname } = useRequestURL()
  const customHost = /^(?:([a-z0-9-]+)\.)?manzi-mfa-2\.mongulu\.cm$/.exec(hostname)
  const workersName = /^((?:[a-z0-9-]+-)?manzi-mfa-2)\.mongulu\.workers\.dev$/.exec(hostname)?.[1]
  const previewPrefix = customHost?.[1] ? `${customHost[1]}.` : ''
  const customAppUrl = customHost
    ? `https://${previewPrefix}app.manzi-mfa-2.mongulu.cm`
    : undefined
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
