export interface MappedHttpError {
  status: number;
  body: unknown;
}

export abstract class HttpErrorMapper {
  abstract map(exception: unknown): MappedHttpError | null;
}

export const HTTP_ERROR_MAPPERS = Symbol("HTTP_ERROR_MAPPERS");
