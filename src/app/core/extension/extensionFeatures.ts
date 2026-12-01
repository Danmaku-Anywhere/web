import { compareVersion } from './compareVersion'

// minVersion is what the gate checks. Preview builds report their version as
// <release>.<build number>, so 1.5.0.1859 is the first preview build that runs
// API mode Kazumi rules. release is the first store version with the feature,
// the one to name when asking users to update.
const EXTENSION_FEATURES = {
  kazumiApiMode: { minVersion: '1.5.0.1859', release: '1.5.1' },
} as const satisfies Record<string, { minVersion: string; release: string }>

export type ExtensionFeature = keyof typeof EXTENSION_FEATURES

export function extensionSupports(
  version: string | null,
  feature: ExtensionFeature
): boolean {
  if (!version) {
    return false
  }
  return compareVersion(version, EXTENSION_FEATURES[feature].minVersion) >= 0
}

export function extensionReleaseWith(feature: ExtensionFeature): string {
  return EXTENSION_FEATURES[feature].release
}
