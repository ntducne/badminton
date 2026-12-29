import type { Collection, Document, Filter } from 'mongodb';
import { paginate, type Pagination } from './pagination';

export async function findPage<T extends Document>(
  collection: Collection<T>,
  filter: Filter<T>,
  sort: Record<string, 1 | -1>,
  { page, pageSize }: { page: number; pageSize: number },
  computed: Document = {}
): Promise<{ items: T[]; pagination: Pagination }> {
  const pagination = paginate(await collection.countDocuments(filter), page, pageSize);
  const found = await collection
    .aggregate<T>([
      { $match: filter },
      ...(Object.keys(computed).length ? [{ $addFields: computed }] : []),
      { $sort: { ...sort, _id: 1 } },
      { $skip: (pagination.page - 1) * pageSize },
      { $limit: pageSize },
      { $unset: ['_id', ...Object.keys(computed)] },
    ])
    .toArray();
  return {
    items: found,
    pagination,
  };
}
