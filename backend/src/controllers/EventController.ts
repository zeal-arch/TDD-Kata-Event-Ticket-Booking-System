import { Request, Response } from 'express';
import { EventService } from '../services/EventService.js';
import { parsePositiveIntId } from '../utils/validation.js';

export class EventController {
  constructor(private readonly eventService: EventService) {}

  create = async (req: Request, res: Response): Promise<void> => {
    const event = await this.eventService.createEvent(req.body ?? {});
    res.status(201).json({ event });
  };

  list = async (req: Request, res: Response): Promise<void> => {
    const includePast = req.query.includePast === 'true' && req.user?.role === 'admin';
    const events = await this.eventService.listUpcomingEvents(includePast);
    res.status(200).json({ events });
  };

  search = async (req: Request, res: Response): Promise<void> => {
    const events = await this.eventService.searchEvents({
      ...req.query,
      includePast: req.query.includePast === 'true' && req.user?.role === 'admin' ? 'true' : undefined
    });
    res.status(200).json({ events });
  };

  update = async (req: Request, res: Response): Promise<void> => {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    const event = await this.eventService.updateEvent(id, req.body ?? {});
    res.status(200).json({ event });
  };

  remove = async (req: Request, res: Response): Promise<void> => {
    const id = parsePositiveIntId(req.params.id, 'event ID');
    await this.eventService.deleteEvent(id);
    res.status(200).json({ message: 'Event deleted successfully' });
  };
}
