import { describe, expect, it, vi } from 'vitest'

import { retryInfiniteQuery } from './retryInfiniteQuery'

function fakeQuery(state: { fetching?: boolean; nextPageError?: boolean }) {
  return {
    fetchStatus: () => (state.fetching ? 'fetching' : 'idle'),
    isFetchNextPageError: () => state.nextPageError ?? false,
    fetchNextPage: vi.fn(async () => undefined),
    refetch: vi.fn(async () => undefined),
  }
}

describe('retryInfiniteQuery', () => {
  it('fetches the next page again when that is what failed', () => {
    const query = fakeQuery({ nextPageError: true })
    retryInfiniteQuery(query)
    expect(query.fetchNextPage).toHaveBeenCalledOnce()
    expect(query.refetch).not.toHaveBeenCalled()
  })

  it('refetches the whole list when a refetch failed', () => {
    const query = fakeQuery({})
    retryInfiniteQuery(query)
    expect(query.refetch).toHaveBeenCalledOnce()
    expect(query.fetchNextPage).not.toHaveBeenCalled()
  })

  it('does nothing while a fetch is running or paused', () => {
    const query = fakeQuery({ fetching: true, nextPageError: true })
    retryInfiniteQuery(query)
    expect(query.fetchNextPage).not.toHaveBeenCalled()
    expect(query.refetch).not.toHaveBeenCalled()
  })
})
