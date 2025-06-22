"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
require("./utills/loadEnv.js");
const express_1 = __importDefault(require("express"));
const body_parser_1 = __importDefault(require("body-parser"));
const leave_1 = __importDefault(require("./routes/leave"));
const user_1 = __importDefault(require("./routes/user"));
const auth_1 = __importDefault(require("./routes/auth"));
const permission_1 = __importDefault(require("./routes/permission"));
const leave_request_1 = __importDefault(require("./routes/leave-request"));
const roles_1 = __importDefault(require("./routes/roles"));
const init_db_1 = require("./utills/init-db");
// import { isAuth } from "./middleware/is-auth.js";
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const app = (0, express_1.default)();
app.use(body_parser_1.default.json());
app.use((0, cookie_parser_1.default)());
const corsMiddleware = (req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
    res.setHeader('Access-Control-Allow-Methods', 'OPTIONS, GET, POST, PUT, PATCH, DELETE');
    res.setHeader('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    if (req.method === 'OPTIONS') {
        res.sendStatus(200);
        return;
    }
    next();
};
app.use(corsMiddleware);
app.get("/", (req, res) => {
    res.send("Hello World");
});
app.use("/login", auth_1.default);
app.use("/leave", leave_1.default);
app.use("/user", user_1.default);
app.use("/permission", permission_1.default);
app.use("/roles", roles_1.default);
app.use("/leave-request", leave_request_1.default);
(0, init_db_1.initLeaveTypes)();
app.listen(process.env.PORT, () => {
    console.log(`Server is running on port ${process.env.PORT}`);
});
