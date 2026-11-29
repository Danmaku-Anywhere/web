import { Component, signal } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { FormsModule } from '@angular/forms'
import { afterEach, describe, expect, it } from 'vitest'

import { DateMask } from './date-mask'

@Component({
  imports: [DateMask, FormsModule],
  template: `<input daDateMask placeholder="2025-01-01" [(ngModel)]="value" />`,
})
class Host {
  value = signal<string>('2025-11-28')
}

async function render() {
  TestBed.configureTestingModule({ imports: [Host] })
  const fixture = TestBed.createComponent(Host)
  document.body.appendChild(fixture.nativeElement)
  await fixture.whenStable()
  const input = document.querySelector('input') as HTMLInputElement
  return { fixture, input }
}

async function edit(
  fixture: ComponentFixture<Host>,
  input: HTMLInputElement,
  text: string,
  start = input.selectionStart ?? 0,
  end = input.selectionEnd ?? start
) {
  input.setRangeText(text, start, end, 'end')
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await fixture.whenStable()
}

async function type(
  fixture: ComponentFixture<Host>,
  input: HTMLInputElement,
  chars: string
) {
  for (const char of chars) {
    await edit(fixture, input, char)
  }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('DateMask', () => {
  it('shows the bound date', async () => {
    const { input } = await render()

    expect(input.value).toBe('2025-11-28')
  })

  it('replaces everything when the whole value is selected', async () => {
    const { fixture, input } = await render()
    input.focus()
    input.select()

    await type(fixture, input, '2024')

    expect(input.value).toBe('2024-__-__')
    expect(fixture.componentInstance.value()).toBe('2024-__-__')
    expect(input.selectionStart).toBe(4)
  })

  it('fills the slots in order and ignores letters', async () => {
    const { fixture, input } = await render()
    input.focus()
    input.select()

    await edit(fixture, input, '')
    await type(fixture, input, '20x2403019')

    expect(fixture.componentInstance.value()).toBe('2024-03-01')
  })

  it('takes a whole value at once, as dictation or paste deliver it', async () => {
    const { fixture, input } = await render()
    input.focus()

    await edit(fixture, input, '2024年3月1日', 0, input.value.length)

    expect(fixture.componentInstance.value()).toBe('2024-31-__')
    await edit(fixture, input, '20240301', 0, input.value.length)
    expect(fixture.componentInstance.value()).toBe('2024-03-01')
  })

  it('keeps the model in step when a digit is deleted from the middle', async () => {
    const { fixture, input } = await render()
    input.focus()

    await edit(fixture, input, '', 5, 6)

    expect(input.value).toBe('2025-12-8_')
    expect(fixture.componentInstance.value()).toBe('2025-12-8_')
    expect(input.selectionStart).toBe(4)
  })

  it('steps back over a dash instead of getting stuck on it', async () => {
    const { fixture, input } = await render()
    input.focus()
    input.select()
    await type(fixture, input, '2025')

    await edit(fixture, input, '', 4, 5)
    expect(input.selectionStart).toBe(4)
    await edit(fixture, input, '', 3, 4)

    expect(fixture.componentInstance.value()).toBe('202_-__-__')
  })

  it('shows the mask while focused and clears an unfinished date on blur', async () => {
    const { fixture, input } = await render()
    input.focus()
    input.select()
    await edit(fixture, input, '')
    expect(input.value).toBe('____-__-__')

    await type(fixture, input, '20')
    input.blur()
    await fixture.whenStable()

    expect(input.value).toBe('')
    expect(fixture.componentInstance.value()).toBe('')
  })
})
