export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const config = useRuntimeConfig(event)
  return { enabled: Boolean(config.apifyApiToken.trim() && config.supabaseSecretKey.startsWith('sb_secret_')) }
})
