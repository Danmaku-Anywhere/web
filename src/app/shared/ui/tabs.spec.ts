import { Component, signal } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { afterEach, describe, expect, it } from 'vitest'

import { Tab, TabPanel, Tabs } from './tabs'

@Component({
  imports: [Tabs, Tab, TabPanel],
  template: `
    <da-tabs [(value)]="value">
      @for (day of days; track day) {
        <da-tab [value]="day">{{ day }}</da-tab>
      }
      @for (day of days; track day) {
        <da-tab-panel [value]="day">Shows on {{ day }}</da-tab-panel>
      }
    </da-tabs>
  `,
})
class Host {
  days = ['Mon', 'Tue', 'Wed']
  value = signal('Mon')
}

async function render(value = 'Mon') {
  TestBed.configureTestingModule({ imports: [Host] })
  const fixture = TestBed.createComponent(Host)
  fixture.componentInstance.value.set(value)
  document.body.appendChild(fixture.nativeElement)
  await fixture.whenStable()
  return fixture
}

function tabs() {
  return [...document.querySelectorAll<HTMLElement>('[role="tab"]')]
}

function panels() {
  return [...document.querySelectorAll<HTMLElement>('[role="tabpanel"]')]
}

async function press(fixture: ComponentFixture<Host>, key: string) {
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true })
  )
  await fixture.whenStable()
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('Tabs', () => {
  it('links each tab to its panel and shows only the active one', async () => {
    await render()

    expect(document.querySelector('[role="tablist"]')).not.toBeNull()
    expect(tabs().map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'true',
      'false',
      'false',
    ])
    for (const [i, tab] of tabs().entries()) {
      expect(tab.getAttribute('aria-controls')).toBe(panels()[i].id)
      expect(panels()[i].getAttribute('aria-labelledby')).toBe(tab.id)
    }
    expect(panels().map((panel) => panel.hidden)).toEqual([false, true, true])
  })

  it('starts on a tab after the first', async () => {
    await render('Wed')

    expect(tabs().map((tab) => tab.getAttribute('tabindex'))).toEqual([
      '-1',
      '-1',
      '0',
    ])
    expect(panels().map((panel) => panel.hidden)).toEqual([true, true, false])
  })

  it('selects a tab on click', async () => {
    const fixture = await render()

    tabs()[2].click()
    await fixture.whenStable()

    expect(fixture.componentInstance.value()).toBe('Wed')
    expect(panels()[2].hidden).toBe(false)
    expect(tabs()[2].getAttribute('tabindex')).toBe('0')
    expect(tabs()[0].getAttribute('tabindex')).toBe('-1')
  })

  it('moves focus with the arrow keys and selects on Enter', async () => {
    const fixture = await render()
    tabs()[0].focus()

    await press(fixture, 'ArrowRight')
    expect(document.activeElement).toBe(tabs()[1])
    expect(fixture.componentInstance.value()).toBe('Mon')

    await press(fixture, 'Enter')
    expect(fixture.componentInstance.value()).toBe('Tue')
  })

  it('wraps around and jumps with Home and End', async () => {
    const fixture = await render()
    tabs()[0].focus()

    await press(fixture, 'ArrowLeft')
    expect(document.activeElement).toBe(tabs()[2])
    await press(fixture, 'ArrowRight')
    expect(document.activeElement).toBe(tabs()[0])
    await press(fixture, 'End')
    expect(document.activeElement).toBe(tabs()[2])
    await press(fixture, 'Home')
    expect(document.activeElement).toBe(tabs()[0])

    await press(fixture, ' ')
    expect(fixture.componentInstance.value()).toBe('Mon')
  })

  it('follows a value set from outside', async () => {
    const fixture = await render()

    fixture.componentInstance.value.set('Tue')
    await fixture.whenStable()

    expect(tabs()[1].classList).toContain('da-tab-active')
    expect(panels()[1].hidden).toBe(false)
  })

  it('keeps the first tab reachable when no tab matches the value', async () => {
    const fixture = await render()
    fixture.componentInstance.value.set('Sun')
    await fixture.whenStable()

    expect(tabs().map((tab) => tab.getAttribute('tabindex'))).toEqual([
      '0',
      '-1',
      '-1',
    ])
  })
})
