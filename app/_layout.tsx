import { Slot } from 'expo-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../services/storage';
import { ErrorBoundary } from '../components/shared/ErrorBoundary';

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Slot />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}