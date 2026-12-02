import { NgOptimizedImage } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core'

import { ImageFallback } from '../../../../../shared/images/image-fallback.directive'
import type { BgmSubject } from '../../../types/bangumi.types'
import { BangumiImageSourcePipe } from '../../../utils/bangumi-image-source.pipe'

@Component({
  selector: 'da-subject-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgOptimizedImage, ImageFallback, BangumiImageSourcePipe],
  template: `
    @let subjectData = subject();
    <div class="flex flex-col gap-6 sm:flex-row">
      <div
        class="relative aspect-[2/3] w-36 shrink-0 overflow-hidden rounded-xl shadow-lg sm:w-44"
      >
        <img
          [ngSrc]="subjectData.images | bangumiImageSource: 'cover'"
          fill
          ngSrcset="200w, 400w"
          sizes="176px"
          priority
          [alt]="subjectData.name"
          class="object-cover"
          daFallback="cover"
        />
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-3">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="min-w-0">
            <h1 class="text-2xl font-bold lg:text-3xl">
              {{ subjectData.nameCN || subjectData.name }}
            </h1>
            @if (
              subjectData.nameCN && subjectData.name !== subjectData.nameCN
            ) {
              <p class="text-lg text-muted-foreground">
                {{ subjectData.name }}
              </p>
            }
          </div>
          @if (subjectData.rating.total) {
            <div class="flex flex-col items-end">
              <span class="text-3xl font-bold leading-none text-primary">
                {{ subjectData.rating.score.toFixed(1) }}
              </span>
              <span class="text-xs text-muted-foreground">
                {{ subjectData.rating.total }} 人评分
                @if (subjectData.rating.rank) {
                  · #{{ subjectData.rating.rank }}
                }
              </span>
            </div>
          }
        </div>

        @if ($facts().length) {
          <p class="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
            @for (fact of $facts(); track fact) {
              <span>{{ fact }}</span>
            }
          </p>
        }

        @if ($tags().length) {
          <ul class="flex flex-wrap gap-1.5" aria-label="标签">
            @for (tag of $tags(); track tag) {
              <li
                class="rounded-full bg-surface-100 px-2.5 py-0.5 text-xs dark:bg-surface-800"
              >
                {{ tag }}
              </li>
            }
          </ul>
        }

        <ng-content />
      </div>
    </div>
  `,
})
export class SubjectHeader {
  subject = input.required<BgmSubject>()

  protected readonly $facts = computed(() => {
    const subject = this.subject()
    return [
      subject.platform.typeCN,
      subject.eps ? `${subject.eps} 话` : '',
      subject.airtime.date ? `${subject.airtime.date} 开播` : '',
    ].filter(Boolean)
  })

  protected readonly $tags = computed(() =>
    (this.subject().tags ?? []).slice(0, 6).map((tag) => tag.name)
  )
}
