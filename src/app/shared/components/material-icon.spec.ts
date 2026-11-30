import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { describe, expect, it } from 'vitest'

import { MaterialIcon } from './material-icon'

@Component({
  imports: [MaterialIcon],
  template: `<button><da-mat-icon icon="menu" />热门</button>`,
})
class Host {}

describe('MaterialIcon', () => {
  it('hides the ligature text from assistive technology', () => {
    TestBed.configureTestingModule({ imports: [Host] })
    const fixture = TestBed.createComponent(Host)
    fixture.detectChanges()
    const icon = (fixture.nativeElement as HTMLElement).querySelector('i')

    expect(icon?.textContent).toBe('menu')
    expect(icon?.getAttribute('aria-hidden')).toBe('true')
  })
})
