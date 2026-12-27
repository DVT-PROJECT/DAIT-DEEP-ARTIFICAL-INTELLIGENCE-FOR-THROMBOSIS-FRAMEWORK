import { LoginForm } from './auth/LoginForm'
import { useLogin } from './auth/useLogin'
import '../styles/Auth.css'

export function Login() {
  const login = useLogin()
  return <LoginForm {...login} />
}
