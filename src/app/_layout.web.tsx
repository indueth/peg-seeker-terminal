import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Stack } from 'expo-router/stack'

const queryClient = new QueryClient()

export default function WebPreviewLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
      </Stack>
    </QueryClientProvider>
  )
}
