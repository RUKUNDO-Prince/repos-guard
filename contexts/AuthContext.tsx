import type React from "react"
import { createContext, useState, useContext, useEffect } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"

interface User {
  id: string
  username: string
  email: string
}

interface AuthContextType {
  user: User | null
  login: (username: string, password: string) => Promise<void>
  logout: () => Promise<void>
  isLoading: boolean
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    // Check for stored user data on app start
    const bootstrapAsync = async () => {
      try {
        const storedUser = await AsyncStorage.getItem("@user")
        if (storedUser) {
          setUser(JSON.parse(storedUser))
        }
      } catch (e) {
        console.error("Failed to load user data", e)
      } finally {
        setIsLoading(false)
      }
    }

    bootstrapAsync()
  }, [])

  const login = async (username: string, password: string) => {
    // TODO: Implement actual authentication logic here
    // For now, we'll just simulate a successful login
    const fakeUser: User = { id: "1", username, email: `${username}@example.com` }
    setUser(fakeUser)
    await AsyncStorage.setItem("@user", JSON.stringify(fakeUser))
  }

  const logout = async () => {
    setUser(null)
    await AsyncStorage.removeItem("@user")
  }

  return <AuthContext.Provider value={{ user, login, logout, isLoading }}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return context
}

