export const parsePagination = (query: Record<string, unknown>, defaults = { limit: 50, offset: 0 }) => {
  const limitRaw = Number(query.limit ?? defaults.limit);
  const offsetRaw = Number(query.offset ?? defaults.offset);
  const limit = Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(limitRaw, 200) : defaults.limit;
  const offset = Number.isFinite(offsetRaw) && offsetRaw >= 0 ? offsetRaw : defaults.offset;
  return { limit, offset };
};

/** Infer size/color requirements from category name when product flags are unset */
export const categoryNeedsSizeColor = (categoryName?: string | null) => {
  const name = (categoryName || '').toLowerCase();
  const sizeKeywords = ['shoe', 'shoes', 'heel', 'sneaker', 'boot', 'cloth', 'dress', 'dresses', 'apparel', 'wear', 'shirt', 'trouser', 'jean', 'skirt', 'top'];
  const colorKeywords = [...sizeKeywords, 'watch', 'jewel', 'accessor', 'bag', 'necklace', 'earring', 'bracelet'];
  const requires_size = sizeKeywords.some((k) => name.includes(k));
  const requires_color = colorKeywords.some((k) => name.includes(k));
  return { requires_size, requires_color };
};
