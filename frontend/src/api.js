import axios from "axios";

const defaultBaseURL =
  process.env.NODE_ENV === "production"
    ? "/_/backend"
    : "http://localhost:5000";

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL || defaultBaseURL
});

// Automatically inject JWT token into requests if it exists in localStorage
API.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("admin_token");
    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

export default API;
