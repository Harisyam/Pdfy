import { useStore } from '@/stores';
import { ContinuousViewport } from '@/pillars/1-viewing/components/ContinuousViewport';
import { HomeRoute } from './HomeRoute';

export function EditorRoute() {
  const doc = useStore((s) => s.doc);
  if (!doc) return <HomeRoute />;
  return <ContinuousViewport doc={doc.doc} />;
}
