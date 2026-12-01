import { Component } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { Title } from '@angular/platform-browser'
import { provideRouter, Router } from '@angular/router'
import { beforeEach, describe, expect, it } from 'vitest'

import { PAGE_TITLE } from '../../shared/constants'
import { TitleService } from './title.service'

@Component({ template: '' })
class Blank {}

describe('TitleService', () => {
  let router: Router
  let title: Title
  let service: TitleService

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'static', component: Blank, title: `Static | ${PAGE_TITLE}` },
          {
            path: 'show',
            component: Blank,
            title: `Kazumi | ${PAGE_TITLE}`,
          },
        ]),
      ],
    })
    router = TestBed.inject(Router)
    title = TestBed.inject(Title)
    service = TestBed.inject(TitleService)
  })

  it('leaves the route title alone when no page title is set', async () => {
    await router.navigateByUrl('/static')
    TestBed.tick()

    expect(title.getTitle()).toBe(`Static | ${PAGE_TITLE}`)
  })

  it('shows the page title once a page sets one', async () => {
    await router.navigateByUrl('/show')
    service.setPageTitle('Frieren')
    TestBed.tick()

    expect(title.getTitle()).toBe(`Frieren | ${PAGE_TITLE}`)
  })

  it('keeps the page title after a navigation within the same page', async () => {
    await router.navigateByUrl('/show')
    service.setPageTitle('Frieren')
    TestBed.tick()

    await router.navigateByUrl('/show?episode=2')
    TestBed.tick()

    expect(title.getTitle()).toBe(`Frieren | ${PAGE_TITLE}`)
  })

  it('stops overriding once the page clears its title', async () => {
    await router.navigateByUrl('/show')
    service.setPageTitle('Frieren')
    TestBed.tick()

    service.setPageTitle(null)
    await router.navigateByUrl('/static')
    TestBed.tick()

    expect(title.getTitle()).toBe(`Static | ${PAGE_TITLE}`)
  })
})
