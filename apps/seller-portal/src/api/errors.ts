export class ApiError extends Error {
  constructor(
    public code: string,
    public httpStatus: number,
    public fields?: Record<string, string>,
    public requestId?: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}

export function errorKey(code: string): string {
  return `errors:${code}`;
}
