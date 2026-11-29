import { linkedinImportToken } from '../../utils/linkedin-profile'

export default defineEventHandler((event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const config = useRuntimeConfig(event)
  return { enabled: Boolean(linkedinImportToken(config)) }
})
