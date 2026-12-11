import { BadRequestError, ForbiddenError, NotFoundError } from '../errors/AppError.js';
import {
  BookingRecord,
  BookingWithEvent,
  DatabaseStore,
  EventRecord
} from '../repositories/types.js';
import { parsePositiveWholeNumber } from '../utils/validation.js';

export interface BookingActionResult {
  booking: BookingRecord;
  seatsAvailable: number;
}

export class BookingService {
  constructor(private readonly store: DatabaseStore) {}

  async bookTickets(
    userId: number,
    eventId: number,
    rawTickets: unknown
  ): Promise<BookingActionResult> {
    const tickets = parsePositiveWholeNumber(rawTickets, 'tickets');

    return this.store.inTransaction(async ({ events, bookings }) => {
      const event = await events.findById(eventId, { forUpdate: true });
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

      const updatedEvent = await events.adjustSeats(event.id, -tickets);
      const totalPrice = Number((event.ticketPrice * tickets).toFixed(2));
      const booking = await bookings.create({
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

  async addSeats(eventId: number, rawSeats: unknown): Promise<EventRecord> {
    const seats = parsePositiveWholeNumber(rawSeats, 'seats');

    return this.store.inTransaction(async ({ events }) => {
      const event = await events.findById(eventId, { forUpdate: true });
      if (!event) {
        throw new NotFoundError('Event not found');
      }
      return events.adjustSeats(event.id, seats);
    });
  }

  async getUserBookings(userId: number): Promise<BookingWithEvent[]> {
    return this.store.bookings.findByUserIdWithEvent(userId);
  }

  async cancelBooking(userId: number, bookingId: number): Promise<BookingActionResult> {
    return this.store.inTransaction(async ({ events, bookings }) => {
      const booking = await bookings.findById(bookingId, { forUpdate: true });
      if (!booking) {
        throw new NotFoundError('Booking not found');
      }

      if (booking.userId !== userId) {
        throw new ForbiddenError('Only the user who made this booking can cancel it');
      }

      if (booking.status === 'cancelled') {
        throw new BadRequestError('Booking is already cancelled');
      }

      const event = await events.findById(booking.eventId, { forUpdate: true });
      if (!event) {
        throw new NotFoundError('Associated event not found');
      }

      if (Date.parse(event.dateTime) <= Date.now()) {
        throw new BadRequestError('Cannot cancel a booking after the event has started');
      }

      const cancelledBooking = await bookings.markCancelled(booking.id);
      const updatedEvent = await events.adjustSeats(event.id, booking.tickets);

      return {
        booking: cancelledBooking,
        seatsAvailable: updatedEvent.seatsAvailable
      };
    });
  }
}
