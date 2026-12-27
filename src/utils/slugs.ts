export function tagToSlug(tag: string): string {
  return tag.replace(/\//g, '-');
}

export function seriesToSlug(series: string): string {
  return series
    .replace(/[\[\]]/g, '')
    .replace(/[\s/]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function categoryToSlug(category: string): string {
  return category
    .replace(/[\s/·]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}
