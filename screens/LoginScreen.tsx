import React, { useState } from "react"
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from "react-native"
import { useAuth } from "../contexts/AuthContext"
import { theme } from "../theme/theme"

export default function LoginScreen() {
  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const { login } = useAuth()

  const handleLogin = async () => {
    if (username && password) {
      try {
        await login(username, password)
      } catch (error) {
        Alert.alert("Login Failed", "Please check your credentials and try again.")
      }
    } else {
      Alert.alert("Invalid Input", "Please enter both username and password.")
    }
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome to Twige</Text>
      <TextInput
        style={styles.input}
        placeholder="Username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
      />
      <TextInput
        style={styles.input}
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <TouchableOpacity style={styles.button} onPress={handleLogin}>
        <Text style={styles.buttonText}>Login</Text>
      </TouchableOpacity>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: theme.spacing.large,
    backgroundColor: theme.colors.background,
  },
  title: {
    fontSize: theme.fontSizes.extraLarge,
    fontWeight: "bold",
    marginBottom: theme.spacing.large,
    color: theme.colors.primary,
  },
  input: {
    width: "100%",
    height: 50,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    borderRadius: 5,
    paddingHorizontal: theme.spacing.medium,
    marginBottom: theme.spacing.medium,
    fontSize: theme.fontSizes.medium,
  },
  button: {
    backgroundColor: theme.colors.primary,
    padding: theme.spacing.medium,
    borderRadius: 5,
    width: "100%",
    alignItems: "center",
  },
  buttonText: {
    color: theme.colors.background,
    fontSize: theme.fontSizes.medium,
    fontWeight: "bold",
  },
})

