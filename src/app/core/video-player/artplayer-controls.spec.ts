import type Artplayer from 'artplayer'
import { describe, expect, it, vi } from 'vitest'

import { createArtplayerControls } from './artplayer-controls'

function fakeArtplayer() {
  return {
    fullscreen: false,
    fullscreenWeb: false,
    muted: false,
    volume: 0.5,
    backward: 0,
    forward: 0,
    toggle: vi.fn(),
  }
}

function controlsFor(player: ReturnType<typeof fakeArtplayer> | null) {
  return createArtplayerControls(() => player as unknown as Artplayer | null)
}

describe('createArtplayerControls', () => {
  it('seeks in the requested direction', () => {
    const player = fakeArtplayer()
    const controls = controlsFor(player)

    controls.seekBy(5)
    controls.seekBy(-10)

    expect(player.forward).toBe(5)
    expect(player.backward).toBe(10)
  })

  it('clamps volume to the player range', () => {
    const player = fakeArtplayer()
    const controls = controlsFor(player)

    player.volume = 0.95
    controls.changeVolume(0.1)
    expect(player.volume).toBe(1)

    player.volume = 0.05
    controls.changeVolume(-0.1)
    expect(player.volume).toBe(0)
  })

  it('toggles play, mute and fullscreen', () => {
    const player = fakeArtplayer()
    const controls = controlsFor(player)

    controls.togglePlay()
    controls.toggleMute()
    controls.toggleFullscreen()

    expect(player.toggle).toHaveBeenCalled()
    expect(player.muted).toBe(true)
    expect(player.fullscreen).toBe(true)
  })

  it('exits web fullscreen only when it is on', () => {
    const player = fakeArtplayer()
    const controls = controlsFor(player)

    expect(controls.exitWebFullscreen()).toBe(false)

    player.fullscreenWeb = true
    expect(controls.exitWebFullscreen()).toBe(true)
    expect(player.fullscreenWeb).toBe(false)
  })

  it('does nothing before the player exists', () => {
    const controls = controlsFor(null)

    expect(() => {
      controls.togglePlay()
      controls.seekBy(5)
      controls.changeVolume(0.1)
      controls.toggleMute()
      controls.toggleFullscreen()
    }).not.toThrow()
    expect(controls.exitWebFullscreen()).toBe(false)
  })
})
