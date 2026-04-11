const { Router } = require('express');
const UserController = require('../controllers/user.controller');
const { authenticate, authorize } = require('../middleware/auth.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const { updateUserSchema } = require('../utils/validators');

function createUserRouter(db = null) {
  const router = Router();
  const ctrl = new UserController(db);

  // All user routes require authentication
  router.use(authenticate);

  /**
   * @route  GET /api/users
   * @desc   List all users
   * @access Admin only
   */
  router.get('/', authorize('admin'), ctrl.getAll);

  /**
   * @route  GET /api/users/:id
   * @desc   Get a single user by ID
   * @access Admin only
   */
  router.get('/:id', authorize('admin'), ctrl.getById);

  /**
   * @route  PATCH /api/users/:id
   * @desc   Update a user's name, role, or status
   * @access Admin only
   */
  router.patch('/:id', authorize('admin'), validateBody(updateUserSchema), ctrl.update);

  /**
   * @route  DELETE /api/users/:id
   * @desc   Delete a user (cannot delete self)
   * @access Admin only
   */
  router.delete('/:id', authorize('admin'), ctrl.delete);

  return router;
}

module.exports = createUserRouter;
