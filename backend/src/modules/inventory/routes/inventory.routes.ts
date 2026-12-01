import express from "express";
import { INVENTORY_ALLOWED_ROLES } from "../../../constants/inventory.constants";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { InventoryController } from "../controllers/inventory.controller";
import { InventoryRepositoryMySQL } from "../repository/inventory.repository.mysql";
import { InventoryService } from "../services/inventory.service";

const router = express.Router();

const inventoryRepository = new InventoryRepositoryMySQL();
const inventoryService = new InventoryService(inventoryRepository);
const inventoryController = new InventoryController(inventoryService);

const allowedRoles = [...INVENTORY_ALLOWED_ROLES];

// Inventario general / por rango de fechas / notas de pérdida (ProductoController legacy)
router.get("/all", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getInventoryAll(req, res)
);
router.get("/range", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getInventoryByDateRange(req, res)
);
router.get("/product-events", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getProductEvents(req, res)
);
router.get("/loss-note-products", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getLossNoteProducts(req, res)
);
router.get("/loss-note-report", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getLossNoteReport(req, res)
);

// Inventario por día (InventarioDiaController legacy)
router.get("/day/categories", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getDayCategories(req, res)
);
router.get("/day/data", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getDayMatrix(req, res)
);
router.get("/day/detail", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getDayDetail(req, res)
);
router.get("/day/event/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getDayEventDetail(req, res)
);
router.get("/day/maintenance", authMiddleware, authorize(allowedRoles), (req, res) =>
    inventoryController.getMaintenanceInfo(req, res)
);

export default router;
