import {
  booleanAttribute,
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
} from '@angular/core'

export type MascotPose =
  | 'binoculars'
  | 'cable'
  | 'carry'
  | 'done'
  | 'dropped'
  | 'emptybox'
  | 'knot'
  | 'lookout'
  | 'parcel'
  | 'pout'
  | 'reel'
  | 'sidepeek'

@Component({
  selector: 'da-mascot',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block shrink-0',
    'aria-hidden': 'true',
  },
  template: `
    <img
      [src]="$src()"
      alt=""
      class="block w-auto select-none"
      [style.height.px]="size()"
      draggable="false"
    />
  `,
})
export class Mascot {
  pose = input.required<MascotPose>()
  size = input(120)

  protected readonly $src = computed(() => `/assets/mascot/${this.pose()}.webp`)
}

// Sits on the top edge of the nearest positioned ancestor and rises from
// behind it. The clip box ends exactly at that edge, so she never covers the
// card she peeks over.
@Component({
  selector: 'da-mascot-peek',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class:
      'pointer-events-none absolute bottom-full right-6 overflow-hidden select-none',
    'aria-hidden': 'true',
    '[style.width.px]': 'size()',
    '[style.height.px]': 'size()',
  },
  styles: `
    img {
      transform: translateY(100%);
      transition: transform 450ms cubic-bezier(0.34, 1.4, 0.64, 1);
    }

    img.up {
      transform: translateY(0);
    }

    @media (prefers-reduced-motion: reduce) {
      img {
        transform: none;
        opacity: 0;
        transition: opacity 200ms linear;
      }

      img.up {
        opacity: 1;
      }
    }
  `,
  template: `
    <img
      src="/assets/mascot/peek.webp"
      alt=""
      class="absolute bottom-0 w-full"
      [class.up]="visible()"
      draggable="false"
    />
  `,
})
export class MascotPeek {
  visible = input(false, { transform: booleanAttribute })
  size = input(88)
}
