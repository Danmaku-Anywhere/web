import { ChangeDetectionStrategy, Component, input } from '@angular/core'

export type MascotPose =
  | 'apologize'
  | 'searching'
  | 'standing'
  | 'carrying'
  | 'reading'

@Component({
  selector: 'da-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `
    <img
      [src]="'assets/mascot/' + pose() + '.webp'"
      alt=""
      draggable="false"
      class="h-full w-auto select-none"
    />
  `,
})
export class Mascot {
  pose = input.required<MascotPose>()
}

@Component({
  selector: 'da-mascot-state',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [Mascot],
  host: { class: 'flex flex-col items-center gap-3 py-8 text-center' },
  template: `
    <da-mascot [pose]="pose()" class="h-32" />
    <ng-content />
  `,
})
export class MascotState {
  pose = input.required<MascotPose>()
}

@Component({
  selector: 'da-mascot-peek',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'relative block' },
  styles: `
    .peek-window {
      position: absolute;
      bottom: 100%;
      right: 2rem;
      width: 6rem;
      height: 4rem;
      overflow: hidden;
      pointer-events: none;
    }

    .peek-figure {
      width: 100%;
      transform: translateY(38%);
      transition: transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1);
      animation: peek-in 700ms 500ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
    }

    :host(:hover) .peek-figure,
    :host(:focus-within) .peek-figure {
      transform: translateY(4%);
    }

    @keyframes peek-in {
      from {
        transform: translateY(100%);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .peek-figure {
        animation: none;
        transition: none;
      }
    }
  `,
  template: `
    <div class="peek-window" aria-hidden="true">
      <img
        class="peek-figure select-none"
        src="assets/mascot/standing.webp"
        alt=""
        draggable="false"
      />
    </div>
    <ng-content />
  `,
})
export class MascotPeek {}
