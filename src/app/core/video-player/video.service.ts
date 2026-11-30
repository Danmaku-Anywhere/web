import {
  computed,
  type ElementRef,
  Injectable,
  InjectionToken,
  inject,
  signal,
  untracked,
} from '@angular/core'
import Artplayer from 'artplayer'
import type JASSUB from 'jassub'

import { ToastService } from '../../shared/ui/toast'
import { serializeError } from '../../shared/utils/serializeError'
import { createJassub } from './jassub/create-jassub'

type ArtplayerOption = ConstructorParameters<typeof Artplayer>[0]

export const ARTPLAYER_FACTORY = new InjectionToken<
  (option: ArtplayerOption) => Artplayer
>('ARTPLAYER_FACTORY', {
  providedIn: 'root',
  factory: () => {
    return (option) => new Artplayer(option)
  },
})

interface ComponentOption {
  /**
   * Html string or html element of component
   */
  html?: string | HTMLElement

  /**
   * Whether to disable component
   */
  disable?: boolean

  /**
   * Unique name for component
   */
  name?: string

  /**
   * Component sort index
   */
  index?: number

  /**
   * Component style object
   */
  style?: Partial<CSSStyleDeclaration>

  /**
   * Component click event
   */
  click?: (this: Artplayer, component: any, event: Event) => void

  /**
   * When the component was mounted
   */
  mounted?: (this: Artplayer, element: HTMLElement) => void

  /**
   * When the component was before unmount
   */
  beforeUnmount?: (this: Artplayer, element: HTMLElement) => void

  /**
   * Component tooltip, use in controls
   */
  tooltip?: string

  /**
   * Component position, use in controls
   */
  position?: 'top' | 'left' | 'right' | (string & Record<never, never>)
}

export interface SubtitleTrack {
  /** Display name for the track */
  name: string
  /** Blob URL or file URL for the subtitle */
  url: string
  /** Subtitle format */
  type: 'vtt' | 'srt' | 'ass'
  /** Source: external file or embedded in container */
  source: 'external' | 'embedded'
}

export interface AudioTrack {
  /** Display name for the track */
  name: string
  /** Blob URL for the audio */
  url: string
  /** Audio codec name */
  codec: string
  /** Source: embedded in container */
  source: 'embedded'
}

export interface VideoPlayerConfig {
  url: string
  poster?: string
  title?: string
  volume?: number
  autoplay?: boolean
  muted?: boolean
}

export interface VideoPlayerState {
  isReady: boolean
  isPlaying: boolean
  isPaused: boolean
  isEnded: boolean
  isVideoReady: boolean
  currentTime: number
  duration: number
  volume: number
  muted: boolean
  isFullscreen: boolean
  isFullscreenWeb: boolean
}

const CJK_FALLBACK_FONT = 'noto sans sc'

const defaultPlayerState = {
  isReady: false,
  isPlaying: false,
  isPaused: false,
  isEnded: false,
  isVideoReady: false,
  currentTime: 0,
  duration: 0,
  volume: 0.7,
  muted: false,
  isFullscreen: false,
  isFullscreenWeb: false,
}

@Injectable({
  providedIn: 'root',
})
export class VideoService {
  private readonly toastService = inject(ToastService)
  private readonly createArtplayer = inject(ARTPLAYER_FACTORY)

  private layers: ComponentOption[] = []
  private layerNames = new Set<string>()
  private controls: ComponentOption[] = []
  private controlNames = new Set<string>()
  private subtitleRenderer: JASSUB | null = null
  private corsRetryPending = false

  private $player = signal<Artplayer | null>(null)
  private $container = signal<ElementRef<HTMLDivElement> | null>(null)
  private $config = signal<VideoPlayerConfig | null>(null)

  get player() {
    return this.$player.asReadonly()
  }

  private readonly $state = signal<VideoPlayerState>(defaultPlayerState)

  readonly $subtitleTracks = signal<SubtitleTrack[]>([])
  readonly $subtitleLoading = signal(false)
  readonly $activeSubtitleTrack = signal<SubtitleTrack | null>(null)

  readonly $url = computed(() => this.$config()?.url)
  readonly $title = computed(() => this.$config()?.title)

