import { LineList } from '@/components/ui/entry';
import { CurrentWorkData } from '@/types';

export function CurrentWorkSection({ data }: { data: CurrentWorkData }) {
  return <LineList items={data.items} />;
}
