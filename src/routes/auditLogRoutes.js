const express = require('express');
const router = express.Router();
const { authenticate, authorize } = require('../middlewares/auth');
const validate = require('../middlewares/validate');
const { listQuery, idParam } = require('../validations/auditLogSchema');
const auditLogController = require('../controllers/auditLogController');

// Semua endpoint audit hanya untuk admin
router.use(authenticate, authorize('admin'));

router.get('/', validate({ query: listQuery }), auditLogController.getAuditLogs);
router.get('/:id', validate({ params: idParam }), auditLogController.getAuditLogById);

module.exports = router;