import { useEffect, useState } from 'react';

/**
 * Safely creates and cleans up a browser Object URL inside `useEffect`
 * so React 18 `<StrictMode>` mount/cleanup/remount always produces a live,
 * unrevoked `blob:` URL.
 */
export function useObjectUrl(blobOrFile?: Blob | File | null): string | null {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!blobOrFile) {
      setObjectUrl(null);
      return;
    }

    const url = URL.createObjectURL(blobOrFile);
    setObjectUrl(url);

    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blobOrFile]);

  return objectUrl;
}
