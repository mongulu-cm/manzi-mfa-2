import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { after, before, test } from 'node:test'
import { chromium } from 'playwright'
import axe from 'axe-core'

const root = fileURLToPath(new URL('../..', import.meta.url))
const vitrineUrl = 'http://127.0.0.1:3100'
const appUrl = 'http://127.0.0.1:3101'
const servers = []
let browser

async function isServerReady(port) {
  try {
    const response = await fetch(`http://127.0.0.1:${port}`, { signal: AbortSignal.timeout(3000) })
    return response.ok
  }
  catch { return false }
}

async function waitForServer(app, port, child, getOutput) {
  const deadline = Date.now() + 120_000
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error(`${app} s'est arrêté : ${getOutput()}`)
    if (await isServerReady(port)) return
    await new Promise(resolve => setTimeout(resolve, 500))
  }
  throw new Error(`Démarrage de ${app} trop long : ${getOutput()}`)
}

async function startServer(app, port, env = {}) {
  let output = ''
  const child = spawn(process.execPath, [
    'node_modules/nuxt/bin/nuxt.mjs', 'dev', `apps/${app}`,
    '--host', '127.0.0.1', '--port', String(port),
    '--envName', 'test',
  ], {
    cwd: root,
    env: {
      ...process.env, NUXT_PUBLIC_APP_URL: appUrl, NUXT_PUBLIC_SITE_URL: vitrineUrl,
      NUXT_PUBLIC_SUPABASE_URL: 'https://supabase.test.invalid',
      NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_e2e',
      ...env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  servers.push(child)
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => {
      output = (output + chunk).slice(-10_000)
    })
  }
  await waitForServer(app, port, child, () => output)
}

before(async () => {
  await Promise.all([startServer('vitrine', 3100), startServer('plateforme', 3101)])
  browser = await chromium.launch()
}, { timeout: 150_000 })

after(async () => {
  await browser?.close()
  for (const server of servers) server.kill('SIGTERM')
})

// OAuth simulé : aucun appel à LinkedIn ni donnée réelle dans ces tests CI.
const authUser = {
  id: 'a0000000-0000-0000-0000-000000000001', aud: 'authenticated', role: 'authenticated',
  email: 'membre@example.invalid', user_metadata: { name: 'Membre Test' },
  app_metadata: { provider: 'linkedin_oidc', providers: ['linkedin_oidc'] },
  identities: [], created_at: '2026-10-06T00:00:00Z',
}
// Profil complet par défaut ; options.onboarded === false simule un premier accès (F-003).
const completedProfile = {
  role: 'mentor', headline: 'Architecte cloud', company_or_school: 'Mongulu', years_of_experience: 8,
  linkedin_url: null, skills: ['typescript'], is_onboarded: true, is_active: true, can_publish_jobs: true,
}
const draftProfile = {
  role: null, headline: null, company_or_school: null, years_of_experience: null,
  linkedin_url: null, skills: [], is_onboarded: false, is_active: true,
}
const techSkills = [
  { slug: 'typescript', label: 'TypeScript', category: 'langage' },
  { slug: 'python', label: 'Python', category: 'langage' },
  { slug: 'vuejs', label: 'Vue.js', category: 'frontend' },
  { slug: 'docker', label: 'Docker', category: 'cloud-devops' },
]
const jobOffers = [
  {
    id: '8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11', type: 'emploi', title: 'Développeuse back-end Node.js',
    company: 'Entreprise Exemple', location: 'Douala', description: 'Équipe produit, stack Node.js et PostgreSQL.',
    apply_url: 'https://jobs.example.invalid/backend', apply_email: null, created_at: '2026-12-01T09:00:00Z',
    author_id: 'a0000000-0000-0000-0000-000000000001', status: 'active',
  },
  {
    id: '2c9b6a1e-0d5f-4f3a-9b7e-3a1c2d4e5f60', type: 'stage', title: 'Stage DevOps de six mois',
    company: 'Startup Exemple', location: 'Yaoundé', description: 'Automatisation des déploiements et supervision.',
    apply_url: null, apply_email: 'stages@example.invalid', created_at: '2026-11-28T09:00:00Z',
    author_id: 'a0000000-0000-0000-0000-000000000002', status: 'active',
  },
]
function authSession(user = authUser) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const access_token = [
    { alg: 'HS256', typ: 'JWT' }, { sub: authUser.id, exp, aud: 'authenticated' },
  ].map(value => Buffer.from(JSON.stringify(value)).toString('base64url')).join('.') + '.test'
  return { access_token, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'test-refresh-token', user }
}

function visibleMockOffers(offers, params) {
  const filters = ['id', 'type', 'author_id', 'status']
    .filter(column => params.has(column))
    .map(column => [column, params.get(column).replace(/^eq\./, '')])
  return offers.filter(offer => offer.status === 'active' || offer.author_id === authUser.id)
    .filter(offer => filters.every(([column, value]) => offer[column] === value))
}

function deleteMockOffer(offers, id, calls) {
  calls.deletions = [...(calls.deletions ?? []), `eq.${id}`]
  const index = offers.findIndex(offer => offer.id === id && offer.author_id === authUser.id)
  return index < 0 ? [] : offers.splice(index, 1).map(offer => ({ id: offer.id }))
}

async function publishMockOffer(route, offers, calls, options) {
  const body = route.request().postDataJSON()
  calls.publications.push(body)
  if (offers.some(offer => offer.id === body.id)) {
    await route.fulfill({ status: 409, json: { code: '23505', message: 'duplicate id' } })
    return
  }
  const offer = { ...body, author_id: authUser.id, status: 'active', created_at: '2026-12-11T12:00:00Z' }
  offers.unshift(offer)
  if (options.publicationError) {
    options.publicationError = false
    await route.fulfill({ status: 503, json: { message: 'private-database-detail' } })
    return
  }
  await route.fulfill({ status: 201, json: offer })
}

