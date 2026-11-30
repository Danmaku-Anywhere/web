import { inject } from '@angular/core'
import {
  type ActivatedRouteSnapshot,
  type CanActivateFn,
  RedirectCommand,
  Router,
  type RouterStateSnapshot,
} from '@angular/router'

import { LayoutService } from '../../layout/layout.service'
import { ExtensionService } from './extension.service'

export const hasExtension: CanActivateFn = async (
  route: ActivatedRouteSnapshot,
  state: RouterStateSnapshot
) => {
  const router = inject(Router)
  const layoutService = inject(LayoutService)
  await inject(ExtensionService).whenDetected()

  if (layoutService.$hasExtensionAndIsNotMobile()) {
    return true
  }

  return new RedirectCommand(router.parseUrl('/local'))
}
