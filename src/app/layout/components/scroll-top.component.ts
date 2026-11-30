import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  signal,
} from '@angular/core'

import { MaterialIcon } from '../../shared/components/material-icon'
import { Button } from '../../shared/ui/button'

const SCROLL_THRESHOLD = 400

@Component({
  selector: 'da-scroll-top',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [MaterialIcon, Button],
  template: `
    @if ($visible()) {
      <button
        daButton
        rounded
        iconOnly
        aria-label="回到顶部"
        class="da-scroll-top"
        (click)="scrollToTop()"
      >
        <da-mat-icon
          icon="keyboard_arrow_up"
          aria-hidden="true"
          class="scale-185"
        />
      </button>
    }
  `,
})
export class ScrollTop {
  protected readonly $visible = signal(false)

  @HostListener('window:scroll')
  onWindowScroll() {
    this.$visible.set(window.scrollY > SCROLL_THRESHOLD)
  }

  scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
}
