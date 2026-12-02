import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
} from '@angular/core'
import { injectQuery } from '@tanstack/angular-query'

import { Button } from '../../../../shared/ui/button'
import { BangumiService } from '../../services/bangumi.service'
import type { BgmCalendar } from '../../types/bangumi.types'
import { transformToShowCardData } from '../../utils/transform-to-show-card-data'
import {
  ShowCalendarGrid,
  type ShowCardGridItem,
} from './components/show-calendar-grid'

@Component({
  selector: 'da-calendar-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, ShowCalendarGrid],
  template: `
    <div class="container mx-auto p-4">
      <div class="mb-6">
        <h1 class="text-3xl font-bold mb-2">放送日历</h1>
      </div>

      @let weeks = calendarQuery.data();
      @if (weeks) {
        <da-show-calendar-grid [weekdays]="transformToWeekdays(weeks)" />
      } @else if (calendarQuery.isError() || $retrying()) {
        <div class="flex flex-col items-center gap-3 py-12">
          <p class="text-red-500" aria-hidden="true">
            {{ isOffline() ? OFFLINE_MESSAGE : ERROR_MESSAGE }}
          </p>
          <button
            daButton
            type="button"
            label="重试"
            severity="secondary"
            data-testid="calendar-retry"
            [loading]="$retrying()"
            (click)="handleRetry()"
          ></button>
        </div>
      } @else if (isOffline()) {
        <div class="text-center py-12">
          <p class="text-gray-500" aria-hidden="true">{{ OFFLINE_MESSAGE }}</p>
        </div>
      } @else {
        <da-show-calendar-grid [weekdays]="skeletonWeekdays()" />
      }
      <p class="sr-only" role="status">{{ $statusMessage() }}</p>
    </div>
  `,
})
export class CalendarPage {
  protected bangumiService = inject(BangumiService)
  protected calendarQuery = injectQuery(() => {
    return this.bangumiService.getCalendarQueryOptions()
  })

  protected readonly ERROR_MESSAGE = '加载失败，请稍后重试'
  protected readonly OFFLINE_MESSAGE = '网络已断开，连接恢复后会自动加载'

  protected $retrying = signal(false)

  protected isOffline() {
    return (
      this.calendarQuery.fetchStatus() === 'paused' &&
      !this.calendarQuery.data()
    )
  }

  protected $statusMessage = computed(() => {
    if (this.calendarQuery.data()) {
      return ''
    }
    if (this.isOffline()) {
      return this.OFFLINE_MESSAGE
    }
    if (this.calendarQuery.isError()) {
      return this.ERROR_MESSAGE
    }
    return ''
  })

  protected handleRetry() {
    if (this.$retrying()) {
      return
    }
    this.$retrying.set(true)
    void this.calendarQuery.refetch().finally(() => {
      this.$retrying.set(false)
    })
  }

  protected skeletonWeekdays(): ShowCardGridItem[][] {
    return Array.from({ length: 7 }, () =>
      Array.from({ length: 3 }, (_, i) => ({ id: i, isSkeleton: true }))
    )
  }

  protected transformToWeekdays(weeks: BgmCalendar): ShowCardGridItem[][] {
    return weeks.map((week) =>
      week.map((show) => ({
        id: show.subject.id,
        data: transformToShowCardData(show.subject),
      }))
    )
  }
}
