import type { JobOffer, OwnJobOffer } from '../../app/utils/job-board'

// Dates relatives : les stories affichent « Il y a 2 jours » quel que soit le jour d’exécution.
const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString()

export const jobOffers: JobOffer[] = [
  {
    id: '8f14e45f-ceea-4672-8b8b-1d2a4c0f9a11',
    type: 'emploi',
    title: 'Développeuse back-end Node.js',
    company: 'Entreprise Exemple',
    location: 'Douala',
    description: 'Vous rejoignez une équipe produit de six personnes.\nStack : Node.js, PostgreSQL, Docker.',
    apply_url: 'https://jobs.example.test/backend',
    apply_email: null,
    created_at: daysAgo(2),
  },
  {
    id: '2c9b6a1e-0d5f-4f3a-9b7e-3a1c2d4e5f60',
    type: 'stage',
    title: 'Stage DevOps de six mois',
    company: 'Startup Exemple',
    location: 'Yaoundé',
    description: 'Automatisation des déploiements et supervision.',
    apply_url: null,
    apply_email: 'stages@example.test',
    created_at: daysAgo(5),
  },
  {
    id: '6d7e8f90-1a2b-4c3d-8e9f-0a1b2c3d4e5f',
    type: 'alternance',
    title: 'Alternance data analyst',
    company: 'Association Exemple',
    location: 'Télétravail complet',
    description: 'Analyse de données et tableaux de bord.',
    apply_url: null,
    apply_email: null,
    created_at: daysAgo(1),
  },
]

export const ownJobOffers: OwnJobOffer[] = [
  { ...jobOffers[0]!, status: 'active' },
  { ...jobOffers[1]!, status: 'closed' },
  { ...jobOffers[2]!, status: 'withdrawn' },
]

export const longCompanyOffer = { ...jobOffers[0]!, company: 'Entreprise'.repeat(12).slice(0, 120) }
