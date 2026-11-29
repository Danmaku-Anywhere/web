import { CommonModule, NgOptimizedImage } from '@angular/common'
import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
} from '@angular/core'

import { ImageFallback } from '../../../shared/images/image-fallback.directive'
import { Tag } from '../../../shared/ui/tag'
import type { LegacyBgmSubject } from '../../bangumi/types/bangumi.types'
import { BangumiImageSourcePipe } from '../../bangumi/utils/bangumi-image-source.pipe'
import { SearchListItem } from '../search-list-item.component'

@Component({
  selector: 'da-bangumi-search-result-list-item',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    Tag,
    SearchListItem,
    NgOptimizedImage,
    ImageFallback,
    BangumiImageSourcePipe,
  ],
  template: `
    @let item = subject();
    <da-search-list-item (select)="onSelect.emit()">
      <div class="flex gap-3">
        <div
          class="relative w-16 h-24 shrink-0 overflow-hidden rounded-md bg-surface-700"
        >
          <img
            [ngSrc]="item.images | bangumiImageSource: 'cover'"
            fill
            ngSrcset="100w, 200w"
            sizes="64px"
            [alt]="$primaryName()"
            class="object-cover"
            daFallback="cover"
          />
        </div>
        <div class="min-w-0 flex-1">
          <p
            class="text-base font-medium overflow-hidden text-ellipsis whitespace-nowrap"
            [title]="$primaryName()"
          >
            {{ $primaryName() }}
          </p>
          @if (!hideAltTitle() && $secondaryName()) {
            <p
              class="text-sm text-gray-500 overflow-hidden text-ellipsis whitespace-nowrap"
              [title]="$secondaryName()"
            >
              {{ $secondaryName() }}
            </p>
          }
          <div class="flex flex-wrap gap-2 mt-1">
            @for (tag of item.meta_tags; track tag) {
              <da-tag severity="info" class="text-xs">
                <span>{{ tag }}</span>
              </da-tag>
            }
          </div>
          <p class="text-sm text-gray-500">
            {{ item.date }}
          </p>
        </div>
      </div>
      <div class="absolute top-1 right-1 flex flex-col items-end">
        @let rank = item.rating.rank;
        @let score = item.rating.score;
        <div class="flex gap-2">
          @if (rank && rank > 0) {
            <da-tag
              [value]="'#' + rank"
              severity="info"
              class="font-bold bg-cyan-950 text-xs"
            />
          }
          @if (score !== undefined) {
            <da-tag
              [value]="score.toFixed(1)"
              severity="secondary"
              class="font-bold text-xs"
            />
          }
        </div>
        <p class="text-sm text-gray-500">{{ item.rating.total }}人评分</p>
      </div>
    </da-search-list-item>
  `,
})
export class BangumiSearchResultListItem {
  subject = input.required<LegacyBgmSubject>()
  hideAltTitle = input(false, { transform: booleanAttribute })
  onSelect = output<void>()

  $primaryName = computed(() => {
    const item = this.subject()
    return item.name_cn || item.name
  })

  $secondaryName = computed(() => {
    const item = this.subject()
    return item.name_cn && item.name && item.name !== item.name_cn
      ? item.name
      : ''
  })
}
