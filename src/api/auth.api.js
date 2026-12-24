import api from "./client";
import { ENDPOINTS } from "../api/endpoints";

export const authApi = {
  loginOrRegister: (data) =>
    api.post(ENDPOINTS.AUTH.LOGIN_OR_REGISTER, data, { skipAuth: true }),

  verifyOtp: (data) =>
    api.post(ENDPOINTS.AUTH.VERIFY_OTP, data, { skipAuth: true }),

  acceptTerms: (data) => api.post(ENDPOINTS.AUTH.ACCEPT_TERMS, data),

  getTerms: (id) => api.get(ENDPOINTS.AUTH.GET_TERMS(id)),
  getPreferArea: ()=> api.get(ENDPOINTS.AUTH.GET_PREFERRED_AREA),

  setPreferredArea: (data) => api.post(ENDPOINTS.AUTH.SET_PREFERRED_AREA, data),
  getStatusOfOnboard: () => api.get(ENDPOINTS.AUTH.GET_STATUS_ONBOARD),
};
