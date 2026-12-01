import { effect, Injectable, inject, signal } from '@angular/core'
import { toSignal } from '@angular/core/rxjs-interop'
import { Title } from '@angular/platform-browser'
import { NavigationEnd, Router } from '@angular/router'
import { filter } from 'rxjs'

import { PAGE_TITLE } from '../../shared/constants'

@Injectable({
  providedIn: 'root',
})
export class TitleService {
  private title = inject(Title)
  private router = inject(Router)

  private readonly $pageTitle = signal<string | null>(null)

  private $navEndEvent = toSignal(
    this.router.events.pipe(filter((event) => event instanceof NavigationEnd))
  )

  constructor() {
    // The router resets the title from the route config on every navigation,
    // including query param changes on the same page, so reapply after each one.
    effect(() => {
      this.$navEndEvent()
      const pageTitle = this.$pageTitle()
      if (!pageTitle) {
        return
      }
      this.title.setTitle(`${pageTitle} | ${PAGE_TITLE}`)
    })
  }

  setPageTitle(pageTitle: string | null) {
    this.$pageTitle.set(pageTitle)
  }
}
