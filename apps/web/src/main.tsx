import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@/globals.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router";
import { Toaster } from "@/components/ui/sonner";
import { router } from "@/router";

// A failed read shows the error page at once: retrying a 401 or a 500 only delays it.
const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html has no #root element to render into.");
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Toaster />
    </QueryClientProvider>
  </StrictMode>,
);
