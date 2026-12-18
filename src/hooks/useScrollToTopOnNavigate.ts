import { useEffect, type RefObject } from 'react';
import { useLocation, useNavigationType } from 'react-router-dom';

export function useScrollToTopOnNavigate(containerRef?: RefObject<HTMLElement | null>): void {
  const { pathname, search } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === 'POP') return;

    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    if (containerRef?.current) {
      containerRef.current.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    }
  }, [pathname, search, navigationType, containerRef]);
}
