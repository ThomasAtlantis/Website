import type { SyntheticEvent } from 'react';
import { useNavigate } from 'react-router-dom';

export default function Home() {
  const navigate = useNavigate();

  // 街景独立管理样式、画布和动画，站内链接交回主站路由。
  function connectTown(event: SyntheticEvent<HTMLIFrameElement>) {
    const town = event.currentTarget.contentDocument;
    if (!town) return;

    town.addEventListener('click', (e) => {
      // 手机首次轻触只点亮建筑；保留新标签页和外部链接的默认行为。
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const link = (e.target as Element | null)?.closest<HTMLAnchorElement>('a[href]');
      if (!link || link.target === '_blank' || link.origin !== window.location.origin) return;
      e.preventDefault();
      navigate(link.pathname + link.search + link.hash);
    });
  }

  return (
    <iframe
      title="清川"
      src="/town/index.html"
      onLoad={connectTown}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0, background: '#233347' }}
    />
  );
}
