import { computed, DestroyRef, Injectable, inject, signal } from '@angular/core'
import type { KazumiPolicy } from '@danmaku-anywhere/extension-protocol'
import { QueryClient } from '@tanstack/angular-query'

import { serializeError } from '../../../shared/utils/serializeError'
import { isSameTitle } from '../utils/title-match'
import { KazumiService } from './kazumi.service'

export interface SourceItem {
  name: string
  url: string
}

export type SourceStatus =
  | 'queued'
  | 'searching'
  | 'found'
  | 'empty'
  | 'error'
  | 'unsupported'

export interface SourceResult {
  policy: KazumiPolicy
  status: SourceStatus
  items: SourceItem[]
  // The first item whose title matches one of the show's titles.
  exact: SourceItem | null
  error?: string
}

export interface SourcePick {
  policy: KazumiPolicy
  item: SourceItem
}

const PARALLEL = 3

const isSettled = (status: SourceStatus) =>
  status !== 'queued' && status !== 'searching'

// Searches the installed sources in the user's priority order and stops once
// it can name a winner: the highest ranked source with an exact title match.
// searchAll() keeps going through the rest, for when the user wants to choose.
@Injectable()
export class SourceFinder {
  private readonly kazumiService = inject(KazumiService)
  private readonly queryClient = inject(QueryClient)

  private readonly $_keyword = signal('')
  readonly $keyword = this.$_keyword.asReadonly()
  private readonly $titles = signal<string[]>([])
  private readonly $results = signal(new Map<string, SourceResult>())
  private readonly $_searchAll = signal(false)
  readonly $searchAll = this.$_searchAll.asReadonly()

  private run = { id: 0, active: 0 }

  readonly $policies = computed(
    () => this.kazumiService.localPoliciesQuery.data() ?? []
  )

  readonly $sources = computed<SourceResult[]>(() => {
    const results = this.$results()
    return this.$policies().map(
      (policy) =>
        results.get(policy.name) ?? {
          policy,
          status: this.kazumiService.canRun(policy) ? 'queued' : 'unsupported',
          items: [],
          exact: null,
        }
    )
  })

  readonly $pick = computed<SourcePick | null>(() => {
    const sources = this.$sources()
    for (const source of sources) {
      if (source.exact) {
        return { policy: source.policy, item: source.exact }
      }
      if (!isSettled(source.status)) {
        return null
      }
    }
    const first = sources.find((source) => source.items.length > 0)
    return first ? { policy: first.policy, item: first.items[0] } : null
  })

  readonly $isSearching = computed(() =>
    this.$sources().some((source) => source.status === 'searching')
  )

  // Nothing left to do for the current mode.
  readonly $isDone = computed(() => {
    if (this.$isSearching()) {
      return false
    }
    if (!this.$_searchAll() && this.$pick()) {
      return true
    }
    return this.$sources().every((source) => isSettled(source.status))
  })

  readonly $found = computed(() =>
    this.$sources().filter((source) => source.items.length > 0)
  )
  readonly $failed = computed(() =>
    this.$sources().filter((source) => source.status === 'error')
  )
  readonly $searchedCount = computed(
    () =>
      this.$sources().filter(
        (source) =>
          source.status !== 'queued' && source.status !== 'unsupported'
      ).length
  )

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.run = { id: this.run.id + 1, active: 0 }
    })
  }

  start(keyword: string, titles: string[] = [keyword]) {
    const trimmed = keyword.trim()
    if (!trimmed) {
      return
    }
    this.$titles.set(titles.length ? titles : [trimmed])
    if (trimmed === this.$_keyword()) {
      this.pump()
      return
    }
    this.$_keyword.set(trimmed)
    this.$results.set(new Map())
    this.run = { id: this.run.id + 1, active: 0 }
    // The service's limiter drops searches for any other keyword as stale.
    this.kazumiService.updateQuery(trimmed)
    this.pump()
  }

  searchAll() {
    this.$_searchAll.set(true)
    this.pump()
  }

  retryFailed() {
    this.$results.update((results) => {
      const next = new Map(results)
      for (const [name, result] of next) {
        if (result.status === 'error') {
          next.delete(name)
        }
      }
      return next
    })
    this.pump()
  }

  private pump() {
    const run = this.run
    if (!this.$_keyword()) {
      return
    }
    while (run.active < PARALLEL && run === this.run) {
      if (!this.$_searchAll() && this.$pick()) {
        return
      }
      const next = this.$sources().find((source) => source.status === 'queued')
      if (!next) {
        return
      }
      run.active++
      void this.searchOne(next.policy).finally(() => {
        run.active--
        if (run === this.run) {
          this.pump()
        }
      })
    }
  }

  private async searchOne(policy: KazumiPolicy) {
    const run = this.run
    const keyword = this.$_keyword()
    this.setResult(policy, { status: 'searching', items: [], exact: null })
    try {
      const items = await this.queryClient.fetchQuery(
        this.kazumiService.getSearchQueryOptions(keyword, policy)
      )
      if (run !== this.run) {
        return
      }
      const titles = this.$titles()
      this.setResult(policy, {
        status: items.length ? 'found' : 'empty',
        items,
        exact:
          items.find((item) =>
            titles.some((title) => isSameTitle(item.name, title))
          ) ?? null,
      })
    } catch (error) {
      if (run !== this.run) {
        return
      }
      this.setResult(policy, {
        status: 'error',
        items: [],
        exact: null,
        error: serializeError(error),
      })
    }
  }

  private setResult(
    policy: KazumiPolicy,
    result: Omit<SourceResult, 'policy'>
  ) {
    this.$results.update((results) =>
      new Map(results).set(policy.name, { policy, ...result })
    )
  }
}
