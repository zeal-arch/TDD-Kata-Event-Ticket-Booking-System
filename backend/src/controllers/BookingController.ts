import { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import { BookingService } from '../services/BookingService.js';
import { parsePositiveIntId } from '../utils/validation.js';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const eventId = parsePositiveIntId(req.params.id, 'event ID');
    const result = await this.bookingService.bookTickets(req.user.id, eventId, req.body?.tickets);
    res.status(201).json(result);
  };

  addSeats = async (req: Request, res: Response): Promise<void> => {
    const eventId = parsePositiveIntId(req.params.id, 'event ID');
    const event = await this.bookingService.addSeats(eventId, req.body?.seats);
    res.status(200).json({ event });
  };

  myBookings = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const bookings = await this.bookingService.getUserBookings(req.user.id);
    res.status(200).json({ bookings });
  };

  cancel = async (req: Request, res: Response): Promise<void> => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const bookingId = parsePositiveIntId(req.params.id, 'booking ID');
    const result = await this.bookingService.cancelBooking(req.user.id, bookingId);
    res.status(200).json(result);
  };
}
