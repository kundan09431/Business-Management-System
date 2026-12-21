import { Router } from 'express';
import { getInventoryOverview, getLowStockAlerts, adjustStock } from '../controllers/inventoryController.js';
import { protect } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = Router();

router.use(protect);

router.get('/', getInventoryOverview);
router.get('/low-stock', getLowStockAlerts);
router.patch('/adjust/:productId', authorizeRoles('admin', 'manager'), adjustStock);

export default router;
