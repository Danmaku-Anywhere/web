import { ChangeDetectionStrategy, Component, signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { describe, expect, it } from 'vitest'

import { VirtualizedGrid } from './virtualized-grid'

/**
 * A failed page must not hide what is already loaded: with items on screen the
 * grid keeps them and offers a retry, and only an empty grid shows the error
 * template.
 */

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [VirtualizedGrid],
  template: `
    <da-virtualized-grid
      [items]="items()"
      [isError]="isError()"
      isInfiniteScroll
      (onLoadMore)="loadMoreCount.set(loadMoreCount() + 1)"
      (retry)="retryCount.set(retryCount() + 1)"
    >
      <ng-template #body let-item>
        <span class="item">{{ item }}</span>
      </ng-template>
      <ng-template #error>
        <p class="page-error">failed</p>
      </ng-template>
    </da-virtualized-grid>
  `,
})
class Host {
  items = signal<unknown[]>([])
  isError = signal(false)
  loadMoreCount = signal(0)
  retryCount = signal(0)
}

function render(items: unknown[], isError: boolean) {
  const fixture = TestBed.createComponent(Host)
  fixture.componentInstance.items.set(items)
  fixture.componentInstance.isError.set(isError)
  fixture.detectChanges()
  return fixture
}

describe('VirtualizedGrid errors', () => {
  it('shows the error template when nothing is loaded', () => {
    const fixture = render([], true)
    const el: HTMLElement = fixture.nativeElement

    expect(el.querySelector('.page-error')).not.toBeNull()
    expect(el.querySelector('[data-testid="load-more-error"]')).toBeNull()
  })

  it('keeps loaded items and offers a retry when a later page fails', () => {
    const fixture = render(['a', 'b', 'c'], true)
    const el: HTMLElement = fixture.nativeElement

    expect(el.querySelector('.page-error')).toBeNull()
    expect(el.querySelectorAll('.item').length).toBeGreaterThan(0)
    expect(el.querySelector('[data-testid="load-more-error"]')).not.toBeNull()
  })

  it('asks the caller to retry when retry is clicked', () => {
    const fixture = render(['a', 'b', 'c'], true)
    const button = fixture.nativeElement.querySelector(
      '[data-testid="load-more-error"] button'
    ) as HTMLButtonElement

    button.click()

    expect(fixture.componentInstance.retryCount()).toBe(1)
  })
})
