const router = require('express').Router();
const payroll = require('../controllers/payrollController');
const { verifyToken, checkRole } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

const { OWNER, ACCOUNTANT } = ROLES;

router.use(verifyToken);
router.get('/', checkRole([OWNER, ACCOUNTANT]), payroll.list);
router.post('/', checkRole([OWNER, ACCOUNTANT]), payroll.create);
router.delete('/:id', checkRole([OWNER]), payroll.remove);

module.exports = router;
