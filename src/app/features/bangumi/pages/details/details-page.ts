import { CommonModule } from '@angular/common'
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  signal,
} from '@angular/core'
import { ActivatedRoute, Router } from '@angular/router'
import { injectQuery } from '@tanstack/angular-query'

import { Spinner } from '../../../../shared/ui/spinner'
import { Tab, TabPanel, Tabs } from '../../../../shared/ui/tabs'
import {
  type PlayRequest,
  SourcePanel,
} from '../../../kazumi/components/source-panel'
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
    Spinner,
    Tabs,
    Tab,
    TabPanel,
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
    SourcePanel,
  ],
  template: `
    <div class="max-w-7xl mx-auto p-4">
      @if (subjectDetailsQuery.isPending()) {
        <div class="flex justify-center items-center py-12">
          <da-spinner />
        </div>
      } @else if (subjectDetailsQuery.isError()) {
        <div class="text-center py-12">
          <p class="text-red-500">加载失败，请稍后重试</p>
        </div>
      } @else if (subjectDetailsQuery.isSuccess()) {
        @let response = subjectDetailsQuery.data();
        @let subject = response;

        <da-subject-header [subject]="subject" />

        <da-source-panel
          class="my-8"
          [titles]="$titles()"
          (play)="onPlay($event, subject.id)"
        />

        <da-summary-card [summary]="subject.summary" />

        <da-tabs
          [(value)]="activeTab"
          (valueChange)="onTabChange($event)"
          scrollable
        >
          <da-tab value="comments"> 吐槽 </da-tab>
          <da-tab value="episodes"> 剧集 </da-tab>
          <da-tab value="characters"> 角色 </da-tab>
          <da-tab value="staff"> 制作人员 </da-tab>
          <da-tab value="relations"> 相关作品 </da-tab>
          <da-tab value="recommendations"> 推荐 </da-tab>
          <da-tab value="reviews"> 评论 </da-tab>
          <da-tab value="topics"> 讨论 </da-tab>

          @let subjectId = id();
          <da-tab-panel value="comments">
            <da-comments-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('comments')"
            />
          </da-tab-panel>

          <da-tab-panel value="episodes">
            <da-episodes-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('episodes')"
            />
          </da-tab-panel>

          <da-tab-panel value="characters">
            <da-characters-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('characters')"
            />
          </da-tab-panel>

          <da-tab-panel value="staff">
            <da-staff-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('staff')"
            />
          </da-tab-panel>

          <da-tab-panel value="relations">
            <da-relations-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('relations')"
            />
          </da-tab-panel>

          <da-tab-panel value="recommendations">
            <da-recommendations-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('recommendations')"
            />
          </da-tab-panel>

          <da-tab-panel value="reviews">
            <da-reviews-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('reviews')"
            />
          </da-tab-panel>

          <da-tab-panel value="topics">
            <da-topics-tab
              [subjectId]="subjectId"
              [visited]="visitedTabs().has('topics')"
            />
          </da-tab-panel>
        </da-tabs>
      }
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

  protected onTabChange(value: unknown) {
    this.visitTab(value as string)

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

  protected readonly $titles = computed(() => {
    const subject = this.subjectDetailsQuery.data()
    return subject ? [subject.nameCN, subject.name].filter(Boolean) : []
  })

  protected onPlay(request: PlayRequest, subjectId: number) {
    void this.router.navigate(['/kazumi/detail'], {
      queryParams: {
        q: request.item.name,
        url: request.item.url,
        policyName: request.policy.name,
        p: request.playlist,
        e: request.episode,
        id: subjectId,
        type: 'bangumi',
      },
    })
  }
}
