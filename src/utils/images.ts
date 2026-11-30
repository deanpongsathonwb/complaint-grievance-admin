import imagesSeed from '../seed/images.json';
import type { EvidenceSubmission } from '../types/domain.types';

const avatarMap = imagesSeed.avatars as Record<string, string>;
const evidenceSampleMap = imagesSeed.evidenceSamples as Record<string, string>;

export function getSystemLogoUrl(): string {
  if (typeof document !== 'undefined') {
    const logoTemplate = document.getElementById('app-logo-svg');
    const svgSource = logoTemplate?.innerHTML.trim();
    if (svgSource && svgSource.startsWith('<svg')) {
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgSource)}`;
    }
  }
  return '/favicon.svg';
}

export function getAvatarUrl(avatarKey: string, avatarUrl?: string): string {
  if (avatarUrl) {
    return avatarUrl;
  }
  return avatarMap[avatarKey] ?? Object.values(avatarMap)[0] ?? '';
}

export function getEvidencePreviewUrl(
  evidence: Pick<EvidenceSubmission, 'fileDataUrl' | 'imageKey'>
): string {
  if (evidence.fileDataUrl) {
    return evidence.fileDataUrl;
  }
  if (evidence.imageKey && evidenceSampleMap[evidence.imageKey]) {
    return evidenceSampleMap[evidence.imageKey];
  }
  return '';
}
