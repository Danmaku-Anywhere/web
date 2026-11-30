import { Injectable, inject, signal } from '@angular/core'

import { SearchService } from '../../features/search/search.service'
import { SettingsService } from '../../features/settings/settings.service'
import { readStoredFlag, writeStoredFlag } from '../../shared/utils/storedFlag'
import { PlayerControlsRegistry } from './player-controls.registry'
import type { ShortcutAction } from './shortcut.definitions'

const ENABLED_STORAGE_KEY = 'da-shortcuts-enabled'
const SEEK_STEP = 5
const VOLUME_STEP = 0.1

const REPEATABLE_ACTIONS = new Set<ShortcutAction>([
  'seekBackward',
  'seekForward',
  'volumeUp',
  'volumeDown',
])

interface EpisodeHandlers {
  previous: () => void
  next: () => void
}

// Space and Enter belong to whatever control has focus, so a focused button,
// link or widget keeps its own keyboard behaviour.
const INTERACTIVE_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'])

// Overlays, plus widgets that take typed input without being a native field:
// a select is a `span[role=combobox]` whose letters jump to options.
const KEY_OWNING_ROLES = [
  'dialog',
  'menu',
  'listbox',
  'combobox',
  'textbox',
  'searchbox',
  'spinbutton',
  'slider',
  'tree',
  'treeitem',
  'tab',
  'menuitem',
  'radio',
]
  .map((role) => `[role="${role}"]`)
  .join(', ')

function keepsOwnKeys(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  if (target.isContentEditable || INTERACTIVE_TAGS.has(target.tagName)) {
    return true
  }
  return target.closest(KEY_OWNING_ROLES) !== null
}

@Injectable({ providedIn: 'root' })
export class ShortcutService {
  private readonly playerControls = inject(PlayerControlsRegistry)
  private readonly searchService = inject(SearchService)
  private readonly settingsService = inject(SettingsService)

  private readonly $_enabled = signal(readStoredFlag(ENABLED_STORAGE_KEY, true))
  readonly $enabled = this.$_enabled.asReadonly()

  private episodeHandlers: EpisodeHandlers | null = null

  setEnabled(enabled: boolean) {
    this.$_enabled.set(enabled)
    writeStoredFlag(ENABLED_STORAGE_KEY, enabled)
  }

  registerEpisodeNavigation(handlers: EpisodeHandlers | null) {
    this.episodeHandlers = handlers
  }

  handleKeydown(event: KeyboardEvent): boolean {
    if (!this.$_enabled() || event.defaultPrevented) {
      return false
    }

    const key = event.key.toLowerCase()

    // Opening search is a global accelerator, so it fires even while a
    // control or overlay has focus. The player keys only act while a player
    // is mounted, so they never swallow a key on another page.
    if ((event.ctrlKey || event.metaKey) && key === 'k') {
      event.preventDefault()
      this.searchService.open()
      return true
    }
    // A field inside a shadow root (the extension's panel is one) reaches the
    // document retargeted to its host, so look at where the key really landed.
    if (keepsOwnKeys(event.composedPath()[0] ?? event.target)) {
      return false
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return false
    }
    // The extension's own hotkeys are Shift and Alt combinations on letters,
    // and its content script runs on this page too. `?` still needs Shift.
    if (event.shiftKey && /^[a-z]$/.test(key)) {
      return false
    }

    const action = resolveAction(key)
    if (!action) {
      return false
    }
    if (event.repeat && !REPEATABLE_ACTIONS.has(action)) {
      return false
    }
    if (!this.perform(action)) {
      return false
    }
    event.preventDefault()
    return true
  }

  private perform(action: ShortcutAction): boolean {
    switch (action) {
      case 'openSearch':
        this.searchService.open()
        return true
      case 'openSettings':
        this.settingsService.show('general')
        return true
      case 'previousEpisode':
        if (!this.episodeHandlers) {
          return false
        }
        this.episodeHandlers.previous()
        return true
      case 'nextEpisode':
        if (!this.episodeHandlers) {
          return false
        }
        this.episodeHandlers.next()
        return true
      default:
        return this.performPlayerAction(action)
    }
  }

  private performPlayerAction(action: ShortcutAction): boolean {
    const player = this.playerControls.current
    if (!player) {
      return false
    }
    switch (action) {
      case 'toggleFullscreen':
        player.toggleFullscreen()
        return true
      case 'togglePlay':
        player.togglePlay()
        return true
      case 'seekBackward':
        player.seekBy(-SEEK_STEP)
        return true
      case 'seekForward':
        player.seekBy(SEEK_STEP)
        return true
      case 'volumeUp':
        player.changeVolume(VOLUME_STEP)
        return true
      case 'volumeDown':
        player.changeVolume(-VOLUME_STEP)
        return true
      case 'toggleMute':
        player.toggleMute()
        return true
      case 'exitWebFullscreen':
        return player.exitWebFullscreen()
      default:
        return false
    }
  }
}

function resolveAction(key: string): ShortcutAction | null {
  switch (key) {
    case 'f':
      return 'toggleFullscreen'
    case ' ':
    case 'k':
      return 'togglePlay'
    case 'arrowleft':
    case 'j':
      return 'seekBackward'
    case 'arrowright':
    case 'l':
      return 'seekForward'
    case 'arrowup':
      return 'volumeUp'
    case 'arrowdown':
      return 'volumeDown'
    case 'm':
      return 'toggleMute'
    case 'escape':
      return 'exitWebFullscreen'
    case '[':
    case 'pageup':
      return 'previousEpisode'
    case ']':
    case 'pagedown':
      return 'nextEpisode'
    case '/':
      return 'openSearch'
    case '?':
      return 'openSettings'
    default:
      return null
  }
}
