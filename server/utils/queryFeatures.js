/**
 * Shared pagination, sorting, and search helper for list endpoints.
 */
export const buildPaginationMeta = (total, page, limit) => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    total,
    page,
    limit,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};

export const parseListQuery = (query, allowedSortFields = ['createdAt'], defaultSortField = 'createdAt') => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 10));
  const skip = (page - 1) * limit;

  const sortBy = allowedSortFields.includes(query.sortBy) ? query.sortBy : defaultSortField;
  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
  const sort = { [sortBy]: sortOrder };

  const search = typeof query.search === 'string' ? query.search.trim() : '';

  return { page, limit, skip, sort, sortBy, sortOrder: sortOrder === 1 ? 'asc' : 'desc', search };
};

export const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export default { buildPaginationMeta, parseListQuery, escapeRegex };
