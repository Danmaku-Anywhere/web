interface RetryableInfiniteQuery {
  isFetching(): boolean
  isFetchNextPageError(): boolean
  fetchNextPage(): Promise<unknown>
  refetch(): Promise<unknown>
}

export function retryInfiniteQuery(query: RetryableInfiniteQuery): void {
  if (query.isFetching()) {
    return
  }
  if (query.isFetchNextPageError()) {
    void query.fetchNextPage()
    return
  }
  void query.refetch()
}
