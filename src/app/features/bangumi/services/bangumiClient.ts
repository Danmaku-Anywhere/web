import type { paths } from '@danmaku-anywhere/bangumi-api'
import createClient from 'openapi-fetch'

import { environment } from '../../../../environments/environment'

export const bangumiClient = createClient<paths>({
  baseUrl: `${environment.apiRoot}/bangumi/api`,
})

bangumiClient.use({
  // oxlint-disable-next-line typescript/no-explicit-any -- don't care about types in this case
  onResponse: (res: any) => {
    if (!res.response.ok) {
      throw new Error(res.response.statusText)
    }
  },
})
