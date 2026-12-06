import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  type OnDestroy,
  signal,
  untracked,
} from '@angular/core'
import { takeUntilDestroyed } from '@angular/core/rxjs-interop'
import { ActivatedRoute, Router, RouterLink } from '@angular/router'
import type { MediaInfo } from '@danmaku-anywhere/extension-protocol'
import { injectQuery } from '@tanstack/angular-query'
import { concatMap, defer, type Subscription, tap } from 'rxjs'

import { ExtensionMessagingService } from '../../../core/extension/extension-messaging.service'
import { TitleService } from '../../../core/services/title.service'
import { TrackingService } from '../../../core/tracking.service'
import { VideoPlayer } from '../../../core/video-player/video-player'
import { queryKeys } from '../../../shared/query/queryKeys'
import { Button } from '../../../shared/ui/button'
import { Mascot, MascotPeek } from '../../../shared/ui/mascot'
import { Spinner } from '../../../shared/ui/spinner'
import { optionalNumberAttribute } from '../../../shared/utils/optionalNumberAttribute'
import { CommentsTab } from '../../bangumi/components/comments-tab'
import { BangumiService } from '../../bangumi/services/bangumi.service'
import {
  type PlayRequest,
  SourcePanel,
  type SourcePanelView,
  type SourceSelection,
} from '../components/source-panel'
import { KazumiService } from '../services/kazumi.service'
import { MediaHeaderRules } from '../services/media-header-rules'
import { decodeEntities } from '../utils/title-match'

const SLOW_LOAD_MS = 1500

@Component({
  selector: 'da-kazumi-detail-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    Button,
    VideoPlayer,
    Spinner,
    Mascot,
    MascotPeek,
    RouterLink,
    CommentsTab,
    SourcePanel,
  ],
  template: `
    <div
      class="grid grid-cols-1 items-start gap-x-8 gap-y-6 xl:grid-cols-[minmax(0,1fr)_26rem]"
    >
      <div class="flex min-w-0 flex-col gap-4">
        <div class="flex min-h-14 items-end pr-28">
          <h1 class="min-w-0 text-2xl font-bold">
            @if ($isNotFound()) {
              找不到这个片源或视频
            } @else {
              @if ($showLink(); as link) {
                <a
                  class="hover:text-primary hover:underline"
                  [routerLink]="link"
                  >{{ $showTitle() }}</a
                >
              } @else {
                {{ $showTitle() }}
              }
              @if ($selectedEpisode(); as episode) {
                <span class="font-semibold text-muted-foreground">
                  {{ episode.name }}</span
                >
              }
            }
          </h1>
        </div>

        <div class="relative">
          <da-mascot-peek [visible]="$peek()" [size]="96" />
          <da-video-player
            class="relative block overflow-hidden rounded-xl"
            [videoUrl]="$videoUrl()"
            [title]="$fullTitle()"
            [poster]="$posterUrl()"
            [showOverlay]="$showOverlay()"
            [hasPrevious]="$hasPrevious()"
            [hasNext]="$hasNext()"
            (previousEpisode)="goToEpisode($episodeIndex() - 1)"
            (nextEpisode)="goToEpisode($episodeIndex() + 1)"
          >
            <ng-template #content>
              <div
                class="flex size-full flex-col items-center justify-center gap-3 p-6 text-center text-white"
              >
                @if ($isLoading()) {
                  <da-spinner />
                  <p class="font-semibold">正在加载视频</p>
                  <p class="text-sm text-white/70">{{ $sourceLabel() }}</p>
                  @if ($isSlow()) {
                    <button
                      daButton
                      class="pointer-events-auto"
                      severity="secondary"
                      variant="outlined"
                      label="换片源"
                      (click)="openSources()"
                    ></button>
                  }
                } @else if (episodesQuery.isError()) {
                  <da-mascot pose="knot" [size]="120" />
                  <p class="text-lg font-bold">选集没加载出来</p>
                  <div
                    class="pointer-events-auto flex flex-wrap justify-center gap-2"
                  >
                    <button
                      daButton
                      label="重试"
                      (click)="episodesQuery.refetch()"
                    ></button>
                    <button
                      daButton
                      severity="secondary"
                      variant="outlined"
                      label="换片源"
                      (click)="openSources()"
                    ></button>
                  </div>
                } @else if ($isVideoUrlError()) {
                  <da-mascot pose="knot" [size]="120" />
                  <p class="text-lg font-bold">
                    {{ $sourceLabel() }} 掉链子了，这集没加载出来
                  </p>
                  <div
                    class="pointer-events-auto flex flex-wrap justify-center gap-2"
                  >
                    <button
                      daButton
                      label="换片源"
                      (click)="openSources()"
                    ></button>
                    <button
                      daButton
                      severity="secondary"
                      variant="outlined"
                      label="重试"
                      (click)="reload()"
                    ></button>
                  </div>
                } @else if (!$selectedEpisode()) {
                  <p class="text-lg font-bold">选一集开始看</p>
                }
              </div>
            </ng-template>
          </da-video-player>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          @if ($mediaList().length > 1) {
            <span class="text-sm text-muted-foreground">视频地址</span>
            @for (media of $mediaList(); track media.src) {
              <button
                daButton
                size="small"
                [severity]="media.src === $videoUrl() ? 'primary' : 'secondary'"
                variant="outlined"
                [label]="media.contentType + ' ' + ($index + 1)"
                [attr.aria-pressed]="media.src === $videoUrl()"
                (click)="$videoUrl.set(media.src)"
              ></button>
            }
          }
          <span class="flex-1"></span>
          <button
            daButton
            severity="secondary"
            variant="outlined"
            label="上一集"
            [disabled]="!$hasPrevious()"
            (click)="goToEpisode($episodeIndex() - 1)"
          ></button>
          <button
            daButton
            label="下一集"
            [disabled]="!$hasNext()"
            (click)="goToEpisode($episodeIndex() + 1)"
          ></button>
        </div>

        @if (type() === 'bangumi' && id(); as bgmId) {
          <section class="flex flex-col gap-2">
            <h2 class="text-lg font-bold">吐槽</h2>
            <da-comments-tab [subjectId]="bgmId" [visited]="true" />
          </section>
        }
      </div>

      <da-source-panel
        class="xl:sticky xl:top-4"
        [titles]="$titles()"
        [current]="$selection()"
        [(view)]="$panelView"
        (play)="onPlay($event)"
      />
    </div>
  `,
})
export class KazumiDetailPage implements OnDestroy {
  private readonly kazumiService = inject(KazumiService)
  private readonly titleService = inject(TitleService)
  private readonly bangumiService = inject(BangumiService)
  private readonly router = inject(Router)
  private readonly route = inject(ActivatedRoute)
  private readonly trackingService = inject(TrackingService)
  private readonly destroyRef = inject(DestroyRef)
  private readonly headerRules = new MediaHeaderRules(
    inject(ExtensionMessagingService)
  )

