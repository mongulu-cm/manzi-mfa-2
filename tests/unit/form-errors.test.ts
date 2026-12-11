import { afterEach, expect, it, vi } from 'vitest'
import { focusFirstFormError, toFormErrors } from '../../apps/plateforme/app/utils/form-errors'

afterEach(() => vi.unstubAllGlobals())

it('convertit les messages par champ pour Nuxt UI', () => {
  expect(toFormErrors({ role: 'Choisissez un rôle.', displayName: 'Indiquez votre nom.' })).toEqual([
    { name: 'role', message: 'Choisissez un rôle.' },
    { name: 'displayName', message: 'Indiquez votre nom.' },
  ])
})

it('place le focus sur le premier contrôle invalide identifié, même dans un groupe', () => {
  const focus = vi.fn()
  const querySelector = vi.fn().mockReturnValueOnce({ focus }).mockReturnValueOnce(null)
  const fieldFocus = vi.fn()
  const getElementById = vi.fn().mockReturnValue({ querySelector, focus: fieldFocus })
  vi.stubGlobal('document', { getElementById })

  focusFirstFormError({ errors: [{ message: 'Erreur générale' }, { id: 'role', message: 'Requis' }] })
  expect(getElementById).toHaveBeenCalledWith('role')
  expect(querySelector).toHaveBeenCalledWith('[role="radio"], input, button')
  expect(focus).toHaveBeenCalledOnce()
  expect(fieldFocus).not.toHaveBeenCalled()

  focusFirstFormError({ errors: [{ id: 'display-name', message: 'Requis' }] })
  expect(getElementById).toHaveBeenCalledWith('display-name')
  expect(fieldFocus).toHaveBeenCalledOnce()
})
