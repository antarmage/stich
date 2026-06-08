import { Router, type IRouter } from "express";
import healthRouter from "./health.js";
import authRouter from "./auth.js";
import dashboardRouter from "./dashboard.js";
import customersRouter from "./customers.js";
import ordersRouter from "./orders.js";
import staffRouter from "./staff.js";
import inventoryRouter from "./inventory.js";
import productsRouter from "./products.js";
import invoicesRouter from "./invoices.js";
import trackRouter from "./track.js";
import designRouter from "./design.js";
import storageRouter from "./storage.js";
import pricingRouter from "./pricing.js";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(dashboardRouter);
router.use(customersRouter);
router.use(ordersRouter);
router.use(staffRouter);
router.use(inventoryRouter);
router.use(productsRouter);
router.use(invoicesRouter);
router.use(trackRouter);
router.use(designRouter);
router.use(storageRouter);
router.use(pricingRouter);

export default router;
