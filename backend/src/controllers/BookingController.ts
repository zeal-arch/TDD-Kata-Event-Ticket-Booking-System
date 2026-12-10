import { Request, Response } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import { BookingService } from '../services/BookingService.js';
import { parsePositiveIntId } from '../utils/validation.js';

export class BookingController {
  constructor(private readonly bookingService: BookingService) {}

  book = (req: Request, res: Response): void => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const eventId = parsePositiveIntId(req.params.id, 'event ID');
    const result = this.bookingService.bookTickets(req.user.id, eventId, req.body?.tickets);
    res.status(201).json(result);
  };

  addSeats = (req: Request, res: Response): void => {
    const eventId = parsePositiveIntId(req.params.id, 'event ID');
    const event = this.bookingService.addSeats(eventId, req.body?.seats);
    res.status(200).json({ event });
  };

  myBookings = (req: Request, res: Response): void => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const bookings = this.bookingService.getUserBookings(req.user.id);
    res.status(200).json({ bookings });
  };

  cancel = (req: Request, res: Response): void => {
    if (!req.user) {
      throw new UnauthorizedError();
    }
    const bookingId = parsePositiveIntId(req.params.id, 'booking ID');
    const result = this.bookingService.cancelBooking(req.user.id, bookingId);
    res.status(200).json(result);
  };
}
