const router = require('express').Router();
const auth = require('../controllers/authController');
const { verifyToken } = require('../middleware/auth');
const { loginLimiter } = require('../middleware/rateLimit');

router.post('/register', auth.register);
router.post('/login', loginLimiter(), auth.login);
router.get('/me', verifyToken, auth.me);

module.exports = router;
