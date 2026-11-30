import type {
  BgmSubjectSearchFilterModel,
  BgmSubjectSearchSorting,
} from '../../features/bangumi/types/bangumi.types'

export const queryKeys = {
  kazumi: {
    manifest: {
      all: () => ['kazumi', 'manifest', 'all'],
    },
    local: {
      all: () => ['kazumi', 'local', 'all'],
      rule: (policy: string) => ['kazumi', 'local', 'rule', policy],
      search: (policy: string, query: string) => [
        'kazumi',
        'local',
        'rule',
        policy,
        'search',
        query,
      ],
      chapters: (policy: string, url: string) => [
        'kazumi',
        'local',
        'rule',
        policy,
        'chapters',
        url,
      ],
    },
    settings: {
      order: () => ['kazumi', 'settings', 'order'],
    },
    chaptersDisabled: () => ['kazumi', 'chapters', 'disabled'],
  },
  bangumi: {
    calendar: () => ['bangumi', 'calendar'],
    search: {
      subjects: (
        query: string,
        sort?: BgmSubjectSearchSorting,
        filter?: BgmSubjectSearchFilterModel
      ) => ['bangumi', 'search', 'subjects', query, sort, filter],
    },
    trendingInfinite: () => ['bangumi', 'trending', 'infinite'],
    subject: {
      details: (subjectId: number) => [
        'bangumi',
        'subject',
        'details',
        subjectId,
      ],
      episodes: (subjectId: number) => [
        'bangumi',
        'subject',
        'episodes',
        subjectId,
      ],
      characters: (subjectId: number) => [
        'bangumi',
        'subject',
        'characters',
        subjectId,
      ],
      relations: (subjectId: number) => [
        'bangumi',
        'subject',
        'relations',
        subjectId,
      ],
      staffPersons: (subjectId: number) => [
        'bangumi',
        'subject',
        'staff-persons',
        subjectId,
      ],
      recommendations: (subjectId: number) => [
        'bangumi',
        'subject',
        'recommendations',
        subjectId,
      ],
      reviews: (subjectId: number) => [
        'bangumi',
        'subject',
        'reviews',
        subjectId,
      ],
      reviewsInfinite: (subjectId: number) => [
        'bangumi',
        'subject',
        'reviews',
        'infinite',
        subjectId,
      ],
      topics: (subjectId: number) => [
        'bangumi',
        'subject',
        'topics',
        subjectId,
      ],
      topicsInfinite: (subjectId: number) => [
        'bangumi',
        'subject',
        'topics',
        'infinite',
        subjectId,
      ],
      comments: (subjectId: number) => [
        'bangumi',
        'subject',
        'comments',
        subjectId,
      ],
      commentsInfinite: (subjectId: number) => [
        'bangumi',
        'subject',
        'comments',
        'infinite',
        subjectId,
      ],
    },
  },
}
