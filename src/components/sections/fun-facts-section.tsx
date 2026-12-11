import { LineList } from '@/components/ui/entry';
import { FunFactsData } from '@/types';

export function FunFactsSection({ data }: { data: FunFactsData }) {
  return <LineList items={data.items} />;
}
