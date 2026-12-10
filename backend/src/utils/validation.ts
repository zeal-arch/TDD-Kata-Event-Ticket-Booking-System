import { BadRequestError } from '../errors/AppError.js';

export function parsePositiveIntId(rawId: unknown, label = 'ID'): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new BadRequestError(`Invalid ${label}`);
  }
  return id;
}

export function parsePositiveWholeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    throw new BadRequestError(`${fieldName} must be a whole number of at least 1`);
  }
  return value;
}
