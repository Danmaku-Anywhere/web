import { IMAGE_LOADER, isPlatformBrowser } from '@angular/common'
import {
  type ApplicationConfig,
  inject,
  isDevMode,
  PLATFORM_ID,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core'
import {
  provideClientHydration,
  withNoIncrementalHydration,
} from '@angular/platform-browser'
import {
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
} from '@angular/router'
import { provideServiceWorker } from '@angular/service-worker'
import {
  provideTanStackQuery,
  withNoQueryHydration,
} from '@tanstack/angular-query'

import { routes } from './app.routes'
import { ExtensionService } from './core/extension/extension.service'
import { TitleService } from './core/services/title.service'
import { TrackingService } from './core/tracking.service'
import { UpdateService } from './core/update/update.service'
import { bangumiImageLoader } from './shared/images/bangumi-image-loader'
import { queryClient } from './shared/query/queryClient'

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideClientHydration(withNoIncrementalHydration()),
    provideTanStackQuery(() => queryClient, withNoQueryHydration()),
    { provide: IMAGE_LOADER, useValue: bangumiImageLoader },
    provideZonelessChangeDetection(),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({
        scrollPositionRestoration: 'enabled',
      })
    ),
    UpdateService,
    TitleService,
    provideAppInitializer(async () => {
      const platformId = inject(PLATFORM_ID)
      if (isPlatformBrowser(platformId)) {
        const trackingService = inject(TrackingService)
        trackingService.init()
        const extensionService = inject(ExtensionService)
        await extensionService.init()
      }
      console.log('App initialized')
    }),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
}
