import express from "express";
import { Role } from "../../../constants/roles";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { WarehouseController } from "../controllers/warehouse.controller";
import { WarehouseRepositoryMySQL } from "../repository/warehouse.repository.mysql";
import { WarehouseService } from "../services/warehouse.service";

const router = express.Router();

const warehouseRepository = new WarehouseRepositoryMySQL();
const warehouseService = new WarehouseService(warehouseRepository);
const warehouseController = new WarehouseController(warehouseService);

const allowedRoles = [Role.MASTER, Role.ADMIN, Role.SALES, Role.WAREHOUSE, Role.STAFF];

// Listado Kanban / Tabla de eventos en curso
router.get("/events", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.getWarehouseEvents(req, res)
);

// Detalle de evento con checklist de productos recibidos
router.get("/events/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.getEventDetail(req, res)
);

// Transición de columna Kanban (confirmado, preparacion, listos, transito, con_nota, recibido)
router.put("/events/:id/column", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.updateWarehouseColumn(req, res)
);

// Cambio directo de status_entrega (legacy change_status_entrega)
router.put("/events/:id/status-entrega", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.updateStatusEntrega(req, res)
);

// Actualizar cantidad_recibida de un producto individual
router.put("/events/:id/items/received", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.updateReceivedQuantity(req, res)
);

// Confirmar productos recibidos (calcula pérdidas, descuenta stock, actualiza status_recibido)
router.post("/events/:id/confirm-received", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.confirmProductsReceived(req, res)
);

// Completar devolución (todos los productos recibidos, status_recibido = 2, estatus = 6)
router.post("/events/:id/complete", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.completeEvent(req, res)
);

// Pasar a nota de pérdida (status_recibido = 1, estatus = 6)
router.post("/events/:id/loss-note", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.passToLossNote(req, res)
);

// Guardar firma de remisión (PNG base64)
router.post("/events/:id/signature", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.saveRemissionSignature(req, res)
);

// Servir imagen PNG de firma de remisión
router.get("/signatures/:filename", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.getSignatureImage(req, res)
);

// Comentarios internos del evento
router.get("/events/:id/comments", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.getInternalComments(req, res)
);
router.post("/events/:id/comments", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.createInternalComment(req, res)
);
router.put("/comments/:commentId", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.updateInternalComment(req, res)
);
router.delete("/comments/:commentId", authMiddleware, authorize(allowedRoles), (req, res) =>
    warehouseController.deleteInternalComment(req, res)
);

export default router;