async function mockAuth(page, options = {}) {
  const calls = { exchanges: 0, authorizations: 0, completions: [], jobOffers: [], profileEdits: [], publications: [] }
  const offers = structuredClone(options.offers ?? jobOffers)
  const profile = () => ({
    id: authUser.id, display_name: options.profileName || 'Membre Test', avatar_url: null, created_at: authUser.created_at,
    ...(options.onboarded === false ? draftProfile : completedProfile), ...options.savedProfile,
  })
  await page.route(`${appUrl}/api/auth/linkedin`, async (route) => {
    calls.authorizations++
    assert.equal(route.request().method(), 'POST')
    assert.match(route.request().postDataJSON().codeChallenge, /^[A-Za-z0-9_-]{43}$/)
    if (options.authorizationError) {
      await route.fulfill({ status: 502, json: { message: 'private-upstream-detail' } })
      return
    }
    await route.fulfill({ json: { url: 'https://www.linkedin.com/oauth/v2/authorization?state=test-state' } })
  })
  await page.route('https://www.linkedin.com/oauth/v2/authorization?**', route => route.fulfill({
    status: 302, headers: { location: `${appUrl}/auth/callback?code=test-code&next=https://evil.invalid` },
  }))
  await page.route('https://supabase.test.invalid/**', async (route) => {
    const url = new URL(route.request().url())
    const handlers = {
      '/auth/v1/token': async () => {
        calls.exchanges++
        if (options.invalidCode) {
          await route.fulfill({ status: 400, json: { error_code: 'bad_code_verifier', msg: 'private-provider-detail' } })
          return
        }
        assert.equal(url.searchParams.get('grant_type'), 'pkce')
        const body = route.request().postDataJSON()
        assert.equal(body.auth_code, 'test-code')
        assert.ok(body.code_verifier)
        await route.fulfill({ json: authSession({ ...authUser, email: options.email || authUser.email }) })
      },
      '/auth/v1/user': () => route.fulfill({ json: { ...authUser, email: options.email || authUser.email } }),
      '/auth/v1/logout': () => route.fulfill({ status: 204 }),
      '/rest/v1/profiles': async () => {
        assert.equal(url.searchParams.get('id'), `eq.${authUser.id}`)
        if (options.profileError) return route.fulfill({ status: 500, json: { message: 'database unavailable' } })
        if (route.request().method() === 'PATCH') {
          assert.equal(url.searchParams.get('is_onboarded'), 'eq.true')
          const edit = route.request().postDataJSON()
          calls.profileEdits.push(edit)
          options.savedProfile = { ...options.savedProfile, ...edit }
          return route.fulfill({ json: [profile()] })
        }
        await route.fulfill({ json: profile() })
      },
      '/rest/v1/rpc/search_members': () => route.fulfill({ json: [] }),
      '/rest/v1/tech_skills': async () => {
        if (options.skillsError) await route.fulfill({ status: 500, json: { message: 'database unavailable' } })
        else await route.fulfill({ json: techSkills })
      },
      '/rest/v1/job_offers': async () => {
        calls.jobOffers.push(url.search)
        const method = route.request().method()
        const id = url.searchParams.get('id')?.replace(/^eq\./, '')
        if (method === 'DELETE') return route.fulfill({ json: deleteMockOffer(offers, id, calls) })
        if (method === 'POST') return publishMockOffer(route, offers, calls, options)
        if (!url.searchParams.has('id')) assert.equal(url.searchParams.get('order'), 'created_at.desc')
        if (options.jobOffersError) {
          options.jobOffersError = false
          await route.fulfill({ status: 500, json: { message: 'private-database-detail' } })
          return
        }
        assert.ok(id || url.searchParams.get('status') === 'eq.active' || url.searchParams.get('author_id') === `eq.${authUser.id}`)
        const rows = visibleMockOffers(offers, url.searchParams)
        // maybeSingle() demande un objet ; la liste reçoit un tableau.
        const single = route.request().headers().accept?.includes('vnd.pgrst.object')
        await route.fulfill(single ? (rows[0] ? { json: rows[0] } : { status: 406, json: { code: 'PGRST116', message: 'no rows' } }) : { json: rows })
      },
      '/rest/v1/rpc/complete_profile': async () => {
        assert.equal(route.request().method(), 'POST')
        const body = route.request().postDataJSON()
        calls.completions.push(body)
        if (options.saveError) {
          options.saveError = false
          await route.fulfill({ status: 503, json: { message: 'private-database-detail' } })
          return
        }
        options.savedProfile = {
          role: body.p_role, display_name: body.p_display_name, headline: body.p_headline,
          company_or_school: body.p_company_or_school, years_of_experience: body.p_years_of_experience,
          linkedin_url: body.p_linkedin_url, skills: [...body.p_skills].sort(), is_onboarded: true,
        }
        await route.fulfill({ json: profile() })
      },
    }
    await (handlers[url.pathname]?.() ?? route.abort())
  })
  return calls
}

test('F-005 : un mentoré trouve son mentor, réessaie après erreur et retrouve son choix', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 844 } })
  try {
    await mockAuth(page, { savedProfile: { role: 'mentee' } })
    const mentor = {
      id: 'f0050000-0000-0000-0000-000000000003', display_name: 'Amina N.', role: 'mentor',
      headline: 'Architecte cloud', company_or_school: 'Mongulu', years_of_experience: 8,
      avatar_url: null, skills: ['Docker'], selected: false, bio: null,
    }
    let attempts = 0
    await page.route('https://supabase.test.invalid/rest/v1/rpc/search_members*', async (route) => {
      const { p_query: query } = route.request().postDataJSON()
      await route.fulfill({ json: !query || query === 'Docker' ? [mentor] : [] })
    })
    await page.route('https://supabase.test.invalid/rest/v1/rpc/select_mentor', async (route) => {
      assert.deepEqual(route.request().postDataJSON(), { p_mentor_id: mentor.id })
      if (!attempts++) return route.fulfill({ status: 403, json: { message: 'private-detail' } })
      mentor.selected = true
      await route.fulfill({ status: 204 })
    })
    await page.goto(`${appUrl}/login`)
    await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    assert.equal(await platformNav(page).getByRole('link', { name: 'Annuaire' }).getAttribute('aria-current'), 'page')
    await page.getByRole('heading', { name: mentor.display_name }).waitFor()
    await assertNoOverflowOrSeriousViolation(page)
    const search = page.getByRole('searchbox')
    await search.fill('Python')
    await search.press('Enter')
    await page.getByText(/Aucun profil trouvé/).waitFor()
    await search.fill('Docker')
    await search.press('Enter')
    const choose = page.getByRole('button', { name: /Choisir ce mentor/ })
    await choose.click()
    await page.getByText(/Sélection impossible/).waitFor()
    assert.doesNotMatch(await page.locator('main').textContent(), /private-detail/)
    await choose.press('Enter')
    const confirmation = page.getByText('Mentor sélectionné')
    await confirmation.waitFor()
    assert.ok(await confirmation.evaluate(node => node === document.activeElement))
    await page.reload()
    await page.getByText('Mentor sélectionné').waitFor()
    assert.equal(attempts, 2)
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('F-009 : l’auteur retrouve puis supprime son offre depuis Mes offres', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 900 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    const calls = await mockAuth(page)
    await page.goto(`${appUrl}/login`)
    await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    const offer = jobOffers[0]
    await platformNav(page).getByRole('link', { name: 'Mes offres' }).click()
    await page.getByRole('heading', { level: 1, name: 'Mes offres' }).waitFor()
    assert.equal(await page.getByText(jobOffers[1].title, { exact: true }).count(), 0)
    await page.getByRole('link', { name: `Voir l’offre : ${offer.title}` }).click()
    await page.getByRole('heading', { level: 1, name: offer.title }).waitFor()
    await page.getByRole('button', { name: 'Supprimer l’offre' }).click()
    const confirmation = page.getByRole('group', { name: `Confirmer la suppression de « ${offer.title} »` })
    await confirmation.getByRole('button', { name: 'Annuler' }).press('Escape')
    await confirmation.waitFor({ state: 'hidden' })
    assert.equal(calls.deletions, undefined)
    await page.getByRole('button', { name: 'Supprimer l’offre' }).click()
    await assertNoOverflowOrSeriousViolation(page)
    await confirmation.getByRole('button', { name: 'Oui, supprimer' }).click()
    await page.waitForURL(`${appUrl}/mes-offres`)
    await page.getByRole('heading', { level: 1, name: 'Mes offres' }).waitFor()
    await page.waitForFunction(() => document.activeElement?.id === 'page-title')
    assert.deepEqual(calls.deletions, [`eq.${offer.id}`])
    assert.deepEqual(errors, [])
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('le départ LinkedIn refuse les challenges invalides sans cache', async () => {
  const response = await fetch(`${appUrl}/api/auth/linkedin`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ codeChallenge: 'invalid' }),
  })
  assert.equal(response.status, 400)
  assert.equal(response.headers.get('cache-control'), 'no-store')
})

test('un échec du départ LinkedIn garde le bouton disponible pour réessayer', async () => {
  const page = await browser.newPage()
  try {
    const options = { authorizationError: true }
    await mockAuth(page, options)
    await page.goto(`${appUrl}/login`)
    const connect = page.getByRole('button', { name: 'Continuer avec LinkedIn' })
    await connect.click()
    await page.getByRole('alert').getByText(/La connexion a échoué/).waitFor()
    assert.doesNotMatch(await page.locator('main').textContent(), /private-upstream-detail/)
    assert.equal(await connect.isEnabled(), true)
    options.authorizationError = false
    await connect.click()
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.getByRole('heading', { name: 'Annuaire', exact: true }).waitFor()
  }
  finally { await page.close() }
}, { timeout: 30_000 })

function normalizedPolicyText(text) {
  return text.normalize('NFC').replace(/\s+/gu, ' ').trim()
}

