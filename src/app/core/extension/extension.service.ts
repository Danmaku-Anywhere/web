import { isPlatformBrowser } from '@angular/common'
import {
  computed,
  effect,
  Injectable,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core'
import { getExtensionAttr } from '@danmaku-anywhere/extension-protocol'

import { TrackingService } from '../tracking.service'
import { compareVersion } from './compareVersion'
import { type ExtensionFeature, extensionSupports } from './extensionFeatures'
import { LATEST_EXTENSION_VERSION } from './latestExtensionVersion'

const EXT_VERSION_ATTR = 'da-ext-version'
const EXT_ID_ATTR = 'da-ext-id'
const DETECTION_WINDOW_MS = 1000

@Injectable({
  providedIn: 'root',
})
export class ExtensionService {
  private trackingService = inject(TrackingService)
  private isBrowser = isPlatformBrowser(inject(PLATFORM_ID))

  private readonly $_version = signal<string | null>(null)
  private readonly $_id = signal<string | null>(null)
  private readonly $_isLoading = signal(true)

  readonly $isLoading = this.$_isLoading.asReadonly()
  readonly $id = this.$_id.asReadonly()
  readonly $installedVersion = this.$_version.asReadonly()
  readonly $isExtensionInstalled = computed(() => {
    return this.$_version() !== null
  })
  readonly $isOutdated = computed(() => {
    const version = this.$_version()
    if (version) {
      if (compareVersion(version, LATEST_EXTENSION_VERSION) === -1) {
        return true
      }
    }
    return false
  })
  readonly latestVersion = LATEST_EXTENSION_VERSION

  supports(feature: ExtensionFeature): boolean {
    return extensionSupports(this.$_version(), feature)
  }

  constructor() {
    effect(() => {
      if (this.$isOutdated()) {
        this.trackingService.tag('extensionOutdated', 'true')
      } else {
        this.trackingService.tag('extensionOutdated', 'false')
      }
    })
  }

  private initialized = false
  private readonly detection = Promise.withResolvers<void>()

  // Resolves once the first detection window is over, whether or not an
  // extension was found. On the server there is nothing to detect.
  whenDetected(): Promise<void> {
    if (!this.isBrowser) {
      return Promise.resolve()
    }
    return this.detection.promise
  }

  init(): void {
    if (this.initialized) {
      return
    }
    this.initialized = true

    this.readAttributes()

    // The extension script can announce itself after the page loads, and an
    // extension installed or enabled later does the same, so keep watching.
    new MutationObserver(() => {
      this.readAttributes()
    }).observe(document.documentElement, {
      attributes: true,
      attributeFilter: [EXT_VERSION_ATTR, EXT_ID_ATTR],
    })

    setTimeout(() => {
      this.finishDetection()
    }, DETECTION_WINDOW_MS)
  }

  private readAttributes(): void {
    const { version, id } = getExtensionAttr()

    if (id && id !== this.$_id()) {
      this.trackingService.identify(id)
      this.$_id.set(id)
    }

    if (version && version !== this.$_version()) {
      this.trackingService.tag('extensionVersion', version)
      this.$_version.set(version)
      this.finishDetection()
    }
  }

  private finishDetection(): void {
    this.$_isLoading.set(false)
    this.detection.resolve()
  }
}
