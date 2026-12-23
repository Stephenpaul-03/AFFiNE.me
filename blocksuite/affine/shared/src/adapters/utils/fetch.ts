const fetchImage = async (url: string, init?: RequestInit, _proxy?: string) => {
  try {
    const target = new URL(url, location.href);
    if (
      !['https:', 'http:', 'blob:', 'data:', 'assets:'].includes(
        target.protocol
      )
    )
      return null;
    return await fetch(target, {
      ...init,
      redirect: 'error',
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
  } catch {
    return null;
  }
};

const fetchable = (url: string) =>
  url.startsWith('http:') ||
  url.startsWith('https:') ||
  url.startsWith('data:');

export const FetchUtils = {
  fetchImage,
  fetchable,
};
