import express from "express";
import { ProductController } from "../controllers/product.controller";
import { ProductService } from "../services/product.service";
import { ProductRepositoryMySQL } from "../repository/product.repository.mysql";
import { authMiddleware } from "../../../middlewares/auth";
import { authorize } from "../../../middlewares/authorize.middleware";
import { Role } from "../../../constants/roles";

const router = express.Router();

const productsRepository = new ProductRepositoryMySQL();
const productService = new ProductService(productsRepository);
const productController = new ProductController(productService);

const READ_ROLES = [Role.MASTER, Role.ADMIN, Role.SALES, Role.WAREHOUSE, Role.STAFF];
const WRITE_ROLES = [Role.MASTER, Role.ADMIN, Role.SALES, Role.WAREHOUSE];
const DELETE_ROLES = [Role.MASTER, Role.ADMIN];

const rawImageUpload = express.raw({
    type: ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/gif"],
    limit: "10mb",
});

// Public image serving for locally uploaded product images
router.get("/images/:filename", (req, res) => productController.getProductImage(req, res));

// Products list, stats, export & availability
router.get("/list", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getListProducts(req, res));
router.get("/export", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getAllProducts(req, res));
router.get("/statistics", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getStatistics(req, res));
router.post("/check-availability", authMiddleware, authorize(READ_ROLES), (req, res) => productController.checkAvailability(req, res));

// Single product CRUD, image upload, duplicate, stock & history
router.get("/product/:id", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getProductById(req, res));
router.post("/product", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.createProduct(req, res));
router.put("/product/:id", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.updateProduct(req, res));
router.post("/product/:id/image", authMiddleware, authorize(WRITE_ROLES), rawImageUpload, (req, res) => productController.uploadProductImage(req, res));
router.delete("/product/:id", authMiddleware, authorize(DELETE_ROLES), (req, res) => productController.deleteProduct(req, res));
router.post("/product/:id/duplicate", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.duplicateProduct(req, res));
router.post("/product/:id/stock", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.changeStock(req, res));
router.get("/product/:id/history", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getProductHistory(req, res));

// Product <-> Providers relations
router.get("/product/:id/providers", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getProductProviders(req, res));
router.post("/product/:id/providers", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.upsertProductProvider(req, res));
router.get("/product/:id/provider-price/:providerId", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getProviderProductPrice(req, res));
router.delete("/product-provider/:provProdId", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.deleteProductProvider(req, res));

// Categories CRUD
router.get("/categories", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getCategories(req, res));
router.post("/categories", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.createCategory(req, res));
router.put("/categories/:id", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.updateCategory(req, res));
router.delete("/categories/:id", authMiddleware, authorize(DELETE_ROLES), (req, res) => productController.deleteCategory(req, res));

// Subcategories CRUD
router.get("/subcategories", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getSubcategories(req, res));
router.post("/subcategories", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.createSubcategory(req, res));
router.put("/subcategories/:id", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.updateSubcategory(req, res));
router.delete("/subcategories/:id", authMiddleware, authorize(DELETE_ROLES), (req, res) => productController.deleteSubcategory(req, res));

// Providers (Empresas) CRUD & Solvers
router.get("/providers", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getProviders(req, res));
router.post("/providers", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.createProvider(req, res));
router.put("/providers/:id", authMiddleware, authorize(WRITE_ROLES), (req, res) => productController.updateProvider(req, res));
router.delete("/providers/:id", authMiddleware, authorize(DELETE_ROLES), (req, res) => productController.deleteProvider(req, res));
router.get("/solvers", authMiddleware, authorize(READ_ROLES), (req, res) => productController.getSolvers(req, res));

export default router;
