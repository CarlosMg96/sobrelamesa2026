import express from "express";
import { Role } from "../../../constants/roles";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { SettingsController } from "../controllers/settings.controller";
import { SettingsRepositoryMySQL } from "../repository/settings.repository.mysql";
import { SettingsService } from "../services/settings.service";

const router = express.Router();

const settingsRepository = new SettingsRepositoryMySQL();
const settingsService = new SettingsService(settingsRepository);
const settingsController = new SettingsController(settingsService);

const allowedRoles = [Role.MASTER, Role.ADMIN];

// Resumen general
router.get("/summary", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.getSummary(req, res)
);

// =========================================================================
// Días Feriados (dias_feriados)
// =========================================================================
router.get("/holidays", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.listHolidays(req, res)
);
router.post("/holidays/seed", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.seedHolidays(req, res)
);
router.post("/holidays", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.createHoliday(req, res)
);
router.put("/holidays/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.updateHoliday(req, res)
);
router.patch("/holidays/:id/toggle", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.toggleHolidayBlocked(req, res)
);
router.put("/holidays/:id/toggle", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.toggleHolidayBlocked(req, res)
);
router.delete("/holidays/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.deleteHoliday(req, res)
);

// =========================================================================
// Políticas (politicas)
// =========================================================================
router.get("/policies", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.listPolicies(req, res)
);
router.put("/policies/reorder", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.reorderPolicies(req, res)
);
router.post("/policies", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.createPolicy(req, res)
);
router.put("/policies/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.updatePolicy(req, res)
);
router.patch("/policies/:id/status", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.togglePolicyStatus(req, res)
);
router.put("/policies/:id/status", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.togglePolicyStatus(req, res)
);
router.delete("/policies/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.deletePolicy(req, res)
);

// =========================================================================
// Tipos de Evento (tipo_evento)
// =========================================================================
router.get("/event-types", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.listEventTypes(req, res)
);
router.post("/event-types", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.createEventType(req, res)
);
router.put("/event-types/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.updateEventType(req, res)
);
router.patch("/event-types/:id/status", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.toggleEventTypeStatus(req, res)
);
router.put("/event-types/:id/status", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.toggleEventTypeStatus(req, res)
);
router.delete("/event-types/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    settingsController.deleteEventType(req, res)
);

export default router;
