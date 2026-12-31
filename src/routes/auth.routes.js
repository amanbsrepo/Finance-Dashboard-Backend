const { Router } = require('express');
const AuthController = require('../controllers/auth.controller');
const { createAuthenticate } = require('../middleware/auth.middleware');
const { validateBody } = require('../middleware/validate.middleware');
const { registerSchema, loginSchema } = require('../utils/validators');

function createAuthRouter(db = null) {
  const router = Router();
  const ctrl = new AuthController(db);

  /**
   * @route  POST /api/auth/register
   * @desc   Create a viewer account. Admins assign other roles through /api/users.
   * @access Public
   */
  router.post('/register', validateBody(registerSchema), ctrl.register);

  /**
   * @route  POST /api/auth/login
   * @desc   Login and receive JWT token
   * @access Public
   */
  router.post('/login', validateBody(loginSchema), ctrl.login);

  /**
   * @route  GET /api/auth/me
   * @desc   Get currently authenticated user's profile
   * @access Private
   */
  router.get('/me', createAuthenticate(db), ctrl.me);

  return router;
}

module.exports = createAuthRouter;
