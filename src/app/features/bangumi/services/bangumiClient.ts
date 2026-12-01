import type { paths } from '@danmaku-anywhere/bangumi-api'
import createClient from 'openapi-fetch'

import { environment } from '../../../../environments/environment'

export const bangumiClient = createClient<paths>({
  baseUrl: `${environment.apiRoot}/bangumi/api`,
})

bangumiClient.use({
  onResponse: (res) => {
    if (!res.response.ok) {
      throw new Error(res.response.statusText)
    }
  },
})