  // query params
  readonly id = input(undefined, { transform: optionalNumberAttribute })
  readonly type = input<string>()
  readonly q = input<string>()
  readonly url = input<string>()
  readonly policyName = input<string>()
  readonly p = input(undefined, { transform: optionalNumberAttribute })
  readonly e = input(undefined, { transform: optionalNumberAttribute })

  protected readonly $panelView = signal<SourcePanelView>('episodes')

  protected readonly $policy = computed(() => {
    const policyName = this.policyName()
    const policies = this.kazumiService.localPoliciesQuery.data()
    return policies?.find((p) => p.name === policyName) ?? null
  })

  protected readonly $isNotFound = computed(() => {
    if (!this.q() || !this.url() || !this.policyName()) {
      return true
    }
    return this.kazumiService.localPoliciesQuery.isSuccess() && !this.$policy()
  })

  protected readonly episodesQuery = injectQuery(() => {
    const url = this.url()
    const policy = this.$policy()
    if (!url || !policy) {
      return {
        queryKey: queryKeys.kazumi.chaptersDisabled(),
        queryFn: () => Promise.resolve([]),
        enabled: false,
      }
    }
    return this.kazumiService.getChaptersQueryOptions(url, policy)
  })

  protected readonly bangumiSubjectQuery = injectQuery(() => {
    const id = this.id()
    return {
      // oxlint-disable-next-line typescript/no-non-null-assertion -- checked in 'enabled'
      ...this.bangumiService.getSubjectDetailsQueryOptions(id!),
      enabled: this.type() === 'bangumi' && !!id,
    }
  })

  protected readonly $playlistIndex = computed(() => this.p() ?? 0)
  protected readonly $episodeIndex = computed(() => this.e() ?? 0)

  protected readonly $playlist = computed(
    () => this.episodesQuery.data()?.[this.$playlistIndex()] ?? []
  )

  protected readonly $selectedEpisode = computed(
    () => this.$playlist()[this.$episodeIndex()] ?? null
  )

  protected readonly $hasPrevious = computed(() => this.$episodeIndex() > 0)
  protected readonly $hasNext = computed(
    () => this.$episodeIndex() < this.$playlist().length - 1
  )

  protected readonly $mediaList = signal<MediaInfo[]>([])
  protected readonly $videoUrl = signal<string | undefined>(undefined)
  protected readonly $isVideoUrlLoading = signal(false)
  protected readonly $isVideoUrlError = signal(false)
  protected readonly $isSlow = signal(false)

  protected readonly $isLoading = computed(
    () => this.episodesQuery.isPending() || this.$isVideoUrlLoading()
  )

  protected readonly $peek = computed(() => this.$isLoading() && this.$isSlow())

  protected readonly $showOverlay = computed(
    () =>
      this.$isLoading() ||
      this.$isVideoUrlError() ||
      this.episodesQuery.isError() ||
      !this.$selectedEpisode()
  )

  protected readonly $subject = computed(() =>
    this.type() === 'bangumi' ? (this.bangumiSubjectQuery.data() ?? null) : null
  )

