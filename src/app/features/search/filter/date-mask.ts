import { Directive, ElementRef, forwardRef, inject } from '@angular/core'
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms'

const TEMPLATE = '____-__-__'
const DIGITS = 8

function digitsOf(text: string) {
  return text.replace(/\D/g, '')
}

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

function caretAfter(count: number) {
  let seen = 0
  for (let i = 0; i < TEMPLATE.length; i++) {
    if (TEMPLATE[i] === '_') {
      seen++
      if (seen === count) {
        return i + 1
      }
    }
  }
  return 0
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
    '(input)': 'onInput($event)',
    '(compositionend)': 'onInput($event)',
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
    this.digits = digitsOf(String(value ?? '')).slice(0, DIGITS)
    this.render()
  }

  registerOnChange(fn: (value: string) => void) {
    this.onChange = fn
  }

  registerOnTouched(fn: () => void) {
    this.onTouched = fn
  }

  // Typing, IME, dictation, Delete, cut, paste and drop all arrive here as
  // edited text: keep its digits in order and redraw the mask around them.
  protected onInput(event: Event) {
    if (event instanceof InputEvent && event.isComposing) {
      return
    }
    const { value, selectionStart } = this.input
    const before = digitsOf(value.slice(0, selectionStart ?? value.length))
    this.digits = digitsOf(value).slice(0, DIGITS)
    this.render(Math.min(before.length, this.digits.length))
    this.onChange?.(this.digits === '' ? '' : format(this.digits))
  }

  protected onBlur() {
    if (this.digits.length < DIGITS && this.digits.length > 0) {
      this.digits = ''
      this.onChange?.('')
    }
    this.render()
    this.onTouched?.()
  }

  protected render(caretDigits = this.digits.length) {
    const focused = this.input.ownerDocument.activeElement === this.input
    if (this.digits === '' && !focused) {
      this.input.value = ''
      return
    }
    this.input.value = format(this.digits)
    if (focused) {
      const caret = caretAfter(caretDigits)
      this.input.setSelectionRange(caret, caret)
    }
  }
}
