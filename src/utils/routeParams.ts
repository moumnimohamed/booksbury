/** The `id` route parameter, for `getId` on the book screens of the root stack. */
export const bookIdParam = ({ params }: { params?: Record<string, unknown> }): string | undefined =>
  typeof params?.id === 'string' ? params.id : undefined;