  readonly $isPlayerReady = computed(() => this.$state().isReady)
  readonly $isPlaying = computed(() => this.$state().isPlaying)
  readonly $isPaused = computed(() => this.$state().isPaused)
  readonly $currentTime = computed(() => this.$state().currentTime)
  readonly $duration = computed(() => this.$state().duration)
  readonly $volume = computed(() => this.$state().volume)
  readonly $muted = computed(() => this.$state().muted)
  readonly $isVideoReady = computed(() => this.$state().isVideoReady)
  readonly $isFullscreen = computed(() => this.$state().isFullscreen)
  readonly $isFullscreenWeb = computed(() => this.$state().isFullscreenWeb)

  initialize(
    container: ElementRef<HTMLDivElement>,
    config: VideoPlayerConfig
  ): Artplayer {
    this.$container.set(container)
    this.$config.set(config)

    const player = this.createArtplayer({
      container: container.nativeElement,
      url: config.url,
      volume: config.volume ?? 0.7,
      isLive: false,
      muted: config.muted ?? false,
      autoplay: config.autoplay ?? true,
      poster: config.poster,
      pip: true,
      autoSize: true,
      autoMini: false,
      screenshot: true,
      setting: true,
      loop: false,
      flip: true,
      playbackRate: true,
      aspectRatio: true,
      fullscreen: true,
      fullscreenWeb: true,
      // Global shortcuts own the keyboard, so Artplayer must not bind its own
      hotkey: false,
      subtitleOffset: true,
      miniProgressBar: true,
      mutex: true,
      backdrop: true,
      playsInline: true,
      autoPlayback: true,
      airplay: false,
      lang: 'zh-cn',
      theme: '#f472b6',
      // CORS-clean so occlusion can read frames; falls back to no-cors on error
      moreVideoAttr: { crossOrigin: 'anonymous' },
    })

    this.setupEventListeners(player)
    this.$player.set(player)
    this.updateState({ isReady: true })
    this.layers.forEach((layer) => {
      player.layers.add(layer)
    })
    this.controls.forEach((control) => {
      player.controls.add(control)
    })

    return player
  }

  updateUrl(url: string): void {
    this.updateConfig({ url })
    const player = this.$player()
    if (!player) {
      return
    }
    this.clearSubtitle()
    this.updateState({ isVideoReady: false, isEnded: false, currentTime: 0 })
    if (!url) {
      player.pause()
      player.video.removeAttribute('src')
      player.video.load()
      return
    }
    // re-arm CORS per source after a previous no-cors fallback
    this.corsRetryPending = false
    player.video.crossOrigin = 'anonymous'
    player.switchUrl(url).catch((e: unknown) => {
      this.reportError(e)
    })
  }

  updatePoster(poster: string): void {
    this.updateConfig({ poster })
    const player = this.$player()
    if (player) {
      player.poster = poster
    }
  }

  addLayer(layer: ComponentOption): void {
    if (layer.name && this.layerNames.has(layer.name)) {
      return
    }
    this.layers.push(layer)
    if (layer.name) {
      this.layerNames.add(layer.name)
    }
    const player = this.$player()
    if (player) {
      player.layers.add(layer)
    }
  }

  addControl(control: ComponentOption): void {
    if (control.name && this.controlNames.has(control.name)) {
      return
    }
    this.controls.push(control)
    if (control.name) {
      this.controlNames.add(control.name)
    }
    const player = this.$player()
    if (player) {
      player.controls.add(control)
    }
  }

  setSubtitleTracks(tracks: SubtitleTrack[]): void {
    this.$subtitleTracks.set(tracks)
    const active = untracked(this.$activeSubtitleTrack)
    if (active && !tracks.includes(active)) {
      this.clearSubtitle()
    }
  }

  setSubtitleLoading(loading: boolean): void {
    this.$subtitleLoading.set(loading)
  }

  switchSubtitle(track: SubtitleTrack): boolean {
    const player = this.$player()
    if (!player) {
      return false
    }
    if (track === untracked(this.$activeSubtitleTrack)) {
      return true
    }

    this.$activeSubtitleTrack.set(track)

    if (track.type === 'ass') {
      player.subtitle.show = false
      this.createAssRenderer(track)
    } else {
      this.clearAssRenderer()
      player.subtitle.show = true
      player.subtitle
        .switch(track.url, {
          name: track.name,
          type: track.type,
          escape: true,
        })
        .catch((e: unknown) => {
          this.reportError(e)
        })
    }
    return true
  }

