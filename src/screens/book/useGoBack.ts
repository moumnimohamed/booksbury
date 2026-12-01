import { useRouter } from 'expo-router';

/** Goes back, or to Home when the screen was opened directly (deep link, restored state). */
export function useGoBack(): () => void {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  };
}
