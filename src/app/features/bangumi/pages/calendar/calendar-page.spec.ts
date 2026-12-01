import { Component, input } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { provideRouter } from '@angular/router'
import {
  provideTanStackQuery,
  QueryClient,
  queryOptions,
} from '@tanstack/angular-query'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { BangumiService } from '../../services/bangumi.service'
import type { BgmCalendar } from '../../types/bangumi.types'
import { CalendarPage } from './calendar-page'
import {
  ShowCalendarGrid,
  type ShowCardGridItem,
} from './components/show-calendar-grid'

/**
 * A failed refresh must not hide a calendar that already loaded. Only a
 * calendar that never loaded shows the error, and that error offers a retry.
 */

@Component({ selector: 'da-show-calendar-grid', template: '' })
class StubCalendarGrid {
  weekdays = input<ShowCardGridItem[][]>([])
}

const EMPTY_WEEK: BgmCalendar = Array.from({ length: 7 }, () => [])

describe('CalendarPage', () => {
  let queryClient: QueryClient
  let queryFn: ReturnType<typeof vi.fn<() => Promise<BgmCalendar>>>

  beforeEach(() => {
    queryFn = vi.fn<() => Promise<BgmCalendar>>()
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTanStackQuery(() => queryClient),
        {
          provide: BangumiService,
          useValue: {
            getCalendarQueryOptions: () => {
              return queryOptions({ queryKey: ['calendar'], queryFn })
            },
          },
        },
      ],
    })
    TestBed.overrideComponent(CalendarPage, {
      remove: { imports: [ShowCalendarGrid] },
      add: { imports: [StubCalendarGrid] },
    })
  })

  async function render() {
    const fixture = TestBed.createComponent(CalendarPage)
    await fixture.whenStable()
    fixture.detectChanges()
    return fixture
  }

  async function settle(fixture: Awaited<ReturnType<typeof render>>) {
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })
    await fixture.whenStable()
    fixture.detectChanges()
  }

  it('keeps the loaded calendar when a refresh fails', async () => {
    queryFn.mockResolvedValueOnce(EMPTY_WEEK)
    const fixture = await render()
    await settle(fixture)

    queryFn.mockRejectedValueOnce(new Error('502'))
    await queryClient.refetchQueries({ queryKey: ['calendar'] })
    await settle(fixture)

    const el: HTMLElement = fixture.nativeElement
    expect(el.querySelector('da-show-calendar-grid')).not.toBeNull()
    expect(el.textContent).not.toContain('加载失败')
  })

  it('shows the error with a retry when nothing loaded', async () => {
    queryFn.mockRejectedValueOnce(new Error('502'))
    const fixture = await render()
    await settle(fixture)

    const el: HTMLElement = fixture.nativeElement
    expect(el.textContent).toContain('加载失败')
    expect(el.querySelector('da-show-calendar-grid')).toBeNull()

    queryFn.mockResolvedValueOnce(EMPTY_WEEK)
    const retry = el.querySelector<HTMLButtonElement>(
      '[data-testid="calendar-retry"]'
    )
    expect(retry).not.toBeNull()
    retry?.click()
    await settle(fixture)

    expect(queryFn).toHaveBeenCalledTimes(2)
    expect(el.querySelector('da-show-calendar-grid')).not.toBeNull()
    expect(el.textContent).not.toContain('加载失败')
  })
})
