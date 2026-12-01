import { compareVersion } from './compareVersion'

// Preview builds report their version as <release>.<build number>, so
// 1.5.0.1859 is the first preview build that runs API mode Kazumi rules.
// Every store release after 1.5.0 has it too.
const FEATURE_MIN_VERSION = {
  kazumiApiMode: '1.5.0.1859',
} as const satisfies Record<string, string>

export type ExtensionFeature = keyof typeof FEATURE_MIN_VERSION

export function extensionSupports(
  version: string | null,
  feature: ExtensionFeature
): boolean {
  if (!version) {
    return false
  }
  return compareVersion(version, FEATURE_MIN_VERSION[feature]) >= 0
}