function markdownPolicyText(text) {
  return normalizedPolicyText(text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*|`/g, ''))
}

function policyTableBlocks(block) {
  const rows = block.split('\n')
  assert.match(rows[1], /^\|\s*-+/)
  return rows.slice(2).flatMap(row => row.split('|').slice(1, -1)
    .map((cell, index) => ({ tag: index === 0 ? 'dt' : 'dd', text: markdownPolicyText(cell) })))
}

function policyHeadingBlock(heading) {
  assert.ok(['#', '###'].includes(heading[1]), 'Les titres publics sont le titre principal et les sections numérotées')
  return [{ tag: heading[1] === '#' ? 'h1' : 'h2', text: markdownPolicyText(heading[2].replace(/ — Manzi-mfa$/, '')) }]
}

function policyMarkdownBlock(block) {
  if (block.startsWith('|')) return policyTableBlocks(block)
  if (block.startsWith('- ')) {
    return block.split('\n').map(line => ({ tag: 'li', text: markdownPolicyText(line.replace(/^- /, '')) }))
  }
  const heading = /^(#{1,3}) (.+)$/.exec(block)
  if (heading) return policyHeadingBlock(heading)
  return [{ tag: 'p', text: markdownPolicyText(block) }]
}

function publicPolicyBlocks(markdown) {
  const parts = /^([\s\S]+?)^## Partie 1 — Résumé\n[\s\S]+?^## Partie 2 — Politique de confidentialité\n([\s\S]+?)^## Partie 3 — Notes de maintenance du document/m.exec(markdown)
  assert.ok(parts, 'Le document doit distinguer le texte public, le résumé et les notes de maintenance')
  return `${parts[1]}\n${parts[2]}`.trim().split(/\n\s*\n/).flatMap(policyMarkdownBlock)
}

test('la confidentialité SSR reste identique au texte public de PRIVACY.md', async () => {
  const markdown = await readFile(new URL('../../PRIVACY.md', import.meta.url), 'utf8')
  const expected = publicPolicyBlocks(markdown)
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  try {
    const response = await page.goto(`${vitrineUrl}/confidentialite`)
    assert.equal(response.status(), 200)
    const actual = await page.locator('article.privacy-policy').locator('h1, h2, p, li, dt, dd')
      .evaluateAll(blocks => blocks.map(block => ({ tag: block.tagName.toLowerCase(), text: block.textContent })))
    assert.deepEqual(actual.map(block => ({ ...block, text: normalizedPolicyText(block.text) })), expected,
      'Chaque titre, paragraphe, élément de liste et durée de conservation doit correspondre au document public')
  }
  finally { await context.close() }
}, { timeout: 30_000 })

test('LinkedIn simulé : PKCE, accueil, restauration et déconnexion', async () => {
  const page = await browser.newPage()
  try {
    const calls = await mockAuth(page)
    await page.goto(`${appUrl}/login`)
    const connect = page.getByRole('button', { name: 'Continuer avec LinkedIn' })
    await connect.focus()
    await page.keyboard.press('Enter')
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.getByRole('heading', { name: 'Annuaire', exact: true }).waitFor()
    assert.equal(await page.getByText(authUser.email, { exact: true }).count(), 0)
    await platformNav(page).getByRole('link', { name: 'Mon profil' }).click()
    await page.getByRole('heading', { level: 1, name: 'Mon profil' }).waitFor()
    await page.getByText(authUser.email, { exact: true }).waitFor()
    assert.equal(calls.exchanges, 1)
    assert.equal(calls.authorizations, 1)
    assert.doesNotMatch(page.url(), /code=|token=/)

    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.reload()
      await page.getByRole('heading', { level: 1, name: 'Mon profil' }).waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
      await page.addScriptTag({ content: axe.source })
      const violations = await page.evaluate(async () => (await window.axe.run()).violations
        .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ html: n.html, summary: n.failureSummary })) })))
      assert.deepEqual(violations, [])
    }
    await page.getByRole('link', { name: 'Manzi-mfa — accueil' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.goto(appUrl)
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.goto(`${appUrl}/login`)
    await page.waitForURL(`${appUrl}/annuaire`)
    await signOut(page)
    await page.waitForURL(`${appUrl}/login`)
    await page.goto(appUrl)
    await page.waitForURL(`${appUrl}/login`)
    await page.goBack()
    await page.getByRole('heading', { name: 'Bienvenue', exact: true }).waitFor()
    assert.equal(await page.getByText(authUser.email, { exact: true }).count(), 0)
  }
  finally { await page.close() }
}, { timeout: 60_000 })

function platformNav(page) {
  return page.getByRole('navigation', { name: 'Navigation principale' })
}

async function signOut(page) {
  await page.getByRole('button', { name: 'Menu du compte' }).click()
  await page.getByRole('menuitem', { name: 'Se déconnecter' }).click()
}

test('un retour OAuth annulé, vide ou expiré propose une nouvelle connexion', async () => {
  for (const query of ['error=access_denied&error_description=private-provider-detail', '', 'code=test-code&next=https://evil.invalid']) {
    const page = await browser.newPage()
    try {
      const options = { invalidCode: true }
      await mockAuth(page, options)
      if (query.startsWith('code=')) {
        await page.goto(`${appUrl}/login`)
        await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
      }
      else await page.goto(`${appUrl}/auth/callback?${query}`)
      await page.waitForURL(`${appUrl}/login`)
      await page.getByRole('alert').getByText(/La connexion a été annulée ou a expiré/).waitFor()
      assert.doesNotMatch(await page.locator('main').textContent(), /private-provider-detail/)
      assert.equal(page.url(), `${appUrl}/login`)
      options.invalidCode = false
      await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
      await page.waitForURL(`${appUrl}/annuaire`)
      await page.getByRole('heading', { name: 'Annuaire', exact: true }).waitFor()
    }
    finally { await page.close() }
  }
}, { timeout: 60_000 })

test('un échec du profil conserve la session et permet de réessayer', async () => {
  const page = await browser.newPage()
  try {
    const options = { profileError: true }
    await mockAuth(page, options)
    await page.goto(`${appUrl}/login`)
    await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.getByRole('alert').getByText(/Impossible de charger votre profil/).waitFor()
    options.profileError = false
    await page.getByRole('button', { name: 'Réessayer' }).click()
    await page.getByRole('heading', { name: 'Annuaire', exact: true }).waitFor()
    assert.equal(page.url(), `${appUrl}/annuaire`)
  }
  finally { await page.close() }
}, { timeout: 30_000 })

async function assertNoOverflowOrSeriousViolation(page) {
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false)
  await page.addScriptTag({ content: axe.source })
  const violations = await page.evaluate(async () => (await window.axe.run()).violations
    .filter(v => ['serious', 'critical'].includes(v.impact))
    .map(v => `${v.id}: ${v.nodes.map(node => node.target.join(' ')).join(', ')}`))
  assert.deepEqual(violations, [])
}

async function signInToOnboarding(page, options, path = '/login') {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const calls = await mockAuth(page, { onboarded: false, ...options })
  calls.pageErrors = errors
  await page.goto(`${appUrl}${path}`)
  await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
  await page.waitForURL(/\/onboarding/)
  await page.getByRole('heading', { name: 'Comment souhaitez-vous utiliser Manzi-mfa ?' }).waitFor()
  return calls
}

test('une annonce partagée est retrouvée après un échec puis une connexion réussie', async () => {
  const page = await browser.newPage()
  try {
    // Un lien copié par l’auteur dans Mes offres doit aussi s’ouvrir pour un autre membre.
    const offer = jobOffers[1]
    const closed = { ...offer, id: '5d7e8f90-1a2b-4c3d-8e9f-0a1b2c3d4e5f', status: 'closed' }
    const options = { invalidCode: true, offers: [...jobOffers, closed] }
    await mockAuth(page, options)
    const detail = `/offres/${offer.id}?depuis=mes-offres`
    await page.goto(appUrl + detail)
    await page.waitForURL(url => url.pathname === '/login' && url.searchParams.get('retour') === detail)
    const login = page.getByRole('button', { name: 'Continuer avec LinkedIn' })
    await login.click()
    await page.getByRole('alert').getByText(/La connexion a été annulée ou a expiré/).waitFor()
    assert.equal(new URL(page.url()).searchParams.get('retour'), detail)
    options.invalidCode = false
    await login.click()
    await page.waitForURL(appUrl + detail)
    await page.getByRole('heading', { level: 1, name: offer.title }).waitFor()
    await page.getByRole('link', { name: 'Retour aux offres' }).waitFor()
    assert.equal(await page.getByRole('button', { name: 'Supprimer l’offre' }).count(), 0)
    assert.equal(await platformNav(page).getByRole('link', { name: 'Offres', exact: true }).getAttribute('aria-current'), 'page')

    await page.goto(`${appUrl}/offres/${closed.id}?depuis=mes-offres`)
    await page.getByRole('heading', { name: 'Offre indisponible' }).waitFor()
  }
  finally { await page.close() }
}, { timeout: 45_000 })

test('F-009 : le catalogue affiche les offres, les canaux de candidature et reprend le filtre', async () => {
  const anonymous = await browser.newPage()
  try {
    await anonymous.goto(`${appUrl}/offres`)
    await anonymous.waitForURL(url => url.pathname === '/login' && url.searchParams.get('retour') === '/offres')
  }
  finally { await anonymous.close() }

  const page = await browser.newPage({ viewport: { width: 320, height: 568 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    const offers = [
      { ...jobOffers[0], company: 'A'.repeat(120), location: 'B'.repeat(120) },
      { ...jobOffers[1], apply_url: 'https://jobs.example.invalid/stage' },
    ]
    const calls = await mockAuth(page, { jobOffersError: true, offers })
    await page.goto(`${appUrl}/login`)
    await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    assert.deepEqual(calls.jobOffers, [])
    await platformNav(page).getByRole('link', { name: 'Offres', exact: true }).click()
    await page.waitForURL(`${appUrl}/offres`)
    await page.getByRole('alert').waitFor()
    assert.doesNotMatch(await page.getByRole('alert').innerText(), /private-database-detail/)
    await page.getByRole('button', { name: 'Réessayer' }).click()
    await page.getByRole('link', { name: 'Voir l’offre : Développeuse back-end Node.js' }).waitFor()
    assert.equal(await page.getByRole('main').getByRole('listitem').count(), 2)
    const firstTitle = await page.getByRole('heading', { name: jobOffers[0].title }).boundingBox()
    assert.ok(firstTitle && firstTitle.y + firstTitle.height < 568)
    await assertNoOverflowOrSeriousViolation(page)

    await page.getByRole('button', { name: 'Stage' }).click()
    await page.waitForURL(`${appUrl}/offres?type=stage`)
    await page.getByRole('link', { name: 'Voir l’offre : Stage DevOps de six mois' }).waitFor()
    assert.equal(await page.getByRole('main').getByRole('listitem').count(), 1)
    assert.ok(calls.jobOffers.some(query => query.includes('type=eq.stage')))

    await page.getByRole('link', { name: 'Voir l’offre : Stage DevOps de six mois' }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { level: 1, name: 'Stage DevOps de six mois' }).waitFor()
    const apply = page.getByRole('link', { name: /Candidater par e-mail à stages@example.invalid/ })
    assert.equal(await apply.getAttribute('href'), 'mailto:stages@example.invalid')
    const external = page.getByRole('link', { name: /Candidater sur jobs.example.invalid/ })
    assert.equal(await external.getAttribute('target'), '_blank')
    await page.getByRole('link', { name: 'Signaler cette offre' }).waitFor()
    // Offre publiée par un autre membre : pas de suppression proposée.
    assert.equal(await page.getByRole('button', { name: 'Supprimer l’offre' }).count(), 0)
    await assertNoOverflowOrSeriousViolation(page)

    await page.getByRole('link', { name: 'Retour aux offres' }).click()
    await page.waitForURL(`${appUrl}/offres?type=stage`)
    const card = page.getByRole('link', { name: 'Voir l’offre : Stage DevOps de six mois' })
    await card.waitFor()
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label')?.includes('Stage DevOps'))

    await page.goto(`${appUrl}/offres/${jobOffers[0].id}`)
    await page.getByRole('heading', { level: 1, name: jobOffers[0].title }).waitFor()
    await assertNoOverflowOrSeriousViolation(page)

    await page.goto(`${appUrl}/offres/6d7e8f90-1a2b-4c3d-8e9f-0a1b2c3d4e5f`)
    await page.getByRole('heading', { name: 'Offre indisponible' }).waitFor()
    assert.deepEqual(errors, [])
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('F-003 : la relecture LinkedIn précède la création et préserve le lien d’offre', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } })
  const linkedinUrl = 'https://www.linkedin.com/in/membre-test'
  let importCalls = 0
  let confirmCalls = 0
  const details = { company: 'Atelier', school: 'Université', experienceMonths: 8, experience: [], education: [] }
  const offer = jobOffers[0]
  const detail = `/offres/${offer.id}?type=emploi`
  try {
    await page.route(`${appUrl}/api/profile/linkedin`, async (route) => {
      if (route.request().method() === 'GET') return route.fulfill({ json: { enabled: true } })
      importCalls++
      assert.match(route.request().headers().authorization, /^Bearer /)
      assert.deepEqual(route.request().postDataJSON(), { url: linkedinUrl, role: 'mentor' })
      return route.fulfill({ json: { receipt: 'exemple-recu', preview: {
        displayName: 'Membre Test', headline: 'Architecte cloud', companyOrSchool: 'Atelier', yearsOfExperience: 0,
        skills: ['Rust'], details,
      } } })
    })
    await page.route(`${appUrl}/api/profile/linkedin/confirm`, async (route) => {
      confirmCalls++
      assert.match(route.request().headers().authorization, /^Bearer /)
      const body = route.request().postDataJSON()
      assert.equal(body.receipt, 'exemple-recu')
      assert.equal(body.edits.headline, 'Architecte cloud et données')
      await route.fulfill({ json: {
        ...completedProfile, id: authUser.id, display_name: 'Membre Test', avatar_url: null, created_at: authUser.created_at,
        headline: body.edits.headline, company_or_school: body.edits.companyOrSchool,
        years_of_experience: body.edits.yearsOfExperience,
        linkedin_url: linkedinUrl, linkedin_skills: body.edits.skills, linkedin_details: details,
      } })
    })
    const calls = await signInToOnboarding(page, {}, detail)
    await page.getByRole('radio', { name: /Je souhaite devenir mentor/ }).click()
    await page.getByRole('button', { name: 'Continuer' }).click()
    await page.getByRole('button', { name: 'Importer depuis LinkedIn' }).click()
    await page.getByRole('heading', { name: 'Importez votre profil LinkedIn' }).waitFor()
    const urlField = page.getByRole('textbox', { name: 'URL de votre profil LinkedIn' })
    await urlField.fill('https://example.com')
    await page.getByRole('button', { name: 'Préparer la relecture' }).click()
    await page.getByText(/Saisissez l’adresse publique/).waitFor()
    assert.equal(importCalls, 0)
    await urlField.fill(linkedinUrl)
    await assertNoOverflowOrSeriousViolation(page)
    await page.getByRole('button', { name: 'Préparer la relecture' }).focus()
    await page.keyboard.press('Enter')
    await page.getByRole('heading', { name: 'Relire votre profil LinkedIn' }).waitFor()
    assert.equal(confirmCalls, 0)
    await page.getByRole('textbox', { name: 'Métier' }).fill('Architecte cloud et données')
    await assertNoOverflowOrSeriousViolation(page)
    await page.getByRole('button', { name: 'Confirmer et créer mon profil' }).click()
    await page.waitForURL(appUrl + detail)
    await page.getByRole('heading', { name: offer.title }).waitFor()
    await platformNav(page).getByRole('link', { name: 'Mon profil' }).click()
    await page.getByText('Architecte cloud et données', { exact: true }).waitFor()
    await page.getByText('Rust', { exact: true }).waitFor()
    assert.equal(importCalls, 1)
    assert.equal(confirmCalls, 1)
    assert.deepEqual(calls.completions, [])
    assert.deepEqual(calls.pageErrors, [])
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('un membre publie depuis son espace et retrouve son brouillon après une interruption', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  try {
    const calls = await mockAuth(page, { publicationError: true })
    await page.goto(`${appUrl}/login`)
    await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    await platformNav(page).getByRole('link', { name: 'Mes offres' }).click()
    await page.getByRole('link', { name: 'Publier une offre' }).click()
    const title = page.getByRole('textbox', { name: 'Titre du poste' })
    const jobTitle = 'Développeuse Vue dans une équipe produit'
    await title.fill(jobTitle)
    await platformNav(page).getByRole('link', { name: 'Annuaire' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.goto(`${appUrl}/offres/publier`)
    await page.getByText('Brouillon repris.').waitFor()
    assert.equal(await title.inputValue(), jobTitle)
    assert.ok((await title.boundingBox())?.height >= 44)
    await page.getByRole('textbox', { name: 'Nom de l’entreprise' }).fill('Entreprise Exemple')
    await page.getByRole('radio', { name: 'Emploi', exact: true }).tap()
    assert.equal(await page.getByRole('radio', { name: 'Emploi', exact: true }).getAttribute('aria-checked'), 'true')
    await page.getByRole('textbox', { name: 'Ville / Pays' }).fill('Douala')
    await page.getByRole('textbox', { name: 'Description du poste' }).fill('Développer des interfaces accessibles au sein d’une équipe produit locale.')
    await page.getByRole('textbox', { name: 'Adresse e-mail de candidature' }).fill('emplois@example.invalid')
    const publish = page.getByRole('button', { name: 'Publier l’offre' })
    await publish.click()
    await page.getByRole('alert').getByText(/Votre saisie est conservée/).waitFor()
    await page.reload()
    await page.getByText('Brouillon repris.').waitFor()
    assert.equal(await title.inputValue(), jobTitle)
    await publish.click()
    await page.getByText('Votre offre est publiée.', { exact: true }).waitFor()
    assert.equal(calls.publications.length, 2)
    assert.equal(calls.publications[0].id, calls.publications[1].id)
    await page.waitForFunction(() => document.activeElement?.id === 'job-offer-published')
    assert.equal(await page.evaluate(() => Object.keys(sessionStorage).some(key => key.startsWith('manzi:job-offer-draft:'))), false)
    await assertNoOverflowOrSeriousViolation(page)
    await page.getByRole('link', { name: 'Voir mon offre' }).click()
    await page.getByRole('heading', { level: 1, name: jobTitle }).waitFor()
    await page.getByRole('link', { name: 'Retour à mes offres' }).click()
    await page.getByRole('heading', { level: 1, name: 'Mes offres' }).waitFor()
    const publishedOffer = page.getByRole('link', { name: `Voir l’offre : ${jobTitle}` })
    await publishedOffer.waitFor()
    assert.equal(await publishedOffer.count(), 1)
  }
  finally { await page.close() }
}, { timeout: 90_000 })

test('Mon profil permet de corriger ses informations puis de retrouver le résultat', async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  try {
    const calls = await mockAuth(page)
    await page.goto(`${appUrl}/profil`)
    await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
    await page.getByRole('heading', { level: 1, name: 'Mon profil' }).waitFor()
    await page.getByRole('button', { name: 'Modifier le profil' }).click()
    await page.getByRole('textbox', { name: 'Métier' }).fill('Architecte de données')
    await page.getByRole('button', { name: 'Enregistrer' }).click()
    await page.getByText('Votre profil a été mis à jour.', { exact: true }).waitFor()
    assert.deepEqual(calls.profileEdits, [{ headline: 'Architecte de données' }])
    await page.reload()
    await page.getByText('Architecte de données', { exact: true }).waitFor()
  }
  finally { await page.close() }
}, { timeout: 45_000 })

test('F-003 : un premier accès crée le profil en étapes, au clavier et à 320px', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 800 } })
  try {
    const options = { saveError: true }
    const calls = await signInToOnboarding(page, options)
    await assertNoOverflowOrSeriousViolation(page)

    // Rôle : continuer sans choix est refusé, puis sélection au clavier.
    await page.getByRole('button', { name: 'Continuer' }).click()
    await page.getByText('Choisissez votre rôle.').waitFor()
    await page.getByRole('radio', { name: /Je souhaite devenir mentor/ }).focus()
    await page.keyboard.press('Space')
    await page.getByRole('button', { name: 'Continuer' }).click()
    await page.getByRole('button', { name: 'Remplir le formulaire' }).click()

    // Identité : nom repris de LinkedIn.
    await page.getByRole('heading', { name: 'Identité' }).waitFor()
    assert.equal(await page.getByRole('textbox', { name: /Nom/ }).inputValue(), 'Membre Test')
    await page.waitForURL(/etape=identite/)
    await page.getByRole('button', { name: 'Continuer' }).click()

    // Parcours : champs requis validés avant de continuer.
    await page.getByRole('heading', { name: 'Parcours' }).waitFor()
    await page.getByRole('button', { name: 'Continuer vers les compétences' }).click()
    await page.getByText(/Indiquez votre métier/).waitFor()
    await page.getByRole('textbox', { name: /Métier/ }).fill('Architecte cloud')
    await page.getByRole('spinbutton', { name: /Années d’expérience/ }).fill('8')
    await page.getByRole('textbox', { name: /Entreprise ou école/ }).fill('Mongulu')
    await page.getByRole('textbox', { name: /Profil LinkedIn/ }).fill('https://www.linkedin.com/in/membre-test')
    await assertNoOverflowOrSeriousViolation(page)
    await page.getByRole('button', { name: 'Continuer vers les compétences' }).click()

    // Expertise : premier enregistrement en échec, réponses conservées, puis succès.
    await page.getByRole('heading', { name: 'Compétences et technologies' }).waitFor()
    await page.getByRole('button', { name: 'Passer cette étape' }).waitFor()
    const skills = page.getByRole('searchbox', { name: 'Rechercher une technologie' })
    await skills.fill('Docker')
    await page.getByRole('checkbox', { name: 'Docker', exact: true }).press('Space')
    await skills.fill('TypeScript')
    await page.getByRole('checkbox', { name: 'TypeScript', exact: true }).click()
    await assertNoOverflowOrSeriousViolation(page)
    await page.getByRole('button', { name: 'Finaliser mon profil' }).click()
    await page.getByRole('alert').getByText(/Vos réponses sont conservées/).waitFor()
    assert.doesNotMatch(await page.locator('main').textContent(), /private-database-detail/)
    await page.getByRole('button', { name: 'Finaliser mon profil' }).click()

    await page.waitForURL(`${appUrl}/annuaire`)
    await page.getByRole('heading', { name: 'Annuaire', exact: true }).waitFor()
    await platformNav(page).getByRole('link', { name: 'Mon profil' }).click()
    await page.getByRole('heading', { level: 1, name: 'Mon profil' }).waitFor()
    await page.getByText('Architecte cloud').waitFor()
    await page.getByText('Docker').waitFor()
    assert.equal(calls.completions.length, 2)
    assert.deepEqual(calls.completions[1], {
      p_role: 'mentor', p_display_name: 'Membre Test', p_headline: 'Architecte cloud', p_company_or_school: 'Mongulu',
      p_years_of_experience: 8, p_linkedin_url: 'https://www.linkedin.com/in/membre-test', p_skills: ['docker', 'typescript'],
    })

    assert.deepEqual(calls.pageErrors, [])
    // Un profil complet ne revient pas sur le parcours.
    await page.goto(`${appUrl}/onboarding`)
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.getByRole('heading', { name: 'Annuaire', exact: true }).waitFor()
  }
  finally { await page.close() }
}, { timeout: 90_000 })

test('F-003 : le brouillon survit au rechargement et une étape non atteinte est refusée', async () => {
  const page = await browser.newPage()
  try {
    await page.route(`${appUrl}/api/profile/linkedin`, route => route.fulfill({ json: { enabled: true } }))
    await signInToOnboarding(page)
    await page.goto(`${appUrl}/onboarding?etape=expertise`)
    await page.getByRole('heading', { name: 'Comment souhaitez-vous utiliser Manzi-mfa ?' }).waitFor()
    await page.getByRole('radio', { name: /Je cherche un mentor/ }).click()
    await page.getByRole('button', { name: 'Continuer' }).click()
    await page.getByRole('button', { name: 'Remplir le formulaire' }).click()
    await page.getByRole('textbox', { name: /Nom/ }).fill('Awa Test')
    await page.getByRole('button', { name: 'Continuer' }).click()
    await page.getByRole('heading', { name: 'Parcours' }).waitFor()
    await page.waitForURL(/etape=parcours/)
    await page.goto(`${appUrl}/onboarding`)
    await page.getByRole('heading', { name: 'Parcours' }).waitFor()
    // La reprise et le retour conservent le brouillon et le choix du rôle.
    await page.getByRole('button', { name: 'Retour' }).click()
    await page.getByRole('heading', { name: 'Identité' }).waitFor()
    assert.equal(await page.getByRole('textbox', { name: /Nom/ }).inputValue(), 'Awa Test')
    await page.getByRole('button', { name: 'Retour' }).click()
    await page.getByRole('button', { name: 'Remplir le formulaire' }).waitFor()
    await page.getByRole('button', { name: 'Retour' }).click()
    await page.getByRole('heading', { name: 'Comment souhaitez-vous utiliser Manzi-mfa ?' }).waitFor()
    assert.equal(await page.getByRole('radio', { name: /Je cherche un mentor/ }).getAttribute('aria-checked'), 'true')
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('la vitrine livre son contenu SEO en SSR et la plateforme une SPA', async () => {
  const response = await fetch(vitrineUrl)
  const html = await response.text()
  assert.match(html, /<h1[^>]*>\s*Trouvez le mentor tech qui vous aidera à avancer/)
  assert.match(html, /name="description"/)
  assert.match(html, /Accélérez votre carrière grâce à des échanges/)
  assert.match(html, new RegExp(`href="${appUrl}/login"`))

  const appResponse = await fetch(`${appUrl}/login`)
  assert.equal(appResponse.status, 200)
  assert.match(appResponse.headers.get('x-robots-tag') ?? '', /noindex/)
  assert.doesNotMatch(await appResponse.text(), /Continuer avec LinkedIn/)

  for (const url of [vitrineUrl, appUrl]) {
    const logo = await fetch(`${url}/logo.png`)
    assert.equal(logo.status, 200)
    assert.match(logo.headers.get('content-type') ?? '', /image\/png/)
  }
})

test('le lien de connexion ouvre la plateforme dans le même onglet puis permet de revenir', async () => {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(vitrineUrl)
    const login = page.getByRole('link', { name: 'Se connecter', exact: true })
    assert.equal(await login.getAttribute('href'), `${appUrl}/login`)
    assert.notEqual(await login.getAttribute('target'), '_blank')
    await login.click()
    await page.waitForURL(`${appUrl}/login`)
    await page.getByRole('heading', { name: 'Bienvenue', exact: true }).waitFor()
    assert.match(await page.title(), /Se connecter — Manzi-mfa/)
    await page.getByRole('link', { name: 'Retour au site' }).click()
    await page.waitForURL(`${vitrineUrl}/`)
    await page.getByRole('heading', { name: 'Trouvez le mentor tech qui vous aidera à avancer' }).waitFor()
    assert.deepEqual(errors, [])
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('la racine de la plateforme redirige vers login', async () => {
  const page = await browser.newPage()
  try {
    await page.goto(appUrl)
    await page.waitForURL(`${appUrl}/login`)
    await page.getByRole('heading', { name: 'Bienvenue', exact: true }).waitFor()
  }
  finally { await page.close() }
}, { timeout: 30_000 })

test('la confidentialité est accessible sur la vitrine, en SSR et à 320px', async () => {
  const response = await fetch(`${vitrineUrl}/confidentialite`)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /<h1[^>]*>\s*Politique de confidentialité/)
  assert.match(html, /mailto:collectif@mongulu.cm/)
  assert.doesNotMatch(html, /Notes de maintenance du document/)

  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(vitrineUrl)
    const link = page.locator('footer').getByRole('link', { name: 'Politique de confidentialité' })
    await link.focus()
    await page.keyboard.press('Enter')
    await page.waitForURL(`${vitrineUrl}/confidentialite`)
    assert.match(await page.title(), /Politique de confidentialité — Manzi-mfa/)
    assert.equal(await page.locator('article h2').count(), 13)

    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.reload()
      await page.getByRole('heading', { level: 1 }).waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false)
      await page.addScriptTag({ content: axe.source })
      const violations = await page.evaluate(async () => {
        const results = await window.axe.run()
        return results.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id)
      })
      assert.deepEqual(violations, [])
    }
    await page.getByRole('link', { name: 'Retour à l’accueil' }).click()
    await page.waitForURL(`${vitrineUrl}/`)
    await page.goto(`${appUrl}/login`)
    assert.equal(await page.locator('footer a[href="/confidentialite"]').count(), 0)
    assert.deepEqual(errors, [])
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('la vitrine présente les ressources d’entretien externes en SSR', async () => {
  const response = await fetch(`${vitrineUrl}/ressources`)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /<h1[^>]*>\s*Ressources pour préparer vos entretiens/)
  assert.match(html, /Ils ne font pas partie de Manzi-mfa, qui ne génère pas d’entretiens par IA/)
  assert.equal(html.match(/<article[^>]*aria-labelledby="resource-/g)?.length, 9)

  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  try {
    await page.goto(vitrineUrl)
    await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Ressources', exact: true }).click()
    await page.waitForURL(`${vitrineUrl}/ressources`)
    assert.match(await page.title(), /Ressources pour préparer vos entretiens — Manzi-mfa/)
    const external = page.getByRole('link', { name: 'Consulter la ressource : Exercism sur exercism.org (site externe, nouvel onglet)' })
    assert.equal(await external.getAttribute('href'), 'https://exercism.org/')
    assert.equal(await external.getAttribute('target'), '_blank')
    assert.match(await external.getAttribute('rel'), /noopener/)
    assert.match(await external.getAttribute('rel'), /noreferrer/)
    assert.equal(await page.getByRole('link', { name: /\(site externe, nouvel onglet\)$/ }).count(), 9)
    assert.equal(await page.getByText('Ressource externe', { exact: true }).count(), 9)
    assert.match(await page.getByRole('link', { name: 'Signaler un lien cassé' }).getAttribute('href'), /^mailto:collectif@mongulu\.cm\?subject=/)

    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.reload()
      await page.getByRole('heading', { level: 1 }).waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false)
      assertTouchTarget(await external.boundingBox())
      await page.addScriptTag({ content: axe.source })
      const violations = await page.evaluate(async () => {
        const results = await window.axe.run()
        return results.violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => v.id)
      })
      assert.deepEqual(violations, [])
    }
    await page.goto(vitrineUrl)
    const footerLink = page.locator('footer').getByRole('link', { name: 'Ressources d’entretien' })
    await footerLink.focus()
    await page.keyboard.press('Enter')
    await page.waitForURL(`${vitrineUrl}/ressources`)
    assert.deepEqual(errors, [])
  }
  finally { await page.close() }
}, { timeout: 60_000 })

function assertTouchTarget(bounds) {
  assert.ok(bounds, 'L’élément doit être visible et dimensionné')
  assert.ok(bounds.width >= 44 && bounds.height >= 44)
}

async function assertLoginActionsAndAccessibility(page) {
  assert.equal(await page.getByRole('button', { name: /^Continuer avec/ }).count(), 1, 'LinkedIn reste le seul fournisseur proposé')
  const connect = page.getByRole('button', { name: 'Continuer avec LinkedIn' })
  const bounds = await connect.boundingBox()
  assertTouchTarget(bounds)
  const privacy = page.getByRole('link', { name: 'Confidentialité', exact: true })
  assert.equal(await privacy.getAttribute('href'), `${vitrineUrl}/confidentialite`)
  assert.equal(await page.getByRole('link', { name: 'Aide', exact: true }).getAttribute('href'), 'mailto:collectif@mongulu.cm')
  await page.addScriptTag({ content: axe.source })
  const violations = await page.evaluate(async () => (await window.axe.run()).violations
    .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ html: n.html, summary: n.failureSummary })) })))
  assert.deepEqual(violations, [])
}

test('les deux sites restent utilisables au clavier, à 320px et sur desktop', async () => {
  const page = await browser.newPage()
  try {
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      for (const url of [vitrineUrl, `${appUrl}/login`]) {
        await page.goto(url)
        await page.locator('h1').waitFor()
        await page.keyboard.press('Tab')
        assert.equal(await page.locator(':focus').textContent(), 'Aller au contenu')
        assert.equal(await page.locator(':focus').evaluate(el => getComputedStyle(el).outlineStyle), 'solid')
        await page.keyboard.press('Enter')
        assert.equal(await page.locator(':focus').getAttribute('id'), 'main-content')
        const measurements = await page.evaluate(() => ({
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          brand: document.querySelector('header a').getBoundingClientRect().height,
          primary: getComputedStyle(document.documentElement).getPropertyValue('--ui-primary').trim(),
        }))
        assert.equal(measurements.overflow, false)
        assert.ok(measurements.brand >= 44)
        assert.equal(measurements.primary.toLowerCase(), '#576f1f')
        if (url === `${appUrl}/login`) {
          await assertLoginActionsAndAccessibility(page)
        }
      }
      await page.goto(vitrineUrl)
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      await page.keyboard.press('Tab')
      assert.equal((await page.locator(':focus').textContent()).trim(), 'Ressources')
      assertTouchTarget(await page.locator(':focus').boundingBox())
      await page.keyboard.press('Tab')
      assert.equal(await page.locator(':focus').textContent(), 'Se connecter')
      const bounds = await page.locator(':focus').boundingBox()
      assertTouchTarget(bounds)
    }
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('la landing page vitrine rend ses sections en SSR sans JavaScript', async () => {
  const response = await fetch(vitrineUrl)
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /<h1[^>]*>\s*Trouvez le mentor tech qui vous aidera à avancer/)
  for (const title of ['Comment ça marche \\?', 'Mentors à la une', 'Une communauté engagée et gratuite']) {
    assert.match(html, new RegExp(`<h2[^>]*>\\s*${title}`), `Titre manquant dans le HTML SSR : ${title}`)
  }
  for (const name of ['Aïcha', 'Patrick', 'Emmanuel', 'Sarah']) {
    assert.ok(html.includes(name), `Mentor manquant dans le HTML SSR : ${name}`)
  }
})

test('la landing page vitrine est accessible et sans débordement à 320px et 1280px', async () => {
  const page = await browser.newPage()
  try {
    for (const width of [320, 1280]) {
      await page.setViewportSize({ width, height: 900 })
      await page.goto(vitrineUrl)
      await page.getByRole('heading', { name: 'Trouvez le mentor tech qui vous aidera à avancer' }).waitFor()
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false)
      await page.addScriptTag({ content: axe.source })
      const violations = await page.evaluate(async () => (await window.axe.run()).violations
        .filter(v => ['serious', 'critical'].includes(v.impact)).map(v => ({ id: v.id, nodes: v.nodes.map(n => ({ html: n.html, summary: n.failureSummary })) })))
      assert.deepEqual(violations, [])
    }
  }
  finally { await page.close() }
}, { timeout: 60_000 })

test('le CTA de la landing page redirige vers la connexion de la plateforme', async () => {
  const page = await browser.newPage()
  try {
    await page.goto(vitrineUrl)
    const cta = page.getByRole('link', { name: 'Trouver un mentor', exact: true })
    assert.equal(await cta.getAttribute('href'), `${appUrl}/login`)
    await cta.click()
    await page.waitForURL(`${appUrl}/login`)
  }
  finally { await page.close() }
}, { timeout: 30_000 })

test('les cartes illustratives annoncent la connexion sans promettre un profil individuel', async () => {
  const page = await browser.newPage()
  try {
    await page.goto(vitrineUrl)
    const section = page.locator('.featured-mentors-section')
    await section.getByText(/illustrati|fictif|exemple/i).first().waitFor()
    assert.equal(await section.getByRole('link', { name: /Voir profil|Voir le profil/ }).count(), 0)
    const entry = section.locator('article').first().getByRole('link', { name: 'Accéder à l’application', exact: true })
    assert.equal(await entry.getAttribute('href'), `${appUrl}/login`)
    await entry.click()
    await page.waitForURL(`${appUrl}/login`)
  }
  finally { await page.close() }
}, { timeout: 30_000 })

const responsiveViewports = [
  { width: 320, height: 568 }, { width: 390, height: 844 },
  { width: 640, height: 960 }, { width: 1024, height: 768 },
  { width: 1280, height: 900 }, { width: 844, height: 390 },
]

async function assertResponsiveContent(page) {
  const outside = await page.locator('main h1, main h2, main h3, main p, main img, main blockquote, main dd, a, button')
    .evaluateAll(elements => elements.filter((element) => {
      const box = element.getBoundingClientRect()
      return box.width > 0 && box.height > 0 && (box.left < -1 || box.right > innerWidth + 1)
    }).map(element => element.outerHTML.slice(0, 180)))
  assert.deepEqual(outside, [], 'Le contenu et les actions restent dans le viewport')
  for (const action of await page.locator('header a, main a, main button, footer nav a').all()) {
    if (await action.isVisible()) assertTouchTarget(await action.boundingBox())
  }
}

test('les contenus et actions restent accessibles aux formats de référence et en paysage', async () => {
  const page = await browser.newPage()
  try {
    for (const viewport of responsiveViewports) {
      await page.setViewportSize(viewport)
      for (const url of [vitrineUrl, `${appUrl}/login`]) {
        await page.goto(url)
        await page.locator('h1').waitFor()
        await assertResponsiveContent(page)
      }
    }
  }
  finally { await page.close() }
}, { timeout: 90_000 })

test('un parcours tactile permet de réessayer, lire un profil long et se déconnecter', async () => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })
  const page = await context.newPage()
  try {
    const options = { authorizationError: true, profileError: true, profileName: 'Un membre du collectif avec un nom particulièrement long et plusieurs prénoms', email: 'une.adresse.particulierement.longue.pour.verifier.le.retoursurmobile@example.invalid' }
    await mockAuth(page, options)
    await page.goto(`${appUrl}/login`)
    const connect = page.getByRole('button', { name: 'Continuer avec LinkedIn' })
    await connect.tap()
    await page.getByRole('alert').getByText(/La connexion a échoué/).waitFor()
    options.authorizationError = false
    await connect.tap()
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.getByRole('alert').getByText(/Impossible de charger votre profil/).waitFor()
    options.profileError = false
    await page.getByRole('button', { name: 'Réessayer' }).tap()
    await platformNav(page).getByRole('link', { name: 'Mon profil' }).tap()
    await page.getByRole('heading', { level: 1, name: 'Mon profil' }).waitFor()
    await page.getByText(options.profileName, { exact: true }).last().waitFor()
    await page.getByText(options.email, { exact: true }).waitFor()
    for (const viewport of responsiveViewports) {
      await page.setViewportSize(viewport)
      await assertResponsiveContent(page)
    }
    await page.getByRole('button', { name: 'Menu du compte' }).tap()
    await page.getByRole('menuitem', { name: 'Se déconnecter' }).tap()
    await page.waitForURL(`${appUrl}/login`)
    await page.goto(appUrl)
    await page.waitForURL(`${appUrl}/login`)
  }
  finally { await context.close() }
}, { timeout: 60_000 })

test('le bouton d’installation dans l’espace connecté gère un refus puis une nouvelle proposition', async () => {
  const page = await browser.newPage({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' })
  try {
    await mockAuth(page)
    await page.goto(`${appUrl}/login`)
    await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).click()
    await page.waitForURL(`${appUrl}/annuaire`)
    await page.getByRole('button', { name: 'Installer l’application' }).waitFor()
    assert.equal(await page.evaluate(() => {
      window.installCalls = 0
      const event = new Event('beforeinstallprompt', { cancelable: true })
      event.prompt = async () => {
        window.installCalls++
      }
      event.userChoice = new Promise((resolve) => {
        window.finishInstall = resolve
      })
      window.dispatchEvent(event)
      return event.defaultPrevented
    }), true)
    const button = page.getByRole('button', { name: 'Installer l’application' })
    await button.click()
    assert.equal(await button.isDisabled(), true)
    assert.equal(await page.evaluate(() => window.installCalls), 1)
    await page.evaluate(() => window.finishInstall({ outcome: 'dismissed' }))
    await page.waitForFunction(() => !document.querySelector('button[aria-busy="true"]'))
    await page.getByRole('status').getByText(/Dans Chrome sur Android/).waitFor()
    assert.equal(await page.evaluate(() => window.installCalls), 1, 'Une proposition consommée ne doit pas être réutilisée')
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      event.prompt = async () => {
        window.installCalls++
      }
      event.userChoice = Promise.resolve({ outcome: 'accepted' })
      window.dispatchEvent(event)
    })
    await button.click()
    assert.equal(await page.evaluate(() => window.installCalls), 2)
    assert.equal(await button.isVisible(), true, 'L’acceptation seule ne prouve pas la fin de l’installation')
    await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')))
    await button.waitFor({ state: 'detached' })
  }
  finally { await page.close() }
}, { timeout: 30_000 })

test('une erreur d’installation propose toujours l’aide du navigateur', async () => {
  const page = await browser.newPage({ userAgent: 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36' })
  try {
    await page.goto(`${appUrl}/login`)
    const button = page.getByRole('button', { name: 'Installer l’application' })
    await button.waitFor()
    await page.evaluate(() => {
      const event = new Event('beforeinstallprompt', { cancelable: true })
      event.prompt = async () => {
        throw new Error('installation refusée par le navigateur')
      }
      event.userChoice = Promise.resolve({ outcome: 'dismissed' })
      window.dispatchEvent(event)
    })
    await button.click()
    await page.getByRole('alert').getByText(/Le navigateur n’a pas ouvert l’installation/).waitFor()
    assert.equal(await button.isEnabled(), true)
    await page.getByRole('status').getByText(/Dans Chrome sur Android/).waitFor()
  }
  finally { await page.close() }
}, { timeout: 30_000 })

for (const platform of [
  { name: 'Safari iPhone', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1', help: /Dans Safari, touchez Partager/, documentationHost: 'support.apple.com', documentationBrowser: 'Safari', documentationUrl: 'https://support.apple.com/fr-fr/guide/iphone/iphea86e5236/ios' },
  { name: 'Chrome iPhone', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 CriOS/130.0 Mobile/15E148 Safari/604.1', help: /Dans Chrome sur iPhone ou iPad/, documentationHost: 'support.google.com', documentationBrowser: 'Chrome', documentationUrl: 'https://support.google.com/chrome/answer/9658361?hl=fr&co=GENIE.Platform%3DiOS' },
  { name: 'Firefox iPhone', userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 FxiOS/130.0 Mobile/15E148 Safari/605.1.15', help: /Dans Firefox sur iPhone ou iPad/, documentationHost: 'support.mozilla.org', documentationBrowser: 'Firefox', documentationUrl: 'https://support.mozilla.org/en-US/kb/add-website-shortcut-your-home-screen-ios' },
  { name: 'Firefox Android', userAgent: 'Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0', help: /Dans Firefox sur Android, ouvrez le menu/, documentationHost: 'support.mozilla.org', documentationBrowser: 'Firefox', documentationUrl: 'https://support.mozilla.org/en-US/kb/use-web-apps-firefox-android' },
  { name: 'Chrome Android', userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36', help: /Dans Chrome sur Android/, documentationHost: 'support.google.com', documentationBrowser: 'Chrome', documentationUrl: 'https://support.google.com/chrome/answer/9658361?hl=fr&co=GENIE.Platform%3DAndroid' },
  { name: 'Edge Android', userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36 EdgA/130.0', help: /Ouvrez cette page dans Chrome sur Android/, documentationHost: 'support.google.com', documentationBrowser: 'Chrome', documentationUrl: 'https://support.google.com/chrome/answer/9658361?hl=fr&co=GENIE.Platform%3DAndroid' },
  { name: 'Samsung Internet', userAgent: 'Mozilla/5.0 (Linux; Android 14) SamsungBrowser/26.0 Chrome/130.0 Mobile Safari/537.36', help: /Ouvrez cette page dans Chrome sur Android/, documentationHost: 'support.google.com', documentationBrowser: 'Chrome', documentationUrl: 'https://support.google.com/chrome/answer/9658361?hl=fr&co=GENIE.Platform%3DAndroid' },
  { name: 'Opera Android', userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36 OPR/85.0', help: /Ouvrez cette page dans Chrome sur Android/, documentationHost: 'support.google.com', documentationBrowser: 'Chrome', documentationUrl: 'https://support.google.com/chrome/answer/9658361?hl=fr&co=GENIE.Platform%3DAndroid' },
  { name: 'navigateur Android inconnu', userAgent: 'UnknownBrowser Android 14', help: /Ouvrez cette page dans Chrome sur Android/, documentationHost: 'support.google.com', documentationBrowser: 'Chrome', documentationUrl: 'https://support.google.com/chrome/answer/9658361?hl=fr&co=GENIE.Platform%3DAndroid' },
  { name: 'Chrome desktop', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0 Safari/537.36', hidden: true },
  { name: 'Firefox desktop', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:130.0) Gecko/20100101 Firefox/130.0', hidden: true },
  { name: 'Safari desktop', userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Version/17.0 Safari/605.1.15', hidden: true },
  { name: 'application installée', userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36', standalone: true },
]) {
  test(`installation : ${platform.name}`, async () => {
    const context = await browser.newContext({ userAgent: platform.userAgent, viewport: { width: 320, height: 568 }, hasTouch: true })
    if (platform.standalone) {
      await context.addInitScript(() => {
        const original = window.matchMedia.bind(window)
        window.matchMedia = query => query === '(display-mode: standalone)'
          ? { ...original(query), matches: true, addEventListener() {}, removeEventListener() {} }
          : original(query)
      })
    }
    const page = await context.newPage()
    try {
      await page.goto(`${appUrl}/login`)
      await page.getByRole('button', { name: 'Continuer avec LinkedIn' }).waitFor()
      const button = page.getByRole('button', { name: 'Installer l’application' })
      if (platform.standalone || platform.hidden) assert.equal(await button.count(), 0)
      else {
        await button.tap()
        await page.getByRole('status').getByText(platform.help).waitFor()
        const documentation = page.getByRole('link', { name: /Consulter la procédure officielle/ })
        const documentationUrl = new URL(await documentation.getAttribute('href'))
        assert.equal(documentationUrl.protocol, 'https:')
        assert.equal(documentationUrl.hostname, platform.documentationHost)
        assert.equal(await documentation.getAttribute('href'), platform.documentationUrl)
        assert.equal(await documentation.getAttribute('aria-label'), `Consulter la procédure officielle d’installation depuis ${platform.documentationBrowser}`)
        const bounds = await button.boundingBox()
        assert.ok(bounds.height >= 44 && bounds.x >= 0 && bounds.x + bounds.width <= 320)
        const violations = await page.evaluate(async (source) => {
          eval(source)
          const result = await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] } })
          return result.violations.filter(v => ['serious', 'critical'].includes(v.impact))
        }, axe.source)
        assert.deepEqual(violations, [])
      }
    }
    finally { await context.close() }
  }, { timeout: 30_000 })
}

test('une adresse FTP propose un contact explicite sur tous les liens applicatifs', async () => {
  // Nuxt verrouille un serveur de développement par application : ce dernier
  // scénario redémarre la vitrine avec une configuration volontairement invalide.
  const vitrineServer = servers.find(server => server.spawnargs.includes('apps/vitrine'))
  const stopped = new Promise(resolve => vitrineServer.once('exit', resolve))
  vitrineServer.kill('SIGTERM')
  await stopped
  await startServer('vitrine', 3100, { NUXT_PUBLIC_APP_URL: 'ftp://app.example.com' })
  const page = await browser.newPage()
  try {
    await page.goto(vitrineUrl)
    await page.getByText(/L'accès direct est momentanément indisponible/).waitFor()
    const contacts = page.getByRole('link', { name: 'Nous contacter', exact: true })
    assert.ok(await contacts.count() > 0)
    for (const contact of await contacts.all()) {
      assert.match(await contact.getAttribute('href'), /^mailto:collectif@mongulu\.cm\?/)
    }
    assert.equal(await page.locator('a[href^="ftp:"]').count(), 0)
    assert.equal(await page.getByRole('link', { name: /Se connecter|Devenir mentor|Trouver un mentor|Accéder à l’application/ }).count(), 0)
  }
  finally { await page.close() }
}, { timeout: 150_000 })
