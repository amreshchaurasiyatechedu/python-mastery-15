import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  envDir: ".",
  server: { port: 5173, strictPort: true },
  optimizeDeps: {
    include: ["@monaco-editor/react", "monaco-editor"],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return;
          if (id.includes("@react-three/fiber") || id.includes("/three/")) return "scene-3d";
          if (id.includes("monaco-editor") || id.includes("@monaco-editor/react")) return "monaco";
          if (id.includes("@supabase")) return "supabase";
          if (id.includes("framer-motion") || id.includes("motion-dom") || id.includes("motion-utils")) return "motion";
          if (id.includes("/react/") || id.includes("/react-dom/") || id.includes("/scheduler/")) return "react-vendor";
        },
      },
    },
  },
});
