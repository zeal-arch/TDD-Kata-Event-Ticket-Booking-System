import { RequestHandler, Router } from 'express';
import { EventController } from '../controllers/EventController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

export function createEventRouter(
  controller: EventController,
  requireAuth: RequestHandler
): Router {
  const router = Router();

  router.use(requireAuth);

  router.get('/', controller.list);
  router.get('/search', controller.search);
  router.post('/', requireAdmin, controller.create);
  router.put('/:id', requireAdmin, controller.update);
  router.delete('/:id', requireAdmin, controller.remove);

  return router;
}
