import { ChangeDetectionStrategy, Component, inject } from '@angular/core'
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
      } @else if (calendarQuery.isError()) {
        <div class="flex flex-col items-center gap-3 py-12">
          <p class="text-red-500">加载失败，请稍后重试</p>
          <button
            daButton
            type="button"
            label="重试"
            severity="secondary"
            data-testid="calendar-retry"
            [loading]="calendarQuery.fetchStatus() !== 'idle'"
            (click)="handleRetry()"
          ></button>
        </div>
      } @else {
        <da-show-calendar-grid [weekdays]="skeletonWeekdays()" />
      }
    </div>
  `,
})
export class CalendarPage {
  protected bangumiService = inject(BangumiService)
  protected calendarQuery = injectQuery(() => {
    return this.bangumiService.getCalendarQueryOptions()
  })

  protected handleRetry() {
    if (this.calendarQuery.fetchStatus() !== 'idle') {
      return
    }
    void this.calendarQuery.refetch()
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
