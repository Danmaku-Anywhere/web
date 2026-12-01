import { CommonModule } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { HlmSkeletonImports } from '@spartan-ng/helm/skeleton'
import { HlmTabsImports } from '@spartan-ng/helm/tabs'
import { injectQuery } from '@tanstack/angular-query'

import { MascotPeek, MascotState } from '../../../../shared/components/mascot'
import { CharactersTab } from '../../components/characters-tab'
import { CommentsTab } from '../../components/comments-tab'
import { EpisodesTab } from '../../components/episodes-tab'
import { RecommendationsTab } from '../../components/recommendations-tab'
import { RelationsTab } from '../../components/relations-tab'
import { ReviewsTab } from '../../components/reviews-tab'
import { StaffTab } from '../../components/staff-tab'
import { TopicsTab } from '../../components/topics-tab'
import { BangumiService } from '../../services/bangumi.service'
import { SubjectHeader } from './components/subject-header'
import { SummaryCard } from './components/summary-card'

@Component({
  selector: 'da-details-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    HlmTabsImports,
    HlmSkeletonImports,
    MascotPeek,
    MascotState,
    SubjectHeader,
    SummaryCard,
    EpisodesTab,
    CharactersTab,
    StaffTab,
    RelationsTab,
    RecommendationsTab,
    ReviewsTab,
    TopicsTab,
    CommentsTab,
  ],
  template: `
    <div class="sakura bg-background text-foreground min-h-full">
      <div class="mx-auto flex max-w-7xl flex-col gap-6 p-4 sm:p-6 *:min-w-0">
        @if (subjectDetailsQuery.isPending()) {
          <div class="flex gap-7">
            <hlm-skeleton class="aspect-[2/3] w-52 rounded-xl" />
            <div class="flex flex-1 flex-col gap-4">
              <hlm-skeleton class="h-9 w-80" />
              <hlm-skeleton class="h-5 w-56" />
              <hlm-skeleton class="h-5 w-full max-w-xl" />
            </div>
          </div>
        } @else if (subjectDetailsQuery.isError()) {
          <da-mascot-state pose="apologize">
            <p class="text-destructive">加载失败，请稍后重试</p>
          </da-mascot-state>
        } @else if (subjectDetailsQuery.isSuccess()) {
          @let subject = subjectDetailsQuery.data();

          <da-subject-header [subject]="subject" />

          <da-mascot-peek>
            <da-summary-card [summary]="subject.summary" />
          </da-mascot-peek>

          @let subjectId = id();
          <hlm-tabs [tab]="activeTab()" (tabActivated)="onTabChange($event)">
            <div class="border-border overflow-x-auto border-b">
              <hlm-tabs-list variant="line" aria-label="作品内容">
                <button hlmTabsTrigger="comments">吐槽</button>
                <button hlmTabsTrigger="episodes">剧集</button>
                <button hlmTabsTrigger="characters">角色</button>
                <button hlmTabsTrigger="staff">制作人员</button>
                <button hlmTabsTrigger="relations">相关作品</button>
                <button hlmTabsTrigger="recommendations">推荐</button>
                <button hlmTabsTrigger="reviews">评论</button>
                <button hlmTabsTrigger="topics">讨论</button>
              </hlm-tabs-list>
            </div>
            <div hlmTabsContent="comments">
              <da-comments-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('comments')"
              />
            </div>
            <div hlmTabsContent="episodes">
              <da-episodes-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('episodes')"
              />
            </div>
            <div hlmTabsContent="characters">
              <da-characters-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('characters')"
              />
            </div>
            <div hlmTabsContent="staff">
              <da-staff-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('staff')"
              />
            </div>
            <div hlmTabsContent="relations">
              <da-relations-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('relations')"
              />
            </div>
            <div hlmTabsContent="recommendations">
              <da-recommendations-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('recommendations')"
              />
            </div>
            <div hlmTabsContent="reviews">
              <da-reviews-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('reviews')"
              />
            </div>
            <div hlmTabsContent="topics">
              <da-topics-tab
                [subjectId]="subjectId"
                [visited]="visitedTabs().has('topics')"
              />
            </div>
          </hlm-tabs>
        }
      </div>
    </div>
  `,
})
export class DetailsPage {
  // query param
  t = input<string>('comments')
  // path param
  id = input.required<number, unknown>({ transform: numberAttribute })

  private route = inject(ActivatedRoute)
  private router = inject(Router)
  protected bangumiService = inject(BangumiService)

  protected visitedTabs = signal<Set<unknown>>(new Set())
  protected activeTab = signal<string>('comments')

  constructor() {
    effect(() => {
      const tab = this.t()
      if (this.isValidTab(tab)) {
        this.visitTab(this.t())
        this.activeTab.set(this.t())
      } else {
        this.visitTab('comments')
      }
    })
  }

  private visitTab(tab: string) {
    this.visitedTabs.update((tabs) => new Set([...tabs, tab]))
  }

  protected onTabChange(value: string) {
    this.visitTab(value)
    this.activeTab.set(value)

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { t: value },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    })
  }

  private isValidTab(tab: string): tab is string {
    const validTabs = [
      'comments',
      'episodes',
      'characters',
      'staff',
      'relations',
      'recommendations',
      'reviews',
      'topics',
    ]
    return validTabs.includes(tab)
  }

  protected subjectDetailsQuery = injectQuery(() => {
    return this.bangumiService.getSubjectDetailsQueryOptions(this.id())
  })
}
