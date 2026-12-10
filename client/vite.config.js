import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // during development, forward socket traffic to the Node server
  server: { proxy: { "/socket.io": { target: "http://localhost:3001", ws: true } } },
});
