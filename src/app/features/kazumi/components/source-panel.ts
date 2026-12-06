import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  untracked,
} from '@angular/core'
import type { KazumiPolicy } from '@danmaku-anywhere/extension-protocol'
import { injectQuery } from '@tanstack/angular-query'

import { queryKeys } from '../../../shared/query/queryKeys'
import { Button } from '../../../shared/ui/button'
import { Mascot } from '../../../shared/ui/mascot'
import { Skeleton } from '../../../shared/ui/skeleton'
import { SettingsService } from '../../settings/settings.service'
import { KazumiService } from '../services/kazumi.service'
import {
  SourceFinder,
  type SourceItem,
  type SourcePick,
} from '../services/source-finder'
import { decodeEntities } from '../utils/title-match'
import { SourceResults } from './source-results'

export interface SourceSelection {
  policyName: string
  url: string
  title: string
  playlist: number
  episode: number
}

export interface PlayRequest {
  policy: KazumiPolicy
  item: SourceItem
  playlist: number
  episode: number
}

export type SourcePanelView = 'episodes' | 'sources'

@Component({
  selector: 'da-source-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Button, Mascot, Skeleton, SourceResults],
  providers: [SourceFinder],
  host: {
    class:
      'flex flex-col gap-4 rounded-xl border border-content-border bg-content p-4',
    role: 'region',
    'aria-label': '片源和选集',
  },
  template: `
    @if ($noPolicies()) {
      <div class="flex flex-col items-center gap-3 py-2 text-center">
        <da-mascot pose="emptybox" [size]="120" />
        <h2 class="text-lg font-bold">还没装片源呢</h2>
        <p class="text-muted-foreground">
          空箱子可放不出番剧，先装几个推荐片源吧。
        </p>
        <div class="flex flex-wrap justify-center gap-2">
          <button
            daButton
            label="安装推荐片源"
            [loading]="kazumiService.addRecommendedPolicyMutation.isPending()"
            (click)="kazumiService.addRecommendedPolicyMutation.mutate()"
          ></button>
          <button
            daButton
            severity="secondary"
            variant="outlined"
            label="手动导入"
            (click)="settingsService.show('kazumi-import')"
          ></button>
        </div>
      </div>
    } @else if ($view() === 'episodes' && $chosen(); as chosen) {
      <div class="flex items-center gap-3">
        <div class="flex min-w-0 flex-1 flex-col">
          <span class="font-bold">{{ chosen.policy.name }}</span>
          <span class="truncate text-sm text-muted-foreground">
            {{ decode(chosen.item.name) }}
          </span>
        </div>
        <button
          daButton
          severity="secondary"
          variant="outlined"
          [label]="$switchLabel()"
          (click)="openSources()"
        ></button>
      </div>

      @if ($playlists().length > 1) {
        <div
          role="tablist"
          aria-label="线路"
          class="flex gap-1 rounded-lg bg-surface-100 p-1 dark:bg-surface-800"
        >
          @for (list of $playlists(); track $index) {
            <button
              role="tab"
              type="button"
              class="h-9 flex-1 rounded-md text-sm font-semibold transition-colors"
              [class]="
                $index === $playlist()
                  ? 'bg-content text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              "
              [attr.aria-selected]="$index === $playlist()"
              (click)="$playlist.set($index)"
            >
              线路{{ $index + 1 }}
            </button>
          }
        </div>
      }

      @if (chaptersQuery.isPending()) {
        <div
          class="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2"
        >
          @for (i of placeholders; track i) {
            <da-skeleton width="100%" height="44px" />
          }
        </div>
      } @else if (chaptersQuery.isError()) {
        <div class="flex flex-col items-start gap-2">
          <p>选集没加载出来。</p>
          <button
            daButton
            severity="secondary"
            variant="outlined"
            label="重试"
            (click)="chaptersQuery.refetch()"
          ></button>
        </div>
      } @else if ($episodes().length === 0) {
        <p class="text-muted-foreground">这个片源里没有剧集，换一个试试。</p>
      } @else {
        <ol
          class="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2"
          aria-label="选集"
        >
          @for (episode of $episodes(); track episode.url) {
            @let playing = $index === $playingIndex();
            <li class="contents">
              <button
                type="button"
                class="h-11 truncate rounded-lg border px-2 text-sm font-semibold transition-colors"
                [class]="
                  playing
                    ? 'border-primary bg-primary-tag text-primary-tag-foreground'
                    : 'border-transparent bg-surface-100 hover:border-primary dark:bg-surface-800'
                "
                [attr.aria-current]="playing ? 'true' : null"
                [title]="episode.name"
                (click)="playEpisode(chosen, $index)"
              >
                {{ episode.name }}
              </button>
            </li>
          }
        </ol>
      }
    } @else {
      <da-source-results
        [titles]="$altTitles()"
        [chosen]="$chosen()"
        (choose)="choose($event)"
        (back)="view.set('episodes')"
      />
    }
  `,
})
export class SourcePanel {
  // The show's titles, best first. The first one is what gets searched.
  titles = input.required<string[]>()
  current = input<SourceSelection | null>(null)
  view = model<SourcePanelView>('episodes')

