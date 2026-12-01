import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core'
import type { KazumiPolicy } from '@danmaku-anywhere/extension-protocol'
import { injectQuery } from '@tanstack/angular-query'

import { MascotState } from '../../../shared/components/mascot'
import { MaterialIcon } from '../../../shared/components/material-icon'
import { UnescapePipePipe } from '../../../shared/pipes/UrlDecodePipe'
import { Button } from '../../../shared/ui/button'
import { Divider } from '../../../shared/ui/divider'
import { Skeleton } from '../../../shared/ui/skeleton'
import { serializeError } from '../../../shared/utils/serializeError'
import { API_MODE_UNSUPPORTED, KazumiService } from '../services/kazumi.service'

@Component({
  selector: 'da-kazumi-search-results',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Divider,
    Button,
    Skeleton,
    MaterialIcon,
    UnescapePipePipe,
    MascotState,
  ],
  template: `
    <div>
      @if (!$isRunnable()) {
        <p class="p-4">{{ apiModeUnsupported }}</p>
      }

      @if (searchQuery.isFetching()) {
        @for (i of [1, 2, 3]; track i) {
          <da-skeleton class="my-2" width="100%" height="76px" />
        }
      }

      @if (searchQuery.isError()) {
        <div>
          <p>搜索错误</p>
          <p>
            {{ $errorMessage() }}
          </p>
          <button
            daButton
            (click)="searchQuery.refetch()"
            label="重试"
          ></button>
        </div>
      }

      @if (searchQuery.data(); as results) {
        <div>
          @if (results.length === 0) {
            <da-mascot-state pose="searching">
              <p>无结果，请尝试其他规则</p>
            </da-mascot-state>
          } @else {
            @for (item of results; track item.url) {
              <div class="relative">
                <div
                  role="button"
                  tabindex="0"
                  class="rounded p-4 cursor-pointer dark:bg-surface-900 dark:hover:bg-surface-800 transition-[background]"
                  (click)="itemClick.emit(item)"
                  (keydown.enter)="itemClick.emit(item)"
                  (keydown.space)="onSpace($event, item)"
                >
                  <h4 class="font-medium">{{ item.name | unescape }}</h4>
                  <p
                    class="text-sm text-gray-500 overflow-hidden overflow-ellipsis"
                  >
                    {{ item.url }}
                  </p>
                </div>
                @if (isWebUrl(item.url)) {
                  <a
                    class="absolute right-0 top-0"
                    [href]="item.url"
                    daButton
                    variant="text"
                    rounded
                    severity="secondary"
                    target="_blank"
                    rel="noreferrer"
                    aria-label="在新标签页打开"
                  >
                    <da-mat-icon icon="open_in_new" size="xl" />
                  </a>
                }
              </div>
              @if (!$last) {
                <da-divider class="m-1" />
              }
            }
          }
        </div>
      }
    </div>
  `,
})
export class SearchResultsComponent {
  policy = input.required<KazumiPolicy>()
  keyword = input('')
  itemClick = output<{ name: string; url: string }>()

  private kazumiService = inject(KazumiService)

  protected onSpace(event: Event, item: { name: string; url: string }) {
    event.preventDefault()
    this.itemClick.emit(item)
  }

  protected readonly apiModeUnsupported = API_MODE_UNSUPPORTED

  protected $isRunnable = computed(() =>
    this.kazumiService.canRun(this.policy())
  )

  protected searchQuery = injectQuery(() =>
    this.kazumiService.getSearchQueryOptions(this.keyword(), this.policy())
  )

  // API mode rules return the site's id for an item instead of a page URL.
  protected isWebUrl(url: string) {
    return url.startsWith('http://') || url.startsWith('https://')
  }

  protected $errorMessage = computed(() =>
    serializeError(this.searchQuery.error())
  )
}
