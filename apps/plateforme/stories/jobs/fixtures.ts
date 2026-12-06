import type { JobOffer } from '../../app/utils/job-board'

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
    created_at: '2026-12-01T09:00:00Z',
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
    created_at: '2026-11-28T09:00:00Z',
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
    created_at: '2026-11-20T09:00:00Z',
  },
]