  play = output<PlayRequest>()

  protected readonly kazumiService = inject(KazumiService)
  protected readonly settingsService = inject(SettingsService)
  protected readonly finder = inject(SourceFinder)

  protected readonly placeholders = [1, 2, 3, 4, 5, 6, 7, 8]

  protected readonly $noPolicies = computed(
    () =>
      this.kazumiService.localPoliciesQuery.isSuccess() &&
      this.kazumiService.localPoliciesQuery.data().length === 0
  )

  protected readonly $altTitles = computed(() => {
    const seen = new Set<string>()
    return this.titles()
      .map((title) => title.trim())
      .filter((title) => {
        if (!title || seen.has(title)) {
          return false
        }
        seen.add(title)
        return true
      })
  })

  private readonly $currentPick = computed<SourcePick | null>(() => {
    const current = this.current()
    if (!current) {
      return null
    }
    const policy = this.finder
      .$policies()
      .find((p) => p.name === current.policyName)
    if (!policy) {
      return null
    }
    return {
      policy,
      item: { name: current.title, url: current.url },
    }
  })

  protected readonly $chosen = linkedSignal<SourcePick | null>(
    () => this.$currentPick() ?? this.finder.$pick()
  )

  protected readonly $view = computed<SourcePanelView>(() =>
    this.$chosen() ? this.view() : 'sources'
  )

  private readonly $isCurrent = computed(() => {
    const chosen = this.$chosen()
    const current = this.current()
    return (
      !!chosen &&
      !!current &&
      chosen.policy.name === current.policyName &&
      chosen.item.url === current.url
    )
  })

  protected readonly chaptersQuery = injectQuery(() => {
    const chosen = this.$chosen()
    if (!chosen) {
      return {
        queryKey: queryKeys.kazumi.chaptersDisabled(),
        queryFn: () => Promise.resolve([] as SourceItem[][]),
        enabled: false,
      }
    }
    return this.kazumiService.getChaptersQueryOptions(
      chosen.item.url,
      chosen.policy
    )
  })

  protected readonly $playlists = computed(
    () => this.chaptersQuery.data() ?? []
  )

  protected readonly $playlist = linkedSignal(() =>
    this.$isCurrent() ? (this.current()?.playlist ?? 0) : 0
  )

  protected readonly $episodes = computed(
    () => this.$playlists()[this.$playlist()] ?? []
  )

  protected readonly $playingIndex = computed(() => {
    const current = this.current()
    if (
      !current ||
      !this.$isCurrent() ||
      current.playlist !== this.$playlist()
    ) {
      return -1
    }
    return current.episode
  })

  protected readonly $switchLabel = computed(() => {
    const others = this.finder
      .$found()
      .filter((source) => source.policy.name !== this.$chosen()?.policy.name)
    return others.length ? `换片源 · 还有 ${others.length} 个` : '换片源'
  })

  constructor() {
    // The watch page already knows its source, so it only searches once the
    // user asks to switch.
    effect(() => {
      const titles = this.$altTitles()
      const wantsSearch = !this.current() || this.view() === 'sources'
      const policiesReady = this.kazumiService.localPoliciesQuery.isSuccess()
      if (titles.length && wantsSearch && policiesReady) {
        untracked(() => this.finder.start(titles[0], titles))
      }
    })
  }

  protected openSources() {
    this.view.set('sources')
    this.finder.searchAll()
  }

  protected choose(pick: SourcePick) {
    this.$chosen.set(pick)
    this.view.set('episodes')
  }

  protected playEpisode(chosen: SourcePick, episode: number) {
    this.play.emit({
      policy: chosen.policy,
      item: chosen.item,
      playlist: this.$playlist(),
      episode,
    })
  }

  protected decode(text: string) {
    return decodeEntities(text)
  }
}
