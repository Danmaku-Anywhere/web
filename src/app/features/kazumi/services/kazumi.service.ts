import {
  computed,
  effect,
  Injectable,
  inject,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core'
import {
  isXPathPolicy,
  type KazumiPolicy,
  type MediaInfo,
} from '@danmaku-anywhere/extension-protocol'
import {
  injectMutation,
  injectQuery,
  QueryClient,
  queryOptions,
} from '@tanstack/angular-query'
import Dexie, { type Table } from 'dexie'
import {
  EMPTY,
  lastValueFrom,
  type Observable,
  scan,
  shareReplay,
  startWith,
} from 'rxjs'

import { environment } from '../../../../environments/environment'
import { ExtensionMessagingService } from '../../../core/extension/extension-messaging.service'
import { ExtensionService } from '../../../core/extension/extension.service'
import { extensionReleaseWith } from '../../../core/extension/extensionFeatures'
import { queryKeys } from '../../../shared/query/queryKeys'
import { createLimiter } from '../../../shared/utils/createLimiter'
import { sortArrayByOrder } from '../../../shared/utils/utils'
import { withTimeout } from '../../../shared/utils/withTimeout'
import { normalizeStoredPolicy } from '../utils/normalize-stored-policy'
import { getManifest, getPolicy } from './kazumi-api'
import { KazumiSearchPreferences } from './kazumi-search-preferences'

interface Setting<T> {
  key: string
  value: T
}

type PolicyOrder = string[]
const POLICY_ORDER_KEY = 'policyOrder'

// Each rule search opens its own browser window in the extension, so searches
// share one slot pool no matter who starts them or which keyword they belong
// to.
const SEARCH_CONCURRENCY = 3

const MANIFEST_STALE_TIME_MS = 60 * 60 * 1000

class KazumiDb extends Dexie {
  policies!: Table<KazumiPolicy, string>
  settings!: Table<Setting<unknown>, string>

  constructor() {
    super('KazumiDatabase')

    this.version(1).stores({
      policies: '&name',
      settings: '&key',
    })
  }

  async setOrder(order: PolicyOrder) {
    return this.settings.put({ key: POLICY_ORDER_KEY, value: order })
  }

  async getOrders() {
    const item = await this.settings.get(POLICY_ORDER_KEY)
    if (item) {
      return item.value as PolicyOrder
    }
    return undefined
  }
}

export interface MediaSearchDetails {
  // url of the show
  url: string
  // title of the show
  title: string
  policy: KazumiPolicy
}

export const API_MODE_UNSUPPORTED = `该规则使用 API 模式，需要 Danmaku Anywhere 扩展 v${extensionReleaseWith('kazumiApiMode')} 或以上版本，请更新扩展后再使用`

@Injectable({
  providedIn: 'root',
})
export class KazumiService {
  private readonly db = new KazumiDb()
  private readonly extensionMessagingService = inject(ExtensionMessagingService)
  private readonly extensionService = inject(ExtensionService)
  private readonly queryClient = inject(QueryClient)
  private readonly searchPreferences = inject(KazumiSearchPreferences)
  private readonly searchSlots = createLimiter(SEARCH_CONCURRENCY)

  // active policy for tab
  private readonly $_activePolicy = signal<KazumiPolicy | null>(null)
  readonly $activePolicy = this.$_activePolicy.asReadonly()

  // search query
  private readonly $_searchQuery = signal('')
  readonly $searchQuery = this.$_searchQuery.asReadonly()

  // for policy imports
  private readonly $_inProgressImports = signal(new Set<string>())
  readonly $inProgressImports = this.$_inProgressImports.asReadonly()

  // why the last import of each policy failed, keyed by policy name
  private readonly $_importErrors = signal(new Map<string, string>())
  readonly $importErrors = this.$_importErrors.asReadonly()

  // Rule tabs the user opened for the current keyword, searched even when the
  // search-all switch is off. A new keyword starts over with the active tab.
  private readonly $_visitedTabs = linkedSignal<string, Set<string>>({
    source: this.$_searchQuery,
    computation: () => new Set<string>(),
  })

  // the search result to load episodes for
  private readonly $_mediaSearchDetails = signal<MediaSearchDetails | null>(
    null
  )
  readonly $searchDetails = this.$_mediaSearchDetails.asReadonly()
  readonly $hasSearchDetails = computed(() => this.$searchDetails() !== null)

  readonly $hasOutdatedPolicy = computed(() => {
    if (
      !this.manifestsQuery.isSuccess() ||
      !this.localPoliciesQuery.isSuccess()
    ) {
      return false
    }
    const manifests = this.manifestsQuery.data()
    return this.localPoliciesQuery.data().some((p) => {
      const match = manifests.find((m) => {
        return m.name === p.name
      })
      return !!(match && match.version !== p.version)
    })
  })

  readonly $hasPolicies = computed(() => {
    const policies = this.localPoliciesQuery.data()
    if (policies) {
      return policies.length > 0
    }
    return false
  })

  private readonly localPoliciesOptions = queryOptions({
    queryFn: async () => {
      const policies = (await this.db.policies.toArray()).map(
        normalizeStoredPolicy
      )
      const orderSetting = await this.db.getOrders()

      return sortArrayByOrder(policies, orderSetting, (p) => p.name)
    },
    queryKey: queryKeys.kazumi.local.all(),
  })

  private readonly manifestsOptions = queryOptions({
    queryFn: async () => {
      const result = await withTimeout(getManifest(environment.apiRoot), 5000)
      if (!result.success) {
        throw result.error
      }
      return result.data
    },
    queryKey: queryKeys.kazumi.manifest.all(),
    staleTime: MANIFEST_STALE_TIME_MS,
  })

  readonly localPoliciesQuery = injectQuery(() => this.localPoliciesOptions)

  readonly manifestsQuery = injectQuery(() => this.manifestsOptions)

  loadLocalPolicies() {
    return this.queryClient.query(this.localPoliciesOptions)
  }

  loadManifests() {
    return this.queryClient.query(this.manifestsOptions)
  }

  readonly orderQuery = injectQuery(() => {
    return {
      queryFn: async () => {
        const order = await this.db.getOrders()
        return order || []
      },
      queryKey: queryKeys.kazumi.settings.order(),
    }
  })

  readonly addPolicyMutation = injectMutation(() => ({
    mutationKey: queryKeys.kazumi.local.all(),
    mutationFn: async (name: string) => {
      const policy = await withTimeout(
        getPolicy(environment.apiRoot, `${name}.json`),
        5000
      )
      if (!policy.success) {
        throw policy.error
      }
      const policyData = policy.data

      if (!this.canRun(policyData)) {
        throw new Error(API_MODE_UNSUPPORTED)
      }

      await this.db.transaction(
        'rw',
        this.db.policies,
        this.db.settings,
        async () => {
          const isExisting = !!(await this.db.policies.get(policyData.name))
          await this.db.policies.put(policyData)

          if (!isExisting) {
            const order = (await this.db.getOrders()) ?? []
            await this.db.setOrder([...order, policyData.name])
          }
        }
      )
      void this.queryClient.invalidateQueries({
        queryKey: queryKeys.kazumi.settings.order(),
      })
      void this.queryClient.invalidateQueries({
        queryKey: queryKeys.kazumi.local.rule(name),
      })
      return name
    },
    onMutate: (name) => {
      this.$_importErrors.update((errors) => {
        const next = new Map(errors)
        next.delete(name)
        return next
      })
      this.$_inProgressImports.update((s) => new Set(s).add(name))
    },
    onError: (error, name) => {
      const reason = error instanceof Error ? error.message : String(error)
      this.$_importErrors.update((errors) => new Map(errors).set(name, reason))
    },
    onSettled: (_, __, name) => {
      this.$_inProgressImports.update((s) => {
        const newSet = new Set(s)
        newSet.delete(name)
        return newSet
      })
    },
  }))

  readonly deletePolicyMutation = injectMutation(() => ({
    mutationKey: queryKeys.kazumi.local.all(),
    mutationFn: async (name: string) => {
      await this.db.transaction(
        'rw',
        this.db.policies,
        this.db.settings,
        async () => {
          await this.db.policies.delete(name)
          const orderSetting = this.orderQuery.data()
          // if an order is set, remove the deleted policy's name from it
          if (orderSetting) {
            const newOrder = orderSetting.filter((pName) => pName !== name)
            this.updatePolicyOrderMutation.mutate(newOrder)
          }
        }
      )
      void this.queryClient.invalidateQueries({
        queryKey: queryKeys.kazumi.local.rule(name),
      })
      return name
    },
  }))

  readonly addRecommendedPolicyMutation = injectMutation(() => ({
    mutationKey: queryKeys.kazumi.local.all(),
    mutationFn: async () => {
      const manifest = await this.loadManifests()

      const recommendedKeys = ['dlma', '7sefun', 'ffdm', 'yinghua']

      await Promise.allSettled(
        manifest
          .filter((m) => recommendedKeys.includes(m.name))
          .map((policy) => {
            return this.addPolicyMutation.mutateAsync(policy.name)
          })
      )
    },
  }))

  readonly updatePolicyOrderMutation = injectMutation(() => ({
    mutationFn: async (order: PolicyOrder) => {
      return this.db.setOrder(order)
    },
    onSuccess: () => {
      void this.queryClient.invalidateQueries({
        queryKey: queryKeys.kazumi.settings.order(),
      })
      void this.queryClient.invalidateQueries({
        queryKey: queryKeys.kazumi.local.all(),
      })
    },
  }))

  constructor() {
    // set active policy when allPoliciesQuery resolves
    effect(() => {
      if (
        !untracked(this.$_activePolicy) &&
        this.localPoliciesQuery.isSuccess() &&
        this.localPoliciesQuery.data().length
      ) {
        this.setActivePolicy(this.localPoliciesQuery.data()[0])
      }
    })

    // update visitedTabs when _activePolicy changes
    effect(() => {
      const activePolicy = this.$_activePolicy()
      // skip if there is no query
      if (!activePolicy || !this.$_searchQuery()) {
        return
      }
      this.$_visitedTabs.update((tabs) => new Set(tabs).add(activePolicy.name))
    })
  }

  canRun(policy: KazumiPolicy): boolean {
    return (
      isXPathPolicy(policy) || this.extensionService.supports('kazumiApiMode')
    )
  }

  isRuleSearched(name: string): boolean {
    return (
      this.searchPreferences.$searchAllRules() || this.$_visitedTabs().has(name)
    )
  }

  getSearchQueryOptions(keyword: string, policy: KazumiPolicy) {
    const trimmedKeyword = keyword.trim()
    return queryOptions({
      // The queryFn must not read TanStack's abort signal: that would make
      // TanStack cancel the search, extension window and all, as soon as the
      // user leaves the page. Searches the user has moved on from are skipped
      // by the limiter instead, when their turn comes.
      queryFn: () => {
        return this.searchSlots(
          () =>
            lastValueFrom(
              this.extensionMessagingService.single('kazumiSearch', {
                keyword: trimmedKeyword,
                policy,
              })
            ),
          {
            isStale: () => this.$_searchQuery().trim() !== trimmedKeyword,
            isUrgent: () => this.$_activePolicy()?.name === policy.name,
          }
        )
      },
      queryKey: queryKeys.kazumi.local.search(policy.name, trimmedKeyword),
      enabled:
        !!trimmedKeyword &&
        this.canRun(policy) &&
        this.isRuleSearched(policy.name),
      staleTime: Number.POSITIVE_INFINITY,
    })
  }

  getChaptersQueryOptions(url: string, policy: KazumiPolicy) {
    return queryOptions({
      queryFn: async () => {
        const playlists = await lastValueFrom(
          this.extensionMessagingService.single('kazumiGetChapters', {
            url,
            policy,
          })
        )
        return playlists
      },
      queryKey: queryKeys.kazumi.local.chapters(policy.name, url),
      staleTime: Number.POSITIVE_INFINITY,
    })
  }

  private mediaStreamCache = new Map<
    string,
    {
      timestamp: number
      stream: Observable<MediaInfo[]>
    }
  >()

  getMediaInfoStream(url: string | null): Observable<MediaInfo[]> {
    if (!url) {
      return EMPTY
    }

    // return cached observable if there is one
    if (this.mediaStreamCache.has(url)) {
      // oxlint-disable-next-line typescript/no-non-null-assertion -- checked above
      const cache = this.mediaStreamCache.get(url)!
      // cache for 15 minutes
      if (Date.now() - cache.timestamp < 15 * 60 * 1000) {
        return cache.stream
      }
      // delete outdated cache
      this.mediaStreamCache.delete(url)
    }

    const newStream$ = this.extensionMessagingService
      .stream('extractMedia', { url })
      .pipe(
        // convert stream to emit an array
        scan((acc, value) => [...acc, value], [] as MediaInfo[]),
        startWith([]),
        shareReplay({ bufferSize: 1, refCount: false })
      )

    // cache the observable
    this.mediaStreamCache.set(url, {
      timestamp: Date.now(),
      stream: newStream$,
    })
    return newStream$
  }

  setSearchDetails(details: MediaSearchDetails | null) {
    this.$_mediaSearchDetails.set(details)
  }

  setActivePolicy(policy: KazumiPolicy | null) {
    this.$_activePolicy.set(policy)
  }

  updateQuery(query: string) {
    this.$_searchQuery.set(query)
  }
}
