import { signal } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import type { KazumiPolicy } from '@danmaku-anywhere/extension-protocol'
import { QueryClient } from '@tanstack/angular-query'
import { describe, expect, it, vi } from 'vitest'

import { KazumiService } from './kazumi.service'
import { SourceFinder, type SourceItem } from './source-finder'

interface Deferred {
  resolve: (items: SourceItem[]) => void
  reject: (error: Error) => void
}

function setup(names: string[]) {
  const policies = names.map((name) => ({ name }) as KazumiPolicy)
  const pending = new Map<string, Deferred>()
  const searched: string[] = []

  const kazumiService = {
    localPoliciesQuery: { data: signal(policies) },
    canRun: () => true,
    updateQuery: vi.fn(),
    getSearchQueryOptions: (keyword: string, policy: KazumiPolicy) => ({
      queryKey: ['search', policy.name, keyword],
      queryFn: () =>
        new Promise<SourceItem[]>((resolve, reject) => {
          searched.push(policy.name)
          pending.set(policy.name, { resolve, reject })
        }),
    }),
  }

  TestBed.configureTestingModule({
    providers: [
      SourceFinder,
      { provide: KazumiService, useValue: kazumiService },
      {
        provide: QueryClient,
        useValue: new QueryClient({
          defaultOptions: { queries: { retry: false } },
        }),
      },
    ],
  })
  const finder = TestBed.inject(SourceFinder)

  async function answer(name: string, items: SourceItem[]) {
    pending.get(name)?.resolve(items)
    await vi.waitFor(() => {
      const status = finder
        .$sources()
        .find((s) => s.policy.name === name)?.status
      expect(status === 'found' || status === 'empty').toBe(true)
    })
  }

  return { finder, searched, answer, pending }
}

const hit = (name: string): SourceItem => ({ name, url: `/${name}` })

describe('SourceFinder', () => {
  it('searches three sources at a time in priority order', async () => {
    const { finder, searched } = setup(['a', 'b', 'c', 'd'])

    finder.start('芙莉莲')

    await vi.waitFor(() => expect(searched).toEqual(['a', 'b', 'c']))
  })

  it('waits for higher ranked sources before naming a pick', async () => {
    const { finder, answer } = setup(['a', 'b', 'c'])
    finder.start('芙莉莲')

    await answer('b', [hit('芙莉莲')])
    expect(finder.$pick()).toBeNull()

    await answer('a', [hit('芙莉莲 第二季')])
    expect(finder.$pick()?.policy.name).toBe('b')
  })

  it('stops starting new searches once it has a pick', async () => {
    const { finder, answer, searched } = setup(['a', 'b', 'c', 'd'])
    finder.start('芙莉莲')

    await answer('a', [hit('芙莉莲')])

    expect(finder.$pick()?.policy.name).toBe('a')
    expect(searched).not.toContain('d')
    expect(finder.$isDone()).toBe(false)
  })

  it('falls back to the first result when no title matches', async () => {
    const { finder, answer } = setup(['a', 'b'])
    finder.start('芙莉莲')

    await answer('a', [])
    await answer('b', [hit('葬送的芙莉莲 小剧场')])

    expect(finder.$pick()?.item.name).toBe('葬送的芙莉莲 小剧场')
    expect(finder.$isDone()).toBe(true)
  })

  it('keeps going after a pick when asked to search everything', async () => {
    const { finder, answer, searched } = setup(['a', 'b', 'c', 'd'])
    finder.start('芙莉莲')
    await answer('a', [hit('芙莉莲')])

    finder.searchAll()

    await vi.waitFor(() => expect(searched).toContain('d'))
  })
})
