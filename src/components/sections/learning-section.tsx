import { LineList } from '@/components/ui/entry';
import { LearningData } from '@/types';

export function LearningSection({ data }: { data: LearningData }) {
  return <LineList items={data.items} />;
}
