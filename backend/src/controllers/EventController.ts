import { Request, Response } from 'express';
import { BadRequestError } from '../errors/AppError.js';
import { EventService } from '../services/EventService.js';

function parseIdParam(rawId: unknown): number {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new BadRequestError('Invalid event ID');
  }
  return id;
}

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = (req: Request, res: Response): void => {
    const event = this.eventService.createEvent(req.body ?? {});
    res.status(201).json({ event });
  };

  list = (req: Request, res: Response): void => {
    const includePast = req.query.includePast === 'true' && req.user?.role === 'admin';
    const events = this.eventService.listUpcomingEvents(includePast);
    res.status(200).json({ events });
  };

  search = (req: Request, res: Response): void => {
    const events = this.eventService.searchEvents({
      ...req.query,
      includePast: req.query.includePast === 'true' && req.user?.role === 'admin' ? 'true' : undefined
    });
    res.status(200).json({ events });
  };

  update = (req: Request, res: Response): void => {
    const id = parseIdParam(req.params.id);
    const event = this.eventService.updateEvent(id, req.body ?? {});
    res.status(200).json({ event });
  };

  remove = (req: Request, res: Response): void => {
    const id = parseIdParam(req.params.id);
    this.eventService.deleteEvent(id);
    res.status(200).json({ message: 'Event deleted successfully' });
  };
}
