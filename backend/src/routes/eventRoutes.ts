import { RequestHandler, Router } from 'express';
import { BookingController } from '../controllers/BookingController.js';
import { EventController } from '../controllers/EventController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

export function createEventRouter(
  eventController: EventController,
  bookingController: BookingController,
  requireAuth: RequestHandler
): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/', eventController.list);
  router.get('/search', eventController.search);
  router.post('/', requireAdmin, eventController.create);
  router.put('/:id', requireAdmin, eventController.update);
  router.delete('/:id', requireAdmin, eventController.remove);

  router.post('/:id/book', bookingController.book);
  router.post('/:id/add-seats', requireAdmin, bookingController.addSeats);

  return router;
}
