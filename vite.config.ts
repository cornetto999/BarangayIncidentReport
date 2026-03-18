import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  server: {
    host: "::",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [
    react(),
    mode === "development" && componentTagger(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["favicon.ico"],
      manifest: {
        name: "Barangay Incident Report — Free Mode",
        short_name: "BRG Report",
        description: "Report incidents to your barangay — works offline, zero-rated",
        theme_color: "#111111",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "/free/report",
        icons: [
          { src: "/pwa-192.png", sizes: "192x192", type: "image/png" },
          { src: "/pwa-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
      workbox: {
        navigateFallbackDenylist: [/^\/~oauth/, /^\/dashboard/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/barangays/,
            handler: "StaleWhileRevalidate",
            options: { cacheName: "barangay-data", expiration: { maxAgeSeconds: 86400 } },
          },
          {
            urlPattern: /^https:\/\/.*\.supabase\.co\/rest\/v1\/zones/,
            handler: "StaleWhileRevalidate",
            options: { cacheName: "zone-data", expiration: { maxAgeSeconds: 86400 } },
          },
        ],
      },
    }),
  ].filter(Boolean),
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
}));
