import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { useState } from "react";

import { AuthProvider } from "@/context/AuthContext";
import { setBaseUrl } from "@workspace/api-client-react";

const apiBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:5001";
setBaseUrl(apiBaseUrl);

export default function RootLayout() {
  const [queryClient] = useState(() => new QueryClient());

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClient}>
        <Stack />
      </QueryClientProvider>
    </AuthProvider>
  );
}
