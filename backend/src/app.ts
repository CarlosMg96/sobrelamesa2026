import authModule from "./modules/auth";
import eventModule from "./modules/events";
import productModule from "./modules/products";
import inventoryModule from "./modules/inventory";
import clientEventsModule from "./modules/client_events";
import incomeModule from "./modules/income";
import usersModule from "./modules/users";
import warehouseModule from "./modules/warehouse";
import reportsModule from "./modules/reports";
import settingsModule from "./modules/settings";
import publicModule from "./modules/public";
import express from 'express';
import cors from 'cors';
const app = express();
const port = process.env.PORT || 3000;

app.use(cors({
    origin: ['http://localhost:3000', 'http://localhost:3001']
}));

app.use(express.json({ limit: '10mb' }));

app.use("/api/auth", authModule.routes);
app.use("/api/events", eventModule.routes);
app.use("/api/products", productModule.routes);
app.use("/api/inventory", inventoryModule.routes);
app.use("/api/client-events", clientEventsModule.routes);
app.use("/api/income", incomeModule.routes);
app.use("/api/users", usersModule.routes);
app.use("/api/warehouse", warehouseModule.routes);
app.use("/api/reports", reportsModule.routes);
app.use("/api/settings", settingsModule.routes);
app.use("/api/public", publicModule.routes);

export default app;