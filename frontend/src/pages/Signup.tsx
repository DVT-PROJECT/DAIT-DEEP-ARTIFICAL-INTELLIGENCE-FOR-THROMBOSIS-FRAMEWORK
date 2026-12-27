import { SignupForm } from './auth/SignupForm'
import { useSignup } from './auth/useSignup'
import '../styles/Auth.css'

export function Signup() {
  const signup = useSignup()
  return <SignupForm {...signup} />
}
