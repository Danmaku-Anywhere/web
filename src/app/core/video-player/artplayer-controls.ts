import type Artplayer from 'artplayer'

import type { PlayerControls } from '../shortcuts/player-controls.registry'

export function createArtplayerControls(
  getPlayer: () => Artplayer | null
): PlayerControls {
  return {
    togglePlay() {
      getPlayer()?.toggle()
    },
    seekBy(seconds) {
      const player = getPlayer()
      if (!player) {
        return
      }
      if (seconds < 0) {
        player.backward = -seconds
      } else {
        player.forward = seconds
      }
    },
    changeVolume(delta) {
      const player = getPlayer()
      if (player) {
        player.volume = Math.min(1, Math.max(0, player.volume + delta))
      }
    },
    toggleMute() {
      const player = getPlayer()
      if (player) {
        player.muted = !player.muted
      }
    },
    toggleFullscreen() {
      const player = getPlayer()
      if (player) {
        player.fullscreen = !player.fullscreen
      }
    },
    exitWebFullscreen() {
      const player = getPlayer()
      if (!player?.fullscreenWeb) {
        return false
      }
      player.fullscreenWeb = false
      return true
    },
  }
}
