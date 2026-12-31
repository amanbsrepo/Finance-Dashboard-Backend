const { Router } = require('express');
const UserController = require('../controllers/user.controller');
const { createAuthenticate, authorize } = require('../middleware/auth.middleware');
const { requireUuid, validateBody, validateQuery } = require('../middleware/validate.middleware');
const { createUserSchema, updateUserSchema, userQuerySchema } = require('../utils/validators');

function createUserRouter(db) {
  const router = Router();
  const ctrl = new UserController(db);

  // Every user route is for admins
  router.use(createAuthenticate(db), authorize('admin'));

  router.param('id', requireUuid);

  /**
   * @route  GET /api/users
   * @desc   List all users
   * @access Admin only
   */
  router.get('/', validateQuery(userQuerySchema), ctrl.getAll);

  /**
   * @route  GET /api/users/:id
   * @desc   Get a single user by ID
   * @access Admin only
   */
  router.get('/:id', ctrl.getById);

  /**
   * @route  POST /api/users
   * @desc   Create an account with any role
   * @access Admin only
   */
  router.post('/', validateBody(createUserSchema), ctrl.create);

  /**
   * @route  PATCH /api/users/:id
   * @desc   Update a user's name, role, or status
   * @access Admin only
   */
  router.patch('/:id', validateBody(updateUserSchema), ctrl.update);

  /**
   * @route  DELETE /api/users/:id
   * @desc   Delete a user (cannot delete self)
   * @access Admin only
   */
  router.delete('/:id', ctrl.delete);

  return router;
}

module.exports = createUserRouter;
