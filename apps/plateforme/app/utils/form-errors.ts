import type { FormError, FormValidationError } from '@nuxt/ui'

export function toFormErrors(errors: Record<string, string>): FormError[] {
  return Object.entries(errors).map(([name, message]) => ({ name, message }))
}

export function focusFirstFormError({ errors }: FormValidationError) {
  const [field] = errors
    .map(error => error.id ? document.getElementById(error.id) : null)
    .filter(element => element !== null)
    .sort((left, right) => left.compareDocumentPosition(right) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1)
  const control = field?.querySelector<HTMLElement>('[role="radio"], input, button') ?? field
  control?.focus()
}
