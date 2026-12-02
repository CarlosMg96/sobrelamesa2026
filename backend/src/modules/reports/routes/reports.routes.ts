import express from "express";
import { Role } from "../../../constants/roles";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { ReportsController } from "../controllers/reports.controller";
import { ReportsRepositoryMySQL } from "../repository/reports.repository.mysql";
import { ReportsService } from "../services/reports.service";

const router = express.Router();

const reportsRepository = new ReportsRepositoryMySQL();
const reportsService = new ReportsService(reportsRepository);
const reportsController = new ReportsController(reportsService);

const allowedRoles = [Role.MASTER, Role.ADMIN, Role.SALES];

router.get("/summary", authMiddleware, authorize(allowedRoles), (req, res) =>
    reportsController.getSummary(req, res)
);

router.get("/sales-by-solver", authMiddleware, authorize(allowedRoles), (req, res) =>
    reportsController.getSalesBySolver(req, res)
);

router.get("/top-products", authMiddleware, authorize(allowedRoles), (req, res) =>
    reportsController.getTopProducts(req, res)
);

router.get("/top-clients", authMiddleware, authorize(allowedRoles), (req, res) =>
    reportsController.getTopClients(req, res)
);

router.get("/products-losses", authMiddleware, authorize(allowedRoles), (req, res) =>
    reportsController.getProductsLosses(req, res)
);

router.get("/payment-methods", authMiddleware, authorize(allowedRoles), (req, res) =>
    reportsController.getPaymentMethods(req, res)
);

router.get("/login-attempts", authMiddleware, authorize(allowedRoles), (req, res) =>
    reportsController.getLoginAttempts(req, res)
);

export default router;