  protected readonly $showTitle = computed(() => {
    const subject = this.$subject()
    return subject?.nameCN || subject?.name || decodeEntities(this.q() ?? '')
  })

  protected readonly $showLink = computed(() => {
    const id = this.id()
    return this.type() === 'bangumi' && id ? ['/details', id] : null
  })

  protected readonly $titles = computed(() => {
    const subject = this.$subject()
    return [
      subject?.nameCN,
      subject?.name,
      decodeEntities(this.q() ?? ''),
    ].filter((title): title is string => !!title)
  })

  protected readonly $selection = computed<SourceSelection | null>(() => {
    const url = this.url()
    const policyName = this.policyName()
    if (!url || !policyName) {
      return null
    }
    return {
      policyName,
      url,
      title: this.q() ?? '',
      playlist: this.$playlistIndex(),
      episode: this.$episodeIndex(),
    }
  })

  protected readonly $sourceLabel = computed(() => {
    const name = this.policyName() ?? ''
    const lists = this.episodesQuery.data()?.length ?? 0
    return lists > 1 ? `${name} 线路${this.$playlistIndex() + 1}` : name
  })

  protected readonly $posterUrl = computed(() => {
    const subject = this.$subject()
    return subject?.images?.large || subject?.images?.common || ''
  })

  protected readonly $fullTitle = computed(() => {
    const episode = this.$selectedEpisode()?.name
    return episode ? `${this.$showTitle()} ${episode}` : this.$showTitle()
  })

  constructor() {
    effect(() => {
      this.titleService.setPageTitle(this.$showTitle() || null)
    })
    this.destroyRef.onDestroy(() => this.titleService.setPageTitle(null))

    effect(() => {
      const episode = this.$selectedEpisode()
      if (episode) {
        untracked(() => this.loadEpisode(episode.url))
      }
    })

    effect((onCleanup) => {
      this.$isSlow.set(false)
      if (!this.$isLoading()) {
        return
      }
      const timer = setTimeout(() => this.$isSlow.set(true), SLOW_LOAD_MS)
      onCleanup(() => clearTimeout(timer))
    })
  }

  ngOnDestroy() {
    this.mediaSubscription?.unsubscribe()
    void this.headerRules.releaseAll()
  }

  protected goToEpisode(index: number) {
    if (index < 0 || index >= this.$playlist().length) {
      return
    }
    this.trackingService.track('changeEpisode', {
      episode: this.$playlist()[index],
    })
    this.updateUrlParams({ e: index })
  }

  protected openSources() {
    this.$panelView.set('sources')
  }

  protected reload() {
    const episode = this.$selectedEpisode()
    if (episode) {
      this.kazumiService.forgetMediaInfo(episode.url)
      this.loadEpisode(episode.url)
    }
  }

  protected onPlay(request: PlayRequest) {
    this.$panelView.set('episodes')
    if (
      request.policy.name === this.policyName() &&
      request.item.url === this.url()
    ) {
      this.updateUrlParams({ p: request.playlist, e: request.episode })
      return
    }
    this.trackingService.track('clickKazumiSearchResult', {
      item: request.item,
      policy: request.policy,
    })
    this.updateUrlParams({
      q: request.item.name,
      url: request.item.url,
      policyName: request.policy.name,
      p: request.playlist,
      e: request.episode,
    })
  }

  private updateUrlParams(params: Record<string, string | number>) {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: params,
      queryParamsHandling: 'merge',
      replaceUrl: true,
    })
  }

  private mediaSubscription: Subscription | null = null

  private loadEpisode(url: string) {
    this.$isVideoUrlLoading.set(true)
    this.$isVideoUrlError.set(false)
    this.$mediaList.set([])
    // An empty URL unloads the current video.
    this.$videoUrl.set('')
    void this.headerRules.releaseAll()
    this.mediaSubscription?.unsubscribe()

    const isCurrent = () => this.$selectedEpisode()?.url === url

    this.mediaSubscription = defer(() =>
      this.kazumiService.getMediaInfoStream(url).pipe(
        concatMap(async (mediaInfo) => {
          await this.headerRules.ensureAll(url, mediaInfo)
          return mediaInfo
        }),
        tap((mediaInfo) => {
          this.trackingService.track('fetchMediaInfo', {
            mediaInfo,
            episode: this.$selectedEpisode(),
            show: { title: this.q(), url: this.url(), policy: this.$policy() },
          })
          if (mediaInfo[0] && !this.$videoUrl()) {
            this.$videoUrl.set(mediaInfo[0].src)
          }
          this.$mediaList.set(mediaInfo)
        })
      )
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (err: unknown) => {
          console.warn('Failed to get the episode media', err)
          this.$isVideoUrlLoading.set(false)
          if (isCurrent() && this.$mediaList().length === 0) {
            this.$isVideoUrlError.set(true)
          }
        },
        complete: () => {
          this.$isVideoUrlLoading.set(false)
          if (isCurrent() && this.$mediaList().length === 0) {
            this.$isVideoUrlError.set(true)
          }
        },
      })
  }
}
