import { useEffect } from 'react';

export function usePageTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · OpenShelf` : 'OpenShelf: a free digital library';
  }, [title]);
}
