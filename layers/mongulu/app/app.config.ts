const controlOutline = 'text-highlighted bg-white ring ring-inset ring-(--mongulu-control-border)'
const textField = {
  slots: { base: 'min-h-11 placeholder:text-muted' },
  variants: { variant: { outline: controlOutline } },
}

export default defineAppConfig({
  ui: {
    colors: {
      primary: 'forest',
      success: 'forest',
      neutral: 'stone',
    },
    alert: {
      compoundVariants: [
        { color: 'error', variant: 'soft', class: { title: 'text-default', description: 'text-default' } },
        { color: 'success', variant: 'soft', class: { title: 'text-default', description: 'text-default' } },
      ],
    },
    input: textField,
    inputNumber: textField,
    textarea: textField,
    selectMenu: {
      slots: { base: 'min-h-11', placeholder: 'text-muted' },
      variants: { variant: { outline: controlOutline } },
    },
    button: {
      slots: {
        base: 'min-h-11 rounded-full font-semibold',
        label: 'whitespace-normal',
      },
      variants: {
        size: {
          xl: { base: 'px-8 py-3 text-button' },
        },
      },
      compoundVariants: [
        { color: 'primary', variant: 'solid', class: 'hover:bg-(--mongulu-button-hover) active:bg-(--mongulu-button-active) text-white hover:text-white' },
      ],
      defaultVariants: { size: 'xl' },
    },
  },
})
