import express from "express";
import { Role } from "../../../constants/roles";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { ClientEventsController } from "../controllers/clientEvents.controller";
import { ClientEventsRepositoryMySQL } from "../repository/clientEvents.repository.mysql";
import { ClientEventsService } from "../services/clientEvents.service";

const router = express.Router();

const clientEventsRepository = new ClientEventsRepositoryMySQL();
const clientEventsService = new ClientEventsService(clientEventsRepository);
const clientEventsController = new ClientEventsController(clientEventsService);

const allowedRoles: Role[] = [
    Role.MASTER,
    Role.ADMIN,
    Role.SALES,
    Role.WAREHOUSE,
    Role.STAFF,
];

router.get("/search", authMiddleware, authorize(allowedRoles), (req, res) =>
    clientEventsController.search(req, res)
);

router.get("/company/:companyId/events", authMiddleware, authorize(allowedRoles), (req, res) =>
    clientEventsController.getCompanyEvents(req, res)
);

router.get("/:clientId/events", authMiddleware, authorize(allowedRoles), (req, res) =>
    clientEventsController.getClientEvents(req, res)
);

export default router;
