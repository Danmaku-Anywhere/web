import { Injectable } from '@angular/core'

export interface PlayerControls {
  togglePlay(): void
  seekBy(seconds: number): void
  changeVolume(delta: number): void
  toggleMute(): void
  toggleFullscreen(): void
  exitWebFullscreen(): boolean
}

@Injectable({ providedIn: 'root' })
export class PlayerControlsRegistry {
  private controls: PlayerControls | null = null

  get current(): PlayerControls | null {
    return this.controls
  }

  register(controls: PlayerControls): () => void {
    this.controls = controls
    return () => {
      if (this.controls === controls) {
        this.controls = null
      }
    }
  }
}
