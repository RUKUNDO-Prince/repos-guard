import { useQuery, useMutation } from "@tanstack/react-query";
import { ApiService } from "../services/api";
import { User } from "../types/user";

export function useAuth() {
  const { data: user, isLoading } = useQuery<User>({
    queryKey: ["user"],
    queryFn: () => ApiService.get("/user"),
  });

  const loginMutation = useMutation({
    mutationFn: (credentials: { email: string; password: string }) =>
      ApiService.post("/auth/login", credentials),
  });

  const logoutMutation = useMutation({
    mutationFn: () => ApiService.post("/auth/logout", {}),
  });

  return {
    user,
    isLoading,
    login: loginMutation.mutate,
    logout: logoutMutation.mutate,
    isAuthenticated: !!user,
  };
}
