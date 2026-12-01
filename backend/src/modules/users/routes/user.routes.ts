import express from "express";
import { Role } from "../../../constants/roles";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { UserController } from "../controllers/user.controller";
import { UserRepositoryMySQL } from "../repository/user.repository.mysql";
import { UserService } from "../services/user.service";

const router = express.Router();

const userRepository = new UserRepositoryMySQL();
const userService = new UserService(userRepository);
const userController = new UserController(userService);

const allowedRoles = [Role.MASTER, Role.ADMIN];

// Catálogos auxiliares (rutas estáticas antes de /:id)
router.get("/areas", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.getAreas(req, res)
);
router.get("/permissions", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.getAllPermissions(req, res)
);

// CRUD de usuarios
router.get("/", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.listUsers(req, res)
);
router.get("/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.getUserById(req, res)
);
router.post("/", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.createUser(req, res)
);
router.put("/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.updateUser(req, res)
);
router.patch("/:id/status", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.toggleUserStatus(req, res)
);
router.put("/:id/status", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.toggleUserStatus(req, res)
);
router.delete("/:id", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.deleteUser(req, res)
);

// Permisos por usuario
router.get("/:id/permissions", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.getUserPermissions(req, res)
);
router.put("/:id/permissions", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.syncUserPermissions(req, res)
);
router.post("/:id/permissions", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.addUserPermissions(req, res)
);
router.delete("/:id/permissions", authMiddleware, authorize(allowedRoles), (req, res) =>
    userController.removeUserPermissions(req, res)
);

export default router;
