import { Directive, ElementRef, forwardRef, inject } from '@angular/core'
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms'

const TEMPLATE = '____-__-__'
const DIGITS = 8

function format(digits: string) {
  let next = 0
  return [...TEMPLATE]
    .map((char) => {
      if (char !== '_') {
        return char
      }
      return digits[next++] ?? '_'
    })
    .join('')
}

function caretAfter(digits: string) {
  if (digits.length === 0) {
    return 0
  }
  let seen = 0
  for (let i = 0; i < TEMPLATE.length; i++) {
    if (TEMPLATE[i] === '_') {
      seen++
      if (seen === digits.length) {
        const next = i + 1
        return TEMPLATE[next] === '-' ? next + 1 : next
      }
    }
  }
  return TEMPLATE.length
}

@Directive({
  selector: 'input[daDateMask]',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => DateMask),
      multi: true,
    },
  ],
  host: {
    inputmode: 'numeric',
    autocomplete: 'off',
    '(keydown)': 'onKeydown($event)',
    '(paste)': 'onPaste($event)',
    '(focus)': 'render()',
    '(blur)': 'onBlur()',
  },
})
export class DateMask implements ControlValueAccessor {
  private readonly input: HTMLInputElement = inject(ElementRef).nativeElement
  private digits = ''
  private onChange?: (value: string) => void
  private onTouched?: () => void

  writeValue(value: unknown) {
    this.digits = String(value ?? '')
      .replace(/\D/g, '')
      .slice(0, DIGITS)
    this.render()
  }

  registerOnChange(fn: (value: string) => void) {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn
  }

  protected onKeydown(event: KeyboardEvent) {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return
    }
    if (event.key === 'Backspace') {
      event.preventDefault()
      this.update(this.allSelected() ? '' : this.digits.slice(0, -1))
      return
    }
    if (event.key.length !== 1) {
      return
    }
    event.preventDefault()
    if (!/\d/.test(event.key)) {
      return
    }
    const base = this.allSelected() ? '' : this.digits
    if (base.length < DIGITS) {
      this.update(base + event.key)
    }
  }

  protected onPaste(event: ClipboardEvent) {
    event.preventDefault()
    const pasted = (event.clipboardData?.getData('text') ?? '').replace(
      /\D/g,
      ''
    )
    const base = this.allSelected() ? '' : this.digits
    this.update((base + pasted).slice(0, DIGITS))
  }

  protected onBlur() {
    if (this.digits.length < DIGITS && this.digits.length > 0) {
      this.update('')
    }
    this.render()
    this.onTouched?.()
  }

  protected render() {
    const focused = this.input.ownerDocument.activeElement === this.input
    if (this.digits === '' && !focused) {
      this.input.value = ''
      return
    }
    this.input.value = format(this.digits)
    if (focused) {
      const caret = caretAfter(this.digits)
      this.input.setSelectionRange(caret, caret)
    }
  }

  private update(digits: string) {
    this.digits = digits
    this.render()
    this.onChange?.(digits === '' ? '' : format(digits))
  }

  private allSelected() {
    const { selectionStart, selectionEnd, value } = this.input
    return (
      value.length > 0 && selectionStart === 0 && selectionEnd === value.length
    )
  }
}
