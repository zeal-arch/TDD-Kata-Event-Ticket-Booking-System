import { DatabaseSync } from 'node:sqlite';
import { runInTransaction } from '../db/database.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors/AppError.js';
import {
  BookingRecord,
  BookingRepository,
  BookingWithEvent
} from '../repositories/BookingRepository.js';
import { EventRecord, EventRepository } from '../repositories/EventRepository.js';
import { parsePositiveWholeNumber } from '../utils/validation.js';

export interface BookingActionResult {
  booking: BookingRecord;
  seatsAvailable: number;
}

export class BookingService {
  constructor(
    private readonly db: DatabaseSync,
    private readonly bookingRepository: BookingRepository,
    private readonly eventRepository: EventRepository
  ) {}

  bookTickets(userId: number, eventId: number, rawTickets: unknown): BookingActionResult {
    const tickets = parsePositiveWholeNumber(rawTickets, 'tickets');

    return runInTransaction(this.db, () => {
      const event = this.eventRepository.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }

      if (Date.parse(event.dateTime) <= Date.now()) {
        throw new BadRequestError('Cannot book tickets for a past event that has already started');
      }

      if (tickets > event.seatsAvailable) {
        throw new BadRequestError(
          `Requested ${tickets} tickets, but only ${event.seatsAvailable} seats available`
        );
      }

      const updatedEvent = this.eventRepository.adjustSeats(event.id, -tickets);
      const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));
      const booking = this.bookingRepository.create({
        userId,
        eventId: event.id,
        tickets,
        totalPrice
      });

      return {
        booking,
        seatsAvailable: updatedEvent.seatsAvailable
      };
    });
  }

  addSeats(eventId: number, rawSeats: unknown): EventRecord {
    const seats = parsePositiveWholeNumber(rawSeats, 'seats');

    return runInTransaction(this.db, () => {
      const event = this.eventRepository.findById(eventId);
      if (!event) {
        throw new NotFoundError('Event not found');
      }
      return this.eventRepository.adjustSeats(event.id, seats);
    });
  }

  getUserBookings(userId: number): BookingWithEvent[] {
    return this.bookingRepository.findByUserIdWithEvent(userId);
  }

  cancelBooking(userId: number, bookingId: number): BookingActionResult {
    return runInTransaction(this.db, () => {
      const booking = this.bookingRepository.findById(bookingId);
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new BadRequestError('Booking is already cancelled');
      }

      const event = this.eventRepository.findById(booking.eventId);
      if (!event) {
        throw new NotFoundError('Associated event not found');
      }

      if (Date.parse(event.dateTime) <= Date.now()) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      const cancelledBooking = this.bookingRepository.markCancelled(booking.id);
      const updatedEvent = this.eventRepository.adjustSeats(event.id, booking.tickets);

      return {
        booking: cancelledBooking,
        seatsAvailable: updatedEvent.seatsAvailable
      };
    });
  }
}
