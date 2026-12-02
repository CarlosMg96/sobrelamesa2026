import express from "express";
import { PublicController } from "../controllers/public.controller";
import { PublicRepositoryMySQL } from "../repository/public.repository.mysql";
import { PublicService } from "../services/public.service";

const router = express.Router();

const publicRepository = new PublicRepositoryMySQL();
const publicService = new PublicService(publicRepository);
const publicController = new PublicController(publicService);

// Rutas públicas (sin authMiddleware)
router.get("/quote/:token", (req, res) => publicController.getQuote(req, res));
router.post("/quote/:token/sign", (req, res) =>
    publicController.signQuote(req, res)
);

router.get("/logistics/:token", (req, res) =>
    publicController.getLogistics(req, res)
);
router.post("/logistics/:token/sign", (req, res) =>
    publicController.signLogistics(req, res)
);

router.get("/policies", (req, res) => publicController.getPolicies(req, res));

router.get("/signatures/:folder/:filename", (req, res) =>
    publicController.getSignature(req, res)
);

export default router;
