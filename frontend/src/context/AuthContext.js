import { createContext } from "react";

export const ADMIN_TOKEN_STORAGE_KEY = "adminToken";
export const AuthContext = createContext(null);

export default AuthContext;
