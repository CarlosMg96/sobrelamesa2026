import express from "express";
import { Role } from "../../../constants/roles";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { IncomeController } from "../controllers/income.controller";
import { IncomeRepositoryMySQL } from "../repository/income.repository.mysql";
import { IncomeService } from "../services/income.service";

const router = express.Router();

const incomeRepository = new IncomeRepositoryMySQL();
const incomeService = new IncomeService(incomeRepository);
const incomeController = new IncomeController(incomeService);

const READ_ROLES = [Role.MASTER, Role.ADMIN, Role.SALES];
const CREATE_ROLES = [Role.MASTER, Role.ADMIN, Role.SALES];
const MANAGE_ROLES = [Role.MASTER, Role.ADMIN];

// Listado paginado + KPIs y exportación CSV
router.get("/", authMiddleware, authorize(READ_ROLES), (req, res) =>
    incomeController.list(req, res)
);
router.get("/export", authMiddleware, authorize(READ_ROLES), (req, res) =>
    incomeController.exportCsv(req, res)
);

// Comprobante local (stream directo para <img> / PDF)
router.get("/evidence/:filename", (req, res) =>
    incomeController.getEvidence(req, res)
);

// Detalle e historial de un ingreso
router.get("/:id", authMiddleware, authorize(READ_ROLES), (req, res) =>
    incomeController.getById(req, res)
);

// Alta y edición de ingresos
router.post("/", authMiddleware, authorize(CREATE_ROLES), (req, res) =>
    incomeController.create(req, res)
);
router.put("/:id", authMiddleware, authorize(MANAGE_ROLES), (req, res) =>
    incomeController.update(req, res)
);

// Autorizar / rechazar / cambiar estatus
router.post("/:id/authorize", authMiddleware, authorize(MANAGE_ROLES), (req, res) =>
    incomeController.authorize(req, res)
);
router.post("/:id/reject", authMiddleware, authorize(MANAGE_ROLES), (req, res) =>
    incomeController.reject(req, res)
);
router.patch("/:id/status", authMiddleware, authorize(MANAGE_ROLES), (req, res) =>
    incomeController.changeStatus(req, res)
);

// Eliminar ingreso (bloqueado si está autorizado)
router.delete("/:id", authMiddleware, authorize(MANAGE_ROLES), (req, res) =>
    incomeController.remove(req, res)
);

export default router;
