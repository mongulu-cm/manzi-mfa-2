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
  const siteHost = /^([a-z0-9-]+\.)?(manzi-mfa-2\.mongulu\.cm)$/.exec(useRequestURL().hostname)
  const appBaseUrl = siteHost
    ? `https://${siteHost[1] ?? ''}app.${siteHost[2]}`
    : config.public?.appUrl as string | undefined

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
