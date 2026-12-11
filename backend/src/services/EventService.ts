import { BadRequestError, ConflictError, NotFoundError } from '../errors/AppError.js';
import {
  CreateEventData,
  EventRecord,
  EventSearchFilters,
  IEventRepository,
  UpdateEventData
} from '../repositories/types.js';

export interface EventPayloadInput {
  eventCode?: unknown;
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateTime?: unknown;
  ticketPrice?: unknown;
  seatsAvailable?: unknown;
}

export interface SearchQueryInput {
  name?: unknown;
  venue?: unknown;
  category?: unknown;
  dateFrom?: unknown;
  dateTo?: unknown;
  minPrice?: unknown;
  maxPrice?: unknown;
  includePast?: unknown;
}

function parseRequiredString(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestError(`${fieldName} is required`);
  }
  return value.trim();
}

function parseIsoDate(value: unknown, fieldName: string): string {
  if (typeof value !== 'string' || !value.trim()) {
    throw new BadRequestError(`${fieldName} must be a valid ISO date string`);
  }
  const timestamp = Date.parse(value);
  if (Number.isNaN(timestamp)) {
    throw new BadRequestError(`${fieldName} must be a valid date`);
  }
  return new Date(timestamp).toISOString();
}

function parseNonNegativeNumber(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value) || value < 0) {
    throw new BadRequestError(`${fieldName} must be a non-negative number`);
  }
  return value;
}

function parseNonNegativeInteger(value: unknown, fieldName: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    throw new BadRequestError(`${fieldName} must be a whole number of at least 0`);
  }
  return value;
}

function parseOptionalString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function parseOptionalNumber(value: unknown, fieldName: string): number | undefined {
  if (value === undefined || value === '') {
    return undefined;
  }
  const num = Number(value);
  if (Number.isNaN(num) || !Number.isFinite(num) || num < 0) {
    throw new BadRequestError(`${fieldName} must be a valid non-negative number`);
  }
  return num;
}

export class EventService {
  constructor(private readonly eventRepository: IEventRepository) {}

  async createEvent(input: EventPayloadInput): Promise<EventRecord> {
    const data: CreateEventData = {
      eventCode: parseRequiredString(input.eventCode, 'eventCode'),
      name: parseRequiredString(input.name, 'name'),
      venue: parseRequiredString(input.venue, 'venue'),
      category: parseRequiredString(input.category, 'category'),
      dateTime: parseIsoDate(input.dateTime, 'dateTime'),
      ticketPrice: parseNonNegativeNumber(input.ticketPrice, 'ticketPrice'),
      seatsAvailable: parseNonNegativeInteger(input.seatsAvailable, 'seatsAvailable')
    };

    const existingWithCode = await this.eventRepository.findByEventCode(data.eventCode);
    if (existingWithCode) {
      throw new ConflictError(`An event with event code "${data.eventCode}" already exists`);
    }

    return this.eventRepository.create(data);
  }

  async listUpcomingEvents(includePast = false): Promise<EventRecord[]> {
    return this.eventRepository.listUpcoming(new Date().toISOString(), includePast);
  }

  async searchEvents(query: SearchQueryInput): Promise<EventRecord[]> {
    const dateFromStr = parseOptionalString(query.dateFrom);
    const dateToStr = parseOptionalString(query.dateTo);

    const filters: EventSearchFilters = {
      name: parseOptionalString(query.name),
      venue: parseOptionalString(query.venue),
      category: parseOptionalString(query.category),
      dateFrom: dateFromStr ? parseIsoDate(dateFromStr, 'dateFrom') : undefined,
      dateTo: dateToStr ? parseIsoDate(dateToStr, 'dateTo') : undefined,
      minPrice: parseOptionalNumber(query.minPrice, 'minPrice'),
      maxPrice: parseOptionalNumber(query.maxPrice, 'maxPrice'),
      includePast: query.includePast === 'true'
    };

    return this.eventRepository.search(filters, new Date().toISOString());
  }

  async updateEvent(id: number, input: EventPayloadInput): Promise<EventRecord> {
    const existing = await this.eventRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Event not found');
    }

    const updateData: UpdateEventData = {};

    if (input.eventCode !== undefined) {
      const code = parseRequiredString(input.eventCode, 'eventCode');
      const duplicate = await this.eventRepository.findByEventCode(code);
      if (duplicate && duplicate.id !== id) {
        throw new ConflictError(`An event with event code "${code}" already exists`);
      }
      updateData.eventCode = code;
    }
    if (input.name !== undefined) {
      updateData.name = parseRequiredString(input.name, 'name');
    }
    if (input.venue !== undefined) {
      updateData.venue = parseRequiredString(input.venue, 'venue');
    }
    if (input.category !== undefined) {
      updateData.category = parseRequiredString(input.category, 'category');
    }
    if (input.dateTime !== undefined) {
      updateData.dateTime = parseIsoDate(input.dateTime, 'dateTime');
    }
    if (input.ticketPrice !== undefined) {
      updateData.ticketPrice = parseNonNegativeNumber(input.ticketPrice, 'ticketPrice');
    }
    if (input.seatsAvailable !== undefined) {
      updateData.seatsAvailable = parseNonNegativeInteger(input.seatsAvailable, 'seatsAvailable');
    }

    const updated = await this.eventRepository.update(id, updateData);
    if (!updated) {
      throw new NotFoundError('Event not found');
    }
    return updated;
  }

  async deleteEvent(id: number): Promise<void> {
    const deleted = await this.eventRepository.delete(id);
    if (!deleted) {
      throw new NotFoundError('Event not found');
    }
  }
}
