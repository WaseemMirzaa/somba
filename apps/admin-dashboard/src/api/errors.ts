export class ApiError extends Error {
  constructor(
    public code: string,
    public status: number,
    public fields?: Record<string, string>,
    public requestId?: string,
  ) {
    super(code);
    this.name = 'ApiError';
  }
}
