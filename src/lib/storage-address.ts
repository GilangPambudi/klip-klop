export const STORAGE_PORT = 8889;

const PROXY_PREFIX = "proxy:";

export function proxyAddress(id: number) {
  return `${PROXY_PREFIX}${id}`;
}

export function proxyIdFrom(value: string) {
  const match = /^proxy:([1-9]\d{0,9})$/.exec(value);
  return match ? Number(match[1]) : null;
}

export function storageUrlForProxy(proxyUrl: string) {
  try {
    const { hostname } = new URL(proxyUrl);
    return hostname ? `http://${hostname}:${STORAGE_PORT}` : null;
  } catch {
    return null;
  }
}

export function validStorageAddress(value: string) {
  return proxyIdFrom(value) !== null || /^https?:\/\/[A-Za-z0-9.[\]:-]+$/.test(value);
}
