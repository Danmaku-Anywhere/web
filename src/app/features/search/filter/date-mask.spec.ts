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

async function type(fixture: ComponentFixture<Host>, keys: string[]) {
  const input = document.activeElement as HTMLElement
  for (const key of keys) {
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    )
  }
  await fixture.whenStable()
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

    await type(fixture, ['2', '0', '2', '4'])

    expect(input.value).toBe('2024-__-__')
    expect(fixture.componentInstance.value()).toBe('2024-__-__')
    expect(input.selectionStart).toBe(5)
  })

  it('fills the slots in order and ignores letters', async () => {
    const { fixture, input } = await render()
    input.focus()
    input.select()

    await type(fixture, [
      'Backspace',
      '2',
      '0',
      'x',
      '2',
      '4',
      '0',
      '3',
      '0',
      '1',
      '9',
    ])

    expect(fixture.componentInstance.value()).toBe('2024-03-01')
  })

  it('removes the last digit on Backspace', async () => {
    const { fixture, input } = await render()
    input.focus()

    await type(fixture, ['Backspace', 'Backspace', 'Backspace'])

    expect(fixture.componentInstance.value()).toBe('2025-1_-__')
  })

  it('shows the mask while focused and clears an unfinished date on blur', async () => {
    const { fixture, input } = await render()
    input.focus()
    input.select()
    await type(fixture, ['Backspace'])
    expect(input.value).toBe('____-__-__')

    await type(fixture, ['2', '0'])
    input.blur()
    await fixture.whenStable()

    expect(input.value).toBe('')
    expect(fixture.componentInstance.value()).toBe('')
  })
})
