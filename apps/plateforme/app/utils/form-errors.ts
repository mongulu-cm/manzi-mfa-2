import type { FormError, FormValidationError } from '@nuxt/ui'

export function toFormErrors(errors: Record<string, string>): FormError[] {
  return Object.entries(errors).map(([name, message]) => ({ name, message }))
}

export function focusFirstFormError({ errors }: FormValidationError) {
  const id = errors.find(error => error.id)?.id
  const field = id ? document.getElementById(id) : null
  const control = field?.querySelector<HTMLElement>('[role="radio"], input, button') ?? field
  control?.focus()
}
