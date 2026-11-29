const actorEndpoint = 'https://api.apify.com/v2/actors/LpVuK3Zozwuipa5bp/run-sync-get-dataset-items'
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
}

function items(value: unknown) {
  return Array.isArray(value) ? value.map(record) : []
}

function label(value: unknown, limit = 120) {
  return typeof value === 'string' ? Array.from(value.trim().replaceAll('\0', '')).slice(0, limit).join('') || null : null
}

const profileHosts = new Set(['linkedin.com', 'www.linkedin.com'])

export function linkedinProfileUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 500 || !URL.canParse(value.trim())) return null
  const url = new URL(value.trim())
  if (url.protocol !== 'https:' || url.username || url.password || url.port
    || !(profileHosts.has(url.hostname) || /^[a-z]{2}\.linkedin\.com$/.test(url.hostname))) return null
  const slug = /^\/in\/([^/]+)\/?$/.exec(url.pathname)?.[1]
  if (!slug) return null
  try {
    const decoded = decodeURIComponent(slug)
    if (!/^[\p{L}\p{N}_-]{1,150}$/u.test(decoded)) return null
    return `https://www.linkedin.com/in/${encodeURIComponent(decoded)}`
  }
  catch {
    return null
  }
}

function validYear(year: unknown, current: number): year is number {
  return typeof year === 'number' && Number.isInteger(year) && year >= 1900 && year <= Math.floor(current / 12)
}

function monthNumber(value: unknown, end: boolean, current: number) {
  const date = record(value)
  if (end && date.text === 'Present') return current
  const year = date.year
  if (!validYear(year, current)) return null
  const month = typeof date.month === 'string' ? months.indexOf(date.month.slice(0, 3).toLowerCase()) : -1
  return Math.min(year * 12 + (month < 0 ? (end ? 11 : 0) : month), current)
}

function coveredMonths(periods: Record<string, unknown>[], current: number) {
  const covered = new Set<number>()
  for (const period of periods) {
    const start = monthNumber(period.startDate, false, current)
    const end = monthNumber(period.endDate, true, current)
    if (start === null || end === null || start > end) continue
    for (let month = start; month <= end; month++) covered.add(month)
  }
  return covered
}

export function summarizeLinkedInProfile(value: unknown, now = new Date()) {
  const profile = record(value)
  const jobs = items(profile.experience)
  const schools = items(profile.education)
  const current = now.getUTCFullYear() * 12 + now.getUTCMonth()
  const workMonths = coveredMonths(jobs, current)
  const studyMonths = coveredMonths(schools, current)
  const experienceMonths = workMonths.size === 0
    ? null
    : [...workMonths].filter(month => !studyMonths.has(month)).length
  const activeJobs = jobs.filter(job => record(job.endDate).text === 'Present')
  const currentJob = activeJobs[0]
  const school = [...schools].sort((left, right) =>
    (monthNumber(right.endDate, true, current) ?? monthNumber(right.startDate, false, current) ?? 0)
    - (monthNumber(left.endDate, true, current) ?? monthNumber(left.startDate, false, current) ?? 0),
  ).map(item => label(item.schoolName)).find(Boolean) ?? null
  const company = label(currentJob?.companyName)
    ?? label(items(profile.currentPosition)[0]?.companyName)
    ?? label(jobs[0]?.companyName)
  const skills = new Map<string, string>()
  for (const item of items(profile.skills)) {
    const name = label(item.name)
    if (name) {
      const key = name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')
      if (!skills.has(key)) skills.set(key, name)
    }
  }
  return {
    headline: label(currentJob?.position) ?? label(profile.headline) ?? label(jobs[0]?.position),
    company,
    school,
    experienceMonths,
    skills: [...skills.values()],
    experience: jobs.map(job => ({
      title: label(job.position),
      company: label(job.companyName),
      start: label(record(job.startDate).text),
      end: label(record(job.endDate).text),
    })).filter(job => job.title || job.company),
    education: schools.map(item => ({
      school: label(item.schoolName),
      degree: label(item.degree),
      field: label(item.fieldOfStudy),
      start: label(record(item.startDate).text),
      end: label(record(item.endDate).text),
    })).filter(item => item.school || item.degree),
  }
}

function transportFailure(error: unknown) {
  const message = error instanceof Error ? error.message : ''
  if (/header|invalid.*character/i.test(message)) return 'invalid_header'
  if (/redirect/i.test(message)) return 'redirect'
  if (/dns|resolv/i.test(message)) return 'dns'
  if (/tls|certificate|ssl/i.test(message)) return 'tls'
  if (/connect|network|fetch failed/i.test(message)) return 'connection'
  if (/abort|timeout/i.test(message)) return 'timeout'
  return 'unknown'
}

async function requestApify(endpoint: string, options: RequestInit, signal: AbortSignal) {
  return fetch(endpoint, { ...options, redirect: 'manual', signal }).catch((error: unknown) => {
    console.warn({ event: 'linkedin_apify_request_failed', timeout: signal.aborted, reason: transportFailure(error) })
    throw new Error('linkedin_actor_unavailable')
  })
}

function apifyDatasetRedirect(response: Response) {
  if (response.status !== 303 && response.status !== 302) return null
  const location = response.headers.get('Location')
  if (!location) return null
  const target = new URL(location, actorEndpoint)
  if (target.origin !== new URL(actorEndpoint).origin) return null
  return /^\/v2\/datasets\/[a-zA-Z0-9]+\/items$/.test(target.pathname) ? target.href : null
}

async function runApifyProfileActor(url: string, token: string) {
  const signal = AbortSignal.timeout(65_000)
  const authorization = `Bearer ${token}`
  const response = await requestApify(`${actorEndpoint}?timeout=60&maxTotalChargeUsd=0.01`, {
    method: 'POST',
    headers: { 'Authorization': authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify({ profileScraperMode: 'Profile details no email ($4 per 1k)', queries: [url] }),
  }, signal)
  const dataset = apifyDatasetRedirect(response)
  return dataset ? requestApify(dataset, { headers: { Authorization: authorization } }, signal) : response
}

export async function fetchLinkedInProfile(url: string, token: string) {
  const response = await runApifyProfileActor(url, token)
  if (!response.ok) {
    console.warn({ event: 'linkedin_apify_http_error', status: response.status })
    throw new Error('linkedin_actor_unavailable')
  }
  const raw: unknown = await response.json().catch(() => {
    console.warn({ event: 'linkedin_apify_invalid_json' })
    throw new Error('linkedin_actor_unavailable')
  })
  if (!Array.isArray(raw) || raw.length !== 1) return null
  const profile = record(raw[0])
  if (typeof profile.id !== 'string' || !profile.id || profile.error
    || linkedinProfileUrl(profile.linkedinUrl)?.toLowerCase() !== url.toLowerCase()) return null
  return { raw, profile: summarizeLinkedInProfile(profile) }
}
