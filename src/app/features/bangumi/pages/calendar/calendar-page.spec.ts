import { Component, input } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { By } from '@angular/platform-browser'
import { provideRouter } from '@angular/router'
import {
  onlineManager,
  provideTanStackQuery,
  QueryClient,
  queryOptions,
} from '@tanstack/angular-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BangumiService } from '../../services/bangumi.service'
import type { BgmCalendar } from '../../types/bangumi.types'
import { CalendarPage } from './calendar-page'
import {
  ShowCalendarGrid,
  type ShowCardGridItem,
} from './components/show-calendar-grid'

/**
 * A failed refresh must not hide a calendar that already loaded. A calendar
 * that never loaded shows the error with a retry button that stays in place
 * while the retry runs, and the error and offline states are announced.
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

  afterEach(() => {
    onlineManager.setOnline(true)
  })

  async function render() {
    const fixture = TestBed.createComponent(CalendarPage)
    await fixture.whenStable()
    fixture.detectChanges()
    return fixture
  }

  async function settle(fixture: ComponentFixture<CalendarPage>) {
    await vi.waitFor(() => {
      expect(queryClient.isFetching()).toBe(0)
    })
    await fixture.whenStable()
    fixture.detectChanges()
  }

  function shownWeekdays(fixture: ComponentFixture<CalendarPage>) {
    const grid = fixture.debugElement.query(By.directive(StubCalendarGrid))
    if (!grid) {
      return null
    }
    return (grid.componentInstance as StubCalendarGrid).weekdays()
  }

  function retryButton(fixture: ComponentFixture<CalendarPage>) {
    return fixture.nativeElement.querySelector(
      '[data-testid="calendar-retry"]'
    ) as HTMLButtonElement | null
  }

  function statusText(fixture: ComponentFixture<CalendarPage>) {
    const el: HTMLElement = fixture.nativeElement
    return el.querySelector('[role="status"]')?.textContent?.trim() ?? ''
  }

  it('keeps the loaded calendar when a refresh fails', async () => {
    queryFn.mockResolvedValueOnce(EMPTY_WEEK)
    const fixture = await render()
    await settle(fixture)

    queryFn.mockRejectedValueOnce(new Error('502'))
    await queryClient.refetchQueries({ queryKey: ['calendar'] })
    await settle(fixture)

    expect(queryFn).toHaveBeenCalledTimes(2)
    expect(shownWeekdays(fixture)).toEqual(EMPTY_WEEK)
    expect(retryButton(fixture)).toBeNull()
    expect(statusText(fixture)).toBe('')
  })

  it('announces the error and loads the calendar on retry', async () => {
    queryFn.mockRejectedValueOnce(new Error('502'))
    const fixture = await render()
    await settle(fixture)

    expect(shownWeekdays(fixture)).toBeNull()
    expect(statusText(fixture)).toBe('加载失败，请稍后重试')

    queryFn.mockResolvedValueOnce(EMPTY_WEEK)
    retryButton(fixture)?.click()
    await settle(fixture)

    expect(queryFn).toHaveBeenCalledTimes(2)
    expect(shownWeekdays(fixture)).toEqual(EMPTY_WEEK)
    expect(statusText(fixture)).toBe('')
  })

  it('keeps the retry button in place while a retry runs and fails', async () => {
    queryFn.mockRejectedValueOnce(new Error('502'))
    const fixture = await render()
    await settle(fixture)

    const { promise, reject } = Promise.withResolvers<BgmCalendar>()
    queryFn.mockReturnValueOnce(promise)
    const button = retryButton(fixture)
    button?.click()
    fixture.detectChanges()

    expect(retryButton(fixture)).toBe(button)
    expect(shownWeekdays(fixture)).toBeNull()

    reject(new Error('502'))
    await settle(fixture)

    expect(retryButton(fixture)).toBe(button)
    expect(statusText(fixture)).toBe('加载失败，请稍后重试')
  })

  it('says it is waiting for the network when offline', async () => {
    onlineManager.setOnline(false)
    queryFn.mockResolvedValueOnce(EMPTY_WEEK)
    const fixture = TestBed.createComponent(CalendarPage)

    await vi.waitFor(() => {
      fixture.detectChanges()
      expect(statusText(fixture)).toBe('网络已断开，连接恢复后会自动加载')
    })
    expect(queryFn).not.toHaveBeenCalled()

    onlineManager.setOnline(true)
    await settle(fixture)

    expect(shownWeekdays(fixture)).toEqual(EMPTY_WEEK)
  })
})