  clearSubtitle(): void {
    const player = this.$player()
    if (!player) {
      return
    }
    this.$activeSubtitleTrack.set(null)
    player.subtitle.show = false
    this.clearAssRenderer()
  }

  removeControl(name: string): void {
    if (!this.controlNames.has(name)) {
      return
    }
    this.controls = this.controls.filter((c) => c.name !== name)
    this.controlNames.delete(name)
    const player = this.$player()
    if (player) {
      player.controls.remove(name)
    }
  }

  destroy(): void {
    const player = this.$player()
    if (player) {
      this.destroyAssRenderer()
      player.destroy()
      this.$player.set(null)
      this.$container.set(null)
      this.$config.set(null)
      this.layers = []
      this.controls = []
      this.layerNames.clear()
      this.controlNames.clear()
      this.$subtitleTracks.set([])
      this.$subtitleLoading.set(false)
      this.$activeSubtitleTrack.set(null)
      this.updateState(defaultPlayerState)
    }
  }

  private clearAssRenderer(): void {
    const renderer = this.subtitleRenderer
    if (renderer) {
      void renderer.ready
        .then(() => renderer.renderer.freeTrack())
        .then(() => renderer.resize(true))
    }
  }

  private createAssRenderer(track: SubtitleTrack): void {
    const renderer = this.subtitleRenderer
    if (renderer) {
      void renderer.ready.then(() => renderer.renderer.setTrackByUrl(track.url))
      return
    }
    const video = this.$player()?.video
    if (!video) {
      return
    }
    const canvas = document.createElement('canvas')
    canvas.style.position = 'absolute'
    canvas.style.pointerEvents = 'none'
    canvas.style.zIndex = '10'
    video.insertAdjacentElement('afterend', canvas)
    this.subtitleRenderer = createJassub({
      video,
      canvas,
      subUrl: track.url,
      availableFonts: { [CJK_FALLBACK_FONT]: '/fonts/NotoSansSC-Regular.ttf' },
      defaultFont: CJK_FALLBACK_FONT,
    })
  }

  private destroyAssRenderer(): void {
    if (this.subtitleRenderer) {
      void this.subtitleRenderer.destroy()
      this.subtitleRenderer = null
    }
  }

  private setupEventListeners(player: Artplayer): void {
    // use this to determine if a video is loaded at all
    player.on('video:canplay', () => {
      this.updateState({ isVideoReady: true })
    })

    player.on('video:play', () => {
      this.updateState({ isPlaying: true, isPaused: false, isEnded: false })
    })

    player.on('video:pause', () => {
      this.updateState({ isPlaying: false, isPaused: true })
    })

    player.on('video:ended', () => {
      this.updateState({ isEnded: true, isPlaying: false, isPaused: false })
    })

    player.on('video:timeupdate', () => {
      this.updateState({ currentTime: player.currentTime })
    })

    player.on('video:volumechange', () => {
      this.updateState({ volume: player.volume, muted: player.muted })
    })

    player.on('resize', () => {
      const container = this.$container()
      if (container) {
        container.nativeElement.getClientRects()
      }
    })

    player.on('fullscreen', (isFullscreen: boolean) => {
      this.updateState({ isFullscreen })
    })

    player.on('fullscreenWeb', (isFullscreenWeb: boolean) => {
      this.updateState({ isFullscreenWeb })
    })

    // CORS rejected: drop crossorigin so the reconnect reloads no-cors
    player.on('video:error', () => {
      if (player.video.crossOrigin) {
        this.corsRetryPending = true
        player.video.removeAttribute('crossorigin')
      }
    })

    player.on('error', (e: unknown) => {
      if (this.corsRetryPending) {
        this.corsRetryPending = false
        return
      }
      this.reportError(e)
    })
  }

  private reportError(e: unknown): void {
    this.toastService.add({
      severity: 'error',
      summary: '视频加载错误',
      detail: serializeError(e),
      closable: false,
      life: 3000,
    })
  }

  private updateConfig(config: Partial<VideoPlayerConfig>): void {
    // might cause infinite loops if not untracked
    this.$config.update((prev) => {
      if (!prev) {
        // noop if no existing config
        return null
      }
      return {
        ...prev,
        ...config,
      }
    })
  }

  private updateState(updates: Partial<VideoPlayerState>) {
    this.$state.update((state) => ({ ...state, ...updates }))
  }
}
