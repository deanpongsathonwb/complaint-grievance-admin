import imagesSeed from '../seed/images.json';
import type { ImageSeedCatalog } from '../types/common.types';

const catalog = imagesSeed as ImageSeedCatalog;

export function resolveImageById(idOrUrl: string): { url: string; alt: string } | null {
  if (!idOrUrl) return null;
  if (idOrUrl.startsWith('data:')) {
    return { url: idOrUrl, alt: '' };
  }
  const all = [
    ...catalog.banners,
    ...catalog.news,
    ...catalog.avatars,
    ...catalog.evidence,
  ];
  const found = all.find((item) => item.id === idOrUrl);
  return found ? { url: found.url, alt: found.alt } : null;
}

export function getBannerImages() {
  return catalog.banners;
}

export function getNewsImages() {
  return catalog.news;
}

export function getAvatarImages() {
  return catalog.avatars;
}
