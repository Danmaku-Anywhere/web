import { CommonModule, NgOptimizedImage } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  input,
  signal,
} from '@angular/core'
import { RouterLink } from '@angular/router'
import { HlmBadgeImports } from '@spartan-ng/helm/badge'
import { HlmButtonImports } from '@spartan-ng/helm/button'

import { MaterialIcon } from '../../../../../shared/components/material-icon'
import { RatingDistributionComponent } from '../../../../../shared/components/rating-distribution.component'
import { ImageFallback } from '../../../../../shared/images/image-fallback.directive'
import type { BgmSubject } from '../../../types/bangumi.types'
import { BangumiImageSourcePipe } from '../../../utils/bangumi-image-source.pipe'

@Component({
  selector: 'da-subject-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    RouterLink,
    HlmButtonImports,
    HlmBadgeImports,
    MaterialIcon,
    RatingDistributionComponent,
    NgOptimizedImage,
    ImageFallback,
    BangumiImageSourcePipe,
  ],
  template: `
    @let subjectData = subject();
    <div class="flex flex-col gap-7 sm:flex-row">
      <div
        class="relative aspect-[2/3] w-44 shrink-0 self-start overflow-hidden rounded-xl sm:w-52"
      >
        <img
          [ngSrc]="subjectData.images | bangumiImageSource: 'cover'"
          fill
          ngSrcset="200w, 400w, 800w"
          sizes="208px"
          priority
          [alt]="subjectData.name"
          class="object-cover"
          daFallback="cover"
        />
      </div>

      <div class="flex min-w-0 flex-1 flex-col gap-4">
        <div class="flex flex-wrap justify-between gap-4">
          <div class="min-w-0">
            <h1 class="text-3xl font-bold leading-tight">
              {{ subjectData.nameCN || subjectData.name }}
            </h1>
            @if (
              subjectData.nameCN && subjectData.name !== subjectData.nameCN
            ) {
              <p class="text-muted-foreground text-lg">
                {{ subjectData.name }}
              </p>
            }
          </div>
          <div class="flex items-end gap-4">
            <div>
              <div class="text-primary text-3xl font-bold leading-none">
                {{ subjectData.rating.score.toFixed(1) }}
              </div>
              <div class="text-muted-foreground mt-1 text-xs">
                {{ subjectData.rating.total }} 人评分
                @if (subjectData.rating.rank) {
                  · 排名 #{{ subjectData.rating.rank }}
                }
              </div>
            </div>
            <div class="h-12">
              <da-rating-distribution
                [ratingCounts]="subjectData.rating.count"
                [total]="subjectData.rating.total"
              />
            </div>
          </div>
        </div>

        <div class="text-muted-foreground flex flex-wrap gap-x-5 gap-y-1">
          @if (subjectData.platform.typeCN) {
            <span>{{ subjectData.platform.typeCN }}</span>
          }
          @if (subjectData.eps) {
            <span>{{ subjectData.eps }} 话</span>
          }
          @if (subjectData.volumes) {
            <span>{{ subjectData.volumes }} 卷</span>
          }
          @if (subjectData.airtime.date) {
            <span>{{ subjectData.airtime.date }} 开播</span>
          }
          @if (subjectData.collection; as collection) {
            @if (collection[2]) {
              <span>收藏 {{ collection[2] }}</span>
            }
            @if (collection[3]) {
              <span>在看 {{ collection[3] }}</span>
            }
            @if (collection[1]) {
              <span>想看 {{ collection[1] }}</span>
            }
          }
        </div>

        @if (subjectData.tags && subjectData.tags.length > 0) {
          <div class="flex flex-wrap items-center gap-1.5">
            @for (tag of getDisplayedTags(); track tag.name) {
              <span hlmBadge variant="secondary">
                {{ tag.name }}
                <span class="text-muted-foreground">{{ tag.count }}</span>
              </span>
            }
            @if (subjectData.tags.length > 8) {
              <button
                hlmBtn
                variant="link"
                size="xs"
                (click)="toggleTagsExpanded()"
              >
                {{
                  tagsExpanded()
                    ? '收起'
                    : '全部 ' + subjectData.tags.length + ' 个'
                }}
              </button>
            }
          </div>
        }

        <div class="flex items-center gap-3 pt-1">
          <a
            hlmBtn
            size="lg"
            class="px-5"
            [routerLink]="['/kazumi/search']"
            [queryParams]="{
              q: subjectData.nameCN || subjectData.name,
              id: subjectData.id,
              type: 'bangumi',
            }"
          >
            <da-mat-icon icon="play_arrow" />
            立即观看
          </a>
          <a hlmBtn variant="outline" size="lg" routerLink="/trending">返回</a>
        </div>
      </div>
    </div>
  `,
})
export class SubjectHeader {
  subject = input.required<BgmSubject>()
  protected tagsExpanded = signal(false)

  protected toggleTagsExpanded() {
    this.tagsExpanded.update((expanded) => !expanded)
  }

  protected getDisplayedTags() {
    const tags = this.subject().tags || []
    return this.tagsExpanded() ? tags : tags.slice(0, 8)
  }
}
