interface RetryableInfiniteQuery {
  fetchStatus(): string
  isFetchNextPageError(): boolean
  fetchNextPage(): Promise<unknown>
  refetch(): Promise<unknown>
}

export function retryInfiniteQuery(query: RetryableInfiniteQuery): void {
  if (query.fetchStatus() !== 'idle') {
    return
  }
  if (query.isFetchNextPageError()) {
    void query.fetchNextPage()
    return
  }
  void query.refetch()
}
